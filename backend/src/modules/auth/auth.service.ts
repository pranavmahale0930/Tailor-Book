import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserRole, type Prisma } from '@prisma/client';
import { prisma } from '../../config/prisma';
import { env } from '../../config/env';
import { ApiError } from '../../utils/ApiError';
import { DEFAULT_SERVICES } from '../services/defaultServices';
import type {
  RegisterInput,
  LoginInput,
  UpdateProfileInput,
  ChangePasswordInput,
} from './auth.validation';

export const REFRESH_INACTIVITY_MS = env.REFRESH_TOKEN_INACTIVITY_DAYS * 24 * 60 * 60 * 1000;

export function generateOpaqueRefreshToken(): string {
  return crypto.randomBytes(48).toString('base64url');
}

export function hashRefreshToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

export function signAccessToken(payload: {
  sub: string;
  shopId: string;
  role: UserRole;
  phone: string;
  tokenVersion: number;
}): string {
  return jwt.sign(
    {
      sub: payload.sub,
      shopId: payload.shopId,
      role: payload.role,
      phone: payload.phone,
      type: 'access',
      tv: payload.tokenVersion,
    },
    env.JWT_SECRET,
    {
      expiresIn: env.JWT_ACCESS_EXPIRES_IN as jwt.SignOptions['expiresIn'],
    },
  );
}

export interface SessionMeta {
  userAgent?: string | null;
  ipAddress?: string | null;
  now?: Date;
}

const SHOP_SELECT = {
  id: true,
  name: true,
  phone: true,
  address: true,
  currency: true,
  defaultLanguage: true,
} as const;

type SerializedUserInput = {
  id: string;
  shopId: string;
  name: string;
  phone: string;
  email: string | null;
  role: UserRole;
  language: 'EN' | 'MR';
  tokenVersion: number;
  shop: {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
    currency: string;
    defaultLanguage: 'EN' | 'MR';
  };
};

function serializeSession(user: SerializedUserInput) {
  return {
    user: {
      id: user.id,
      shopId: user.shopId,
      name: user.name,
      phone: user.phone,
      email: user.email,
      role: user.role,
      language: user.language,
    },
    shop: user.shop,
  };
}

export function isRefreshTokenInactiveExpired(
  record: { lastActiveAt: Date; expiresAt: Date },
  now: Date,
  inactivityMs: number = REFRESH_INACTIVITY_MS,
): boolean {
  if (record.expiresAt.getTime() <= now.getTime()) return true;
  if (now.getTime() - record.lastActiveAt.getTime() >= inactivityMs) return true;
  return false;
}

async function createRefreshTokenRow(
  tx: Prisma.TransactionClient,
  params: {
    userId: string;
    shopId: string;
    familyId: string;
    meta?: SessionMeta;
  },
) {
  const now = params.meta?.now ?? new Date();
  const rawRefreshToken = generateOpaqueRefreshToken();
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const expiresAt = new Date(now.getTime() + REFRESH_INACTIVITY_MS);

  await tx.refreshToken.create({
    data: {
      userId: params.userId,
      shopId: params.shopId,
      tokenHash,
      familyId: params.familyId,
      lastActiveAt: now,
      expiresAt,
      userAgent: params.meta?.userAgent?.slice(0, 255) || null,
      ipAddress: params.meta?.ipAddress?.slice(0, 64) || null,
    },
  });

  return { rawRefreshToken, tokenHash, expiresAt };
}

function buildTokenResponse(
  user: SerializedUserInput,
  refreshToken: string,
  refreshTokenExpiresAt: Date,
) {
  const accessToken = signAccessToken({
    sub: user.id,
    shopId: user.shopId,
    role: user.role,
    phone: user.phone,
    tokenVersion: user.tokenVersion,
  });

  return {
    token: accessToken, // backwards-compatible alias
    accessToken,
    refreshToken,
    refreshTokenExpiresAt: refreshTokenExpiresAt.toISOString(),
    ...serializeSession(user),
  };
}

