/**
 * @file /src/models/services/auth.service.js
 * @description Reglas de dominio de autenticación. No conoce HTTP.
 */

import crypto from 'node:crypto';
import bcrypt from 'bcrypt';

import { AppError } from '../errors/AppError.js';
import { toPublicUser } from '../entities/User.entity.js';
import userRepository from '../repositories/user.repository.js';
import sessionRepository from '../repositories/session.repository.js';
import auditRepository from '../repositories/audit.repository.js';
import {
  validateLoginPayload,
  validateChangePasswordPayload,
} from '../validators/auth.validator.js';
import { validatePasswordStrength } from '../validators/password.validator.js';
import { withTransaction } from '../../config/db.js';

const BCRYPT_COST = 12;
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const fieldsMessage = (errors) =>
  errors.map(({ field, message }) => `${field}: ${message}`).join('; ');

export const login = async ({ email, password, ipAddress }) => {
  const v = validateLoginPayload({ email, password });
  if (!v.valid) {
    throw new AppError(`Datos inválidos: ${fieldsMessage(v.errors)}`, {
      status: 422,
      code: 'VALIDATION_FAILED',
      details: { fields: v.errors },
    });
  }

  const normalizedEmail = String(email).trim().toLowerCase();
  const user = await userRepository.findByEmail(normalizedEmail);
  if (!user) {
    throw new AppError('Credenciales inválidas', {
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
  }
  if (!user.active) {
    throw new AppError('Usuario inactivo', {
      status: 403,
      code: 'USER_INACTIVE',
    });
  }

  const matches = await bcrypt.compare(password, user.password_hash);
  if (!matches) {
    throw new AppError('Credenciales inválidas', {
      status: 401,
      code: 'INVALID_CREDENTIALS',
    });
  }

  const sessionId = crypto.randomBytes(32).toString('hex');
  const expiresAt = new Date(Date.now() + SEVEN_DAYS_MS);

  await withTransaction(async (client) => {
    await sessionRepository.create(
      { sessionId, userId: user.id, expiresAt },
      client,
    );
    await auditRepository.log(
      {
        userId: user.id,
        action: 'login',
        entityType: 'user',
        entityId: user.id,
        ipAddress,
      },
      client,
    );
  });

  return { user: toPublicUser(user), sessionId, expiresAt };
};

export const logout = async ({ sessionId, ipAddress }) => {
  if (!sessionId) return;
  await withTransaction(async (client) => {
    const row = await sessionRepository.findValidById(sessionId, client);
    const deleted = await sessionRepository.deleteById(sessionId, client);
    if (deleted > 0 && row) {
      await auditRepository.log(
        {
          userId: row.id,
          action: 'logout',
          entityType: 'user',
          entityId: row.id,
          ipAddress,
        },
        client,
      );
    }
  });
};

export const changePassword = async ({
  userId,
  currentPassword,
  newPassword,
  currentSessionId,
  ipAddress,
}) => {
  const v = validateChangePasswordPayload({
    current_password: currentPassword,
    new_password: newPassword,
  });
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

  const user = await userRepository.findById(userId);
  if (!user) {
    throw new AppError('Usuario no encontrado', {
      status: 404,
      code: 'USER_NOT_FOUND',
    });
  }

  const ok = await bcrypt.compare(currentPassword, user.password_hash);
  if (!ok) {
    throw new AppError('Contraseña actual incorrecta', {
      status: 401,
      code: 'INVALID_CURRENT_PASSWORD',
    });
  }

  const newHash = await bcrypt.hash(newPassword, BCRYPT_COST);

  await withTransaction(async (client) => {
    await userRepository.updatePassword(userId, newHash, client);
    await sessionRepository.deleteAllByUserIdExcept(
      userId,
      currentSessionId,
      client,
    );
    await auditRepository.log(
      {
        userId,
        action: 'change_password',
        entityType: 'user',
        entityId: userId,
        ipAddress,
      },
      client,
    );
  });

  return { ok: true };
};

export default { login, logout, changePassword };
