/**
 * @file /src/middleware/auth.js
 * @description requireAuth: valida cookie sid contra BD y adjunta req.user.
 */

import { AppError } from '../models/errors/AppError.js';
import { toPublicUser } from '../models/entities/User.entity.js';
import sessionRepository from '../models/repositories/session.repository.js';

const COOKIE_NAME = 'sid';

export const requireAuth = async (req, _res, next) => {
  const sid = req.cookies?.[COOKIE_NAME];
  if (!sid) {
    return next(
      new AppError('No autenticado', { status: 401, code: 'UNAUTHENTICATED' }),
    );
  }
  try {
    const row = await sessionRepository.findValidById(sid);
    if (!row) {
      return next(
        new AppError('Sesión expirada o inválida', {
          status: 401,
          code: 'UNAUTHENTICATED',
        }),
      );
    }
    req.user = toPublicUser(row);
    req.sessionId = sid;
    return next();
  } catch (err) {
    return next(err);
  }
};

export default requireAuth;