export const authService = {
  async register(input: RegisterInput, meta?: SessionMeta) {
    const existing = await prisma.user.findUnique({ where: { phone: input.phone } });
    if (existing) {
      throw ApiError.conflict(
        'An account with this mobile number already exists',
        'PHONE_ALREADY_REGISTERED',
      );
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    const { user, rawRefreshToken, expiresAt } = await prisma.$transaction(async (tx) => {
      const shop = await tx.shop.create({
        data: {
          name: input.shopName,
          phone: input.phone,
          address: input.shopAddress || null,
          currency: 'INR',
          defaultLanguage: input.language,
        },
      });

      const createdUser = await tx.user.create({
        data: {
          shopId: shop.id,
          name: input.ownerName,
          phone: input.phone,
          email: input.email ? input.email : null,
          passwordHash,
          role: UserRole.SHOP_OWNER,
          language: input.language,
        },
        include: { shop: { select: SHOP_SELECT } },
      });

      await tx.serviceCatalog.createMany({
        data: DEFAULT_SERVICES.map((svc) => ({
          shopId: shop.id,
          code: svc.code,
          name: svc.name,
          nameMr: svc.nameMr,
          category: svc.category,
          defaultPrice: svc.defaultPrice,
          description: svc.description,
          sortOrder: svc.sortOrder,
          isActive: true,
        })),
      });

      const issued = await createRefreshTokenRow(tx, {
        userId: createdUser.id,
        shopId: shop.id,
        familyId: crypto.randomUUID(),
        meta,
      });

      return { user: createdUser, ...issued };
    });

    return buildTokenResponse(user, rawRefreshToken, expiresAt);
  },

  async login(input: LoginInput, meta?: SessionMeta) {
    const user = await prisma.user.findUnique({
      where: { phone: input.phone },
      include: { shop: { select: SHOP_SELECT } },
    });

    if (!user || !user.isActive) {
      throw ApiError.unauthorized('Invalid mobile number or password', 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw ApiError.unauthorized('Invalid mobile number or password', 'INVALID_CREDENTIALS');
    }

    const issued = await prisma.$transaction((tx) =>
      createRefreshTokenRow(tx, {
        userId: user.id,
        shopId: user.shopId,
        familyId: crypto.randomUUID(),
        meta,
      }),
    );

    return buildTokenResponse(user, issued.rawRefreshToken, issued.expiresAt);
  },

  async refresh(rawRefreshToken: string, meta?: SessionMeta) {
    const now = meta?.now ?? new Date();
    const tokenHash = hashRefreshToken(rawRefreshToken);

    const existing = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      include: {
        user: {
          include: { shop: { select: SHOP_SELECT } },
        },
      },
    });

    if (!existing) {
      throw ApiError.unauthorized('Invalid refresh token', 'REFRESH_TOKEN_INVALID');
    }

    // Reuse detection: if an already-rotated token is presented again, revoke its entire family.
    if (existing.revokedAt) {
      if (existing.revokeReason === 'ROTATED') {
        await prisma.refreshToken.updateMany({
          where: { familyId: existing.familyId, revokedAt: null },
          data: { revokedAt: now, revokeReason: 'REUSE_DETECTED' },
        });
      }
      throw ApiError.unauthorized('Session has been revoked', 'REFRESH_TOKEN_REVOKED');
    }

    if (isRefreshTokenInactiveExpired(existing, now)) {
      await prisma.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: { revokedAt: now, revokeReason: 'INACTIVITY_EXPIRED' },
      });
      throw ApiError.unauthorized('Session expired due to inactivity', 'REFRESH_TOKEN_EXPIRED');
    }

    if (!existing.user.isActive) {
      await prisma.refreshToken.updateMany({
        where: { userId: existing.userId, revokedAt: null },
        data: { revokedAt: now, revokeReason: 'ACCOUNT_DISABLED' },
      });
      throw ApiError.unauthorized('Account is inactive or not found', 'ACCOUNT_UNAVAILABLE');
    }

    const rotated = await prisma.$transaction(async (tx) => {
      const nextRaw = generateOpaqueRefreshToken();
      const nextHash = hashRefreshToken(nextRaw);
      const nextExpiresAt = new Date(now.getTime() + REFRESH_INACTIVITY_MS);

      // Atomic conditional revoke prevents concurrent double-rotation races.
      const claim = await tx.refreshToken.updateMany({
        where: { id: existing.id, revokedAt: null },
        data: {
          revokedAt: now,
          revokeReason: 'ROTATED',
          replacedByTokenHash: nextHash,
        },
      });

      if (claim.count !== 1) {
        throw ApiError.unauthorized('Session was already rotated', 'REFRESH_TOKEN_REVOKED');
      }

      await tx.refreshToken.create({
        data: {
          userId: existing.userId,
          shopId: existing.shopId,
          tokenHash: nextHash,
          familyId: existing.familyId,
          lastActiveAt: now,
          expiresAt: nextExpiresAt,
          userAgent: meta?.userAgent?.slice(0, 255) || existing.userAgent,
          ipAddress: meta?.ipAddress?.slice(0, 64) || existing.ipAddress,
        },
      });

      return { rawRefreshToken: nextRaw, expiresAt: nextExpiresAt };
    });

    return buildTokenResponse(existing.user, rotated.rawRefreshToken, rotated.expiresAt);
  },

  async logout(rawRefreshToken?: string, now: Date = new Date()) {
    if (!rawRefreshToken) {
      return { loggedOut: true, revokedCount: 0 };
    }

    const tokenHash = hashRefreshToken(rawRefreshToken);
    const existing = await prisma.refreshToken.findUnique({
      where: { tokenHash },
      select: { id: true, familyId: true },
    });

    if (!existing) {
      return { loggedOut: true, revokedCount: 0 };
    }

    const result = await prisma.refreshToken.updateMany({
      where: { familyId: existing.familyId, revokedAt: null },
      data: { revokedAt: now, revokeReason: 'LOGOUT' },
    });

    return { loggedOut: true, revokedCount: result.count };
  },

  async getMe(userId: string, shopId: string) {
    const user = await prisma.user.findFirst({
      where: { id: userId, shopId, isActive: true },
      include: { shop: { select: SHOP_SELECT } },
    });

    if (!user) {
      throw ApiError.notFound('Account not found');
    }

    return serializeSession(user);
  },

  async updateProfile(userId: string, shopId: string, input: UpdateProfileInput) {
    const updated = await prisma.$transaction(async (tx) => {
      if (
        input.shopName !== undefined ||
        input.shopPhone !== undefined ||
        input.shopAddress !== undefined ||
        input.currency !== undefined ||
        input.language !== undefined
      ) {
        await tx.shop.update({
          where: { id: shopId },
          data: {
            ...(input.shopName !== undefined ? { name: input.shopName } : {}),
            ...(input.shopPhone !== undefined ? { phone: input.shopPhone || null } : {}),
            ...(input.shopAddress !== undefined ? { address: input.shopAddress || null } : {}),
            ...(input.currency !== undefined ? { currency: input.currency } : {}),
            ...(input.language !== undefined ? { defaultLanguage: input.language } : {}),
          },
        });
      }

      return tx.user.update({
        where: { id: userId },
        data: {
          ...(input.ownerName !== undefined ? { name: input.ownerName } : {}),
          ...(input.email !== undefined ? { email: input.email ? input.email : null } : {}),
          ...(input.language !== undefined ? { language: input.language } : {}),
        },
        include: { shop: { select: SHOP_SELECT } },
      });
    });

    return serializeSession(updated);
  },

  async changePassword(
    userId: string,
    shopId: string,
    input: ChangePasswordInput,
    now: Date = new Date(),
  ) {
    const user = await prisma.user.findFirst({
      where: { id: userId, shopId, isActive: true },
    });

    if (!user) {
      throw ApiError.notFound('Account not found');
    }

    const valid = await bcrypt.compare(input.currentPassword, user.passwordHash);
    if (!valid) {
      throw ApiError.badRequest('Current password is incorrect', 'INVALID_CURRENT_PASSWORD');
    }

    const newHash = await bcrypt.hash(input.newPassword, 12);

    const revokedCount = await prisma.$transaction(async (tx) => {
      await tx.user.update({
        where: { id: userId },
        data: {
          passwordHash: newHash,
          tokenVersion: { increment: 1 },
        },
      });

      const revoked = await tx.refreshToken.updateMany({
        where: { userId, revokedAt: null },
        data: { revokedAt: now, revokeReason: 'PASSWORD_CHANGE' },
      });

      return revoked.count;
    });

    return { updated: true, revokedSessions: revokedCount };
  },
};
