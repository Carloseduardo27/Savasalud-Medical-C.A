/**
 * @file /src/models/services/passwordReset.service.js
 * @description Flujo de recuperación de contraseña: token, email opcional, reset.
 */

import crypto from 'node:crypto';
import bcrypt from 'bcrypt';
import nodemailer from 'nodemailer';
import pino from 'pino';

import { AppError } from '../errors/AppError.js';
import env from '../../config/env.js';
import { withTransaction } from '../../config/db.js';
import userRepository from '../repositories/user.repository.js';
import passwordResetRepository from '../repositories/passwordReset.repository.js';
import sessionRepository from '../repositories/session.repository.js';
import auditRepository from '../repositories/audit.repository.js';
import {
  validateForgotPayload,
  validateResetPayload,
} from '../validators/auth.validator.js';
import { validatePasswordStrength } from '../validators/password.validator.js';

const logger = pino({ level: env.LOG_LEVEL });
const BCRYPT_COST = 12;
const RESET_TOKEN_TTL_MS = 60 * 60 * 1000;

let transporter = null;
const getTransporter = () => {
  if (transporter) return transporter;
  if (!env.SMTP_HOST || !env.SMTP_USER || !env.SMTP_PASS || !env.SMTP_FROM) {
    return null;
  }
  transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_PORT === 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
  });
  return transporter;
};

const sendResetEmail = async (email, token) => {
  const tx = getTransporter();
  if (!tx) {
    logger.warn(
      { email, tokenPreview: `${token.slice(0, 8)}...` },
      '[SMTP no configurado] Token de recuperación generado (no enviado)',
    );
    return false;
  }
  const resetUrl = `https://app.example/reset-password?token=${encodeURIComponent(token)}`;
  await tx.sendMail({
    from: env.SMTP_FROM,
    to: email,
    subject: 'Recuperación de contraseña',
    text: `Usa este enlace para restablecer tu contraseña (válido por 1 hora): ${resetUrl}`,
    html: `<p>Usa este enlace para restablecer tu contraseña (válido por 1 hora):</p><p><a href="${resetUrl}">${resetUrl}</a></p>`,
  });
  return true;
};

const fieldsMessage = (errors) =>
  errors.map(({ field, message }) => `${field}: ${message}`).join('; ');

export const requestReset = async ({ email, ipAddress }) => {
  const v = validateForgotPayload({ email });
  if (!v.valid) {
    throw new AppError(`Datos inválidos: ${fieldsMessage(v.errors)}`, {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { fields: v.errors },
    });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await userRepository.findByEmail(normalizedEmail);

  if (!user || !user.active) {
    return { message: 'Si el correo existe, recibirás instrucciones.' };
  }

  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);

  await withTransaction(async (client) => {
    await passwordResetRepository.create(
      { userId: user.id, token, expiresAt },
      client,
    );
    await auditRepository.log(
      {
        userId: user.id,
        action: 'forgot_password',
        entityType: 'user',
        entityId: user.id,
        ipAddress,
      },
      client,
    );
  });

  try {
    await sendResetEmail(user.email, token);
  } catch (err) {
    logger.error({ err: err.message }, 'Error enviando email de recuperación');
  }

  return { message: 'Si el correo existe, recibirás instrucciones.' };
};

export const resetPassword = async ({ token, newPassword, ipAddress }) => {
  const v = validateResetPayload({ token, new_password: newPassword });
  if (!v.valid) {
    throw new AppError(`Datos inválidos: ${fieldsMessage(v.errors)}`, {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { fields: v.errors },
    });
  }

  const strength = validatePasswordStrength(newPassword);
  if (!strength.valid) {
    throw new AppError(
      `La nueva contraseña no cumple: ${strength.errors.join('; ')}`,
      {
        status: 422,
        code: 'WEAK_PASSWORD',
        details: { rules: strength.errors },
      },
    );
  }

  const newHash = await bcrypt.hash(newPassword, BCRYPT_COST);

  return await withTransaction(async (client) => {
    const row = await passwordResetRepository.findValidByToken(token, client);
    if (!row) {
      throw new AppError('Token inválido o expirado', {
        status: 400,
        code: 'INVALID_OR_EXPIRED_TOKEN',
      });
    }
    await userRepository.updatePassword(row.user_id, newHash, client);
    await passwordResetRepository.markAllUsedByUserId(row.user_id, client);
    await sessionRepository.deleteAllByUserId(row.user_id, client);
    await auditRepository.log(
      {
        userId: row.user_id,
        action: 'reset_password',
        entityType: 'user',
        entityId: row.user_id,
        ipAddress,
      },
      client,
    );
    return { ok: true };
  });
};

export default { requestReset, resetPassword };
