import type { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { prisma } from '../config/prisma';
import { ApiError } from '../utils/ApiError';
import { asyncHandler } from '../utils/asyncHandler';
import type { UserRole } from '@prisma/client';

export interface AccessJwtPayload {
  sub: string;
  shopId: string;
  role: UserRole;
  phone: string;
  type?: 'access';
  tv?: number;
}

export const authenticate = asyncHandler(async (req: Request, _res: Response, next: NextFunction) => {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    throw ApiError.unauthorized('Missing authentication token', 'TOKEN_MISSING');
  }

  const token = header.slice(7).trim();
  if (!token) {
    throw ApiError.unauthorized('Missing authentication token', 'TOKEN_MISSING');
  }

  let decoded: AccessJwtPayload;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET) as AccessJwtPayload;
  } catch (error) {
    if (error instanceof jwt.TokenExpiredError) {
      throw ApiError.unauthorized('Access token expired', 'TOKEN_EXPIRED');
    }
    throw ApiError.unauthorized('Invalid or expired session', 'TOKEN_INVALID');
  }

  if (!decoded.sub || !decoded.shopId) {
    throw ApiError.unauthorized('Invalid session payload', 'TOKEN_INVALID');
  }

  if (decoded.type && decoded.type !== 'access') {
    throw ApiError.unauthorized('Invalid token type', 'TOKEN_INVALID');
  }

  const user = await prisma.user.findFirst({
    where: {
      id: decoded.sub,
      shopId: decoded.shopId,
      isActive: true,
    },
    select: {
      id: true,
      shopId: true,
      role: true,
      phone: true,
      tokenVersion: true,
    },
  });

  if (!user) {
    throw ApiError.unauthorized('Account is inactive or not found', 'ACCOUNT_UNAVAILABLE');
  }

  // Reject access tokens issued before a password change (tokenVersion mismatch)
  if (decoded.tv !== undefined && decoded.tv !== user.tokenVersion) {
    throw ApiError.unauthorized('Session invalidated. Please sign in again.', 'TOKEN_REVOKED');
  }

  req.auth = {
    userId: user.id,
    shopId: user.shopId,
    role: user.role,
    phone: user.phone,
  };

  next();
});

export function requireAuth(req: Request) {
  if (!req.auth) {
    throw ApiError.unauthorized('Authentication required', 'UNAUTHORIZED');
  }
  return req.auth;
}

export function requireRole(...roles: UserRole[]) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const auth = requireAuth(req);
    if (!roles.includes(auth.role)) {
      return next(ApiError.forbidden('You do not have permission for this action'));
    }
    return next();
  };
}
