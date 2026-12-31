/**
 * @file /src/controllers/auth.controller.js
 * @description Capa Controlador de autenticación. Solo orquesta HTTP.
 */

import authService from '../models/services/auth.service.js';
import passwordResetService from '../models/services/passwordReset.service.js';
import authView from '../views/json/auth.view.js';
import env from '../config/env.js';

const COOKIE_NAME = 'sid';
const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: 'strict',
  secure: env.NODE_ENV === 'production',
  path: '/',
  maxAge: SEVEN_DAYS_MS,
});

export const authController = {
  login: async (req, res, next) => {
    try {
      const result = await authService.login({
        email: req.body?.email,
        password: req.body?.password,
        ipAddress: req.ip,
      });
      res.cookie(COOKIE_NAME, result.sessionId, cookieOptions());
      res.status(200).json(authView.loginOk(result.user));
    } catch (err) {
      next(err);
    }
  },

  logout: async (req, res, next) => {
    try {
      const sid = req.cookies?.[COOKIE_NAME];
      if (sid) {
        await authService.logout({ sessionId: sid, ipAddress: req.ip });
      }
      res.clearCookie(COOKIE_NAME, { path: '/' });
      res.status(204).end();
    } catch (err) {
      next(err);
    }
  },

  me: (req, res) => {
    res.status(200).json(authView.meOk(req.user));
  },

  forgotPassword: async (req, res, next) => {
    try {
      const result = await passwordResetService.requestReset({
        email: req.body?.email,
        ipAddress: req.ip,
      });
      res.status(200).json(authView.message(result.message));
    } catch (err) {
      next(err);
    }
  },

  resetPassword: async (req, res, next) => {
    try {
      await passwordResetService.resetPassword({
        token: req.body?.token,
        newPassword: req.body?.new_password,
        ipAddress: req.ip,
      });
      res
        .status(200)
        .json(authView.message('Contraseña actualizada correctamente.'));
    } catch (err) {
      next(err);
    }
  },

  changePassword: async (req, res, next) => {
    try {
      await authService.changePassword({
        userId: req.user.id,
        currentPassword: req.body?.current_password,
        newPassword: req.body?.new_password,
        currentSessionId: req.sessionId,
        ipAddress: req.ip,
      });
      res
        .status(200)
        .json(authView.message('Contraseña actualizada correctamente.'));
    } catch (err) {
      next(err);
    }
  },
};

export default authController;
