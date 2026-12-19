import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { Language, UserRole, type PrismaClient } from '@prisma/client';
import {
  REFRESH_INACTIVITY_MS,
  authService,
  hashRefreshToken,
  isRefreshTokenInactiveExpired,
  signAccessToken,
} from '../src/modules/auth/auth.service';
import { seedOwnerFromEnv } from '../prisma/seed';
import { prisma } from '../src/config/prisma';
import { authenticate } from '../src/middleware/auth';
import type { Request, Response } from 'express';

const DAY_MS = 24 * 60 * 60 * 1000;

interface MockShop {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  currency: string;
  defaultLanguage: Language;
}

interface MockUser {
  id: string;
  shopId: string;
  name: string;
  phone: string;
  email: string | null;
  passwordHash: string;
  role: UserRole;
  language: Language;
  tokenVersion: number;
  isActive: boolean;
}

interface MockRefreshRow {
  id: string;
  userId: string;
  shopId: string;
  tokenHash: string;
  familyId: string;
  replacedByTokenHash: string | null;
  lastActiveAt: Date;
  expiresAt: Date;
  revokedAt: Date | null;
  revokeReason: string | null;
  userAgent: string | null;
  ipAddress: string | null;
}

function createInMemoryStore() {
  const shops = new Map<string, MockShop>();
  const users = new Map<string, MockUser>();
  const refreshTokens = new Map<string, MockRefreshRow>();
  let seq = 1;

  const nextId = (prefix: string) => `${prefix}-${seq++}`;

  const mockDb: Record<string, unknown> = {
    shop: {
      create: jest.fn(async ({ data }: { data: Partial<MockShop> & { name: string } }) => {
        const shop: MockShop = {
          id: nextId('shop'),
          name: data.name,
          phone: data.phone ?? null,
          address: data.address ?? null,
          currency: data.currency ?? 'INR',
          defaultLanguage: data.defaultLanguage ?? Language.EN,
        };
        shops.set(shop.id, shop);
        return shop;
      }),
      update: jest.fn(async ({ where, data }: { where: { id: string }; data: Partial<MockShop> }) => {
        const shop = shops.get(where.id);
        if (!shop) throw new Error('Shop not found');
        Object.assign(shop, data);
        return shop;
      }),
    },
    user: {
      findUnique: jest.fn(
        async ({
          where,
          include,
        }: {
          where: { phone?: string; id?: string };
          include?: { shop?: unknown };
        }) => {
          const found = Array.from(users.values()).find(
            (u) =>
              (where.phone !== undefined && u.phone === where.phone) ||
              (where.id !== undefined && u.id === where.id),
          );
          if (!found) return null;
          return include?.shop ? { ...found, shop: shops.get(found.shopId)! } : { ...found };
        },
      ),
      findFirst: jest.fn(
        async ({
          where,
          include,
        }: {
          where: { id?: string; shopId?: string; isActive?: boolean };
          include?: { shop?: unknown };
        }) => {
          const found = Array.from(users.values()).find(
            (u) =>
              (where.id === undefined || u.id === where.id) &&
              (where.shopId === undefined || u.shopId === where.shopId) &&
              (where.isActive === undefined || u.isActive === where.isActive),
          );
          if (!found) return null;
          return include?.shop ? { ...found, shop: shops.get(found.shopId)! } : { ...found };
        },
      ),
      create: jest.fn(async ({ data }: { data: Partial<MockUser> & { shopId: string; name: string; phone: string; passwordHash: string } }) => {
        const user: MockUser = {
          id: nextId('user'),
          shopId: data.shopId,
          name: data.name,
          phone: data.phone,
          email: data.email ?? null,
          passwordHash: data.passwordHash,
          role: data.role ?? UserRole.SHOP_OWNER,
          language: data.language ?? Language.EN,
          tokenVersion: data.tokenVersion ?? 0,
          isActive: data.isActive ?? true,
        };
        users.set(user.id, user);
        return user;
      }),
      update: jest.fn(
        async ({
          where,
          data,
          include,
        }: {
          where: { id: string };
          data: Record<string, unknown>;
          include?: { shop?: unknown };
        }) => {
          const user = users.get(where.id);
          if (!user) throw new Error('User not found');
          for (const [key, val] of Object.entries(data)) {
            if (key === 'tokenVersion' && val && typeof val === 'object' && 'increment' in val) {
              user.tokenVersion += Number((val as { increment: number }).increment);
            } else {
              (user as unknown as Record<string, unknown>)[key] = val;
            }
          }
          return include?.shop ? { ...user, shop: shops.get(user.shopId)! } : { ...user };
        },
      ),
    },
    refreshToken: {
      create: jest.fn(async ({ data }: { data: Partial<MockRefreshRow> & { userId: string; shopId: string; tokenHash: string; familyId: string; expiresAt: Date } }) => {
        const row: MockRefreshRow = {
          id: nextId('rt'),
          userId: data.userId,
          shopId: data.shopId,
          tokenHash: data.tokenHash,
          familyId: data.familyId,
          replacedByTokenHash: data.replacedByTokenHash ?? null,
          lastActiveAt: data.lastActiveAt ?? new Date(),
          expiresAt: data.expiresAt,
          revokedAt: data.revokedAt ?? null,
          revokeReason: data.revokeReason ?? null,
          userAgent: data.userAgent ?? null,
          ipAddress: data.ipAddress ?? null,
        };
        refreshTokens.set(row.id, row);
        return row;
      }),
      findUnique: jest.fn(
        async ({
          where,
          include,
        }: {
          where: { tokenHash: string };
          include?: { user?: { include?: { shop?: unknown } } };
        }) => {
          const row = Array.from(refreshTokens.values()).find((r) => r.tokenHash === where.tokenHash);
          if (!row) return null;
          if (include?.user) {
            const u = users.get(row.userId)!;
            return { ...row, user: { ...u, shop: shops.get(u.shopId)! } };
          }
          return { ...row };
        },
      ),
      updateMany: jest.fn(
        async ({
          where,
          data,
        }: {
          where: { id?: string; familyId?: string; userId?: string; revokedAt?: null };
          data: Partial<MockRefreshRow>;
        }) => {
          let count = 0;
          for (const row of refreshTokens.values()) {
            const matches =
              (where.id === undefined || row.id === where.id) &&
              (where.familyId === undefined || row.familyId === where.familyId) &&
              (where.userId === undefined || row.userId === where.userId) &&
              (where.revokedAt === undefined || row.revokedAt === where.revokedAt);
            if (matches) {
              Object.assign(row, data);
              count += 1;
            }
          }
          return { count };
        },
      ),
    },
    $transaction: jest.fn(async (cb: (tx: unknown) => Promise<unknown>): Promise<unknown> => cb(mockDb)),
  };

  return { shops, users, refreshTokens, mockDb };
}

describe('Owner Seed, Sliding 30-day Session, Rotation, Revocation & Language', () => {
  // Synthetic test credentials (or supplied via environment when verifying locally)
  const testPhone = process.env.TEST_SEED_PHONE || '9000012345';
  const testPassword = process.env.TEST_SEED_PASSWORD || 'TempTestPass!99';

  beforeEach(() => {
    jest.restoreAllMocks();
  });

  test('seedOwnerFromEnv creates SHOP_OWNER with bcrypt hash, EN default, and is idempotent', async () => {
    const store = createInMemoryStore();
    const envObj = {
      SEED_OWNER_PHONE: `+91 ${testPhone}`,
      SEED_OWNER_PASSWORD: testPassword,
      SEED_SHOP_NAME: 'Test Studio',
      SEED_OWNER_NAME: 'Test Owner',
    } as unknown as NodeJS.ProcessEnv;

    const first = await seedOwnerFromEnv(store.mockDb as unknown as PrismaClient, envObj);
    expect(first.action).toBe('created');
    expect(store.shops.size).toBe(1);
    expect(store.users.size).toBe(1);

    const createdUser = Array.from(store.users.values())[0];
    expect(createdUser.phone).toBe(testPhone);
    expect(createdUser.role).toBe(UserRole.SHOP_OWNER);
    expect(createdUser.language).toBe(Language.EN);
    expect(createdUser.passwordHash).not.toBe(testPassword);
    expect(await bcrypt.compare(testPassword, createdUser.passwordHash)).toBe(true);

    const originalHash = createdUser.passwordHash;

    // Rerun seed with a DIFFERENT password — MUST NOT overwrite password or create duplicate shop/user
    const second = await seedOwnerFromEnv(store.mockDb as unknown as PrismaClient, {
      ...envObj,
      SEED_OWNER_PASSWORD: 'CompletelyDifferentPassword!',
    });
    expect(second.action).toBe('skipped_existing');
    expect(store.shops.size).toBe(1);
    expect(store.users.size).toBe(1);
    expect(Array.from(store.users.values())[0].passwordHash).toBe(originalHash);

    // Skips cleanly when env vars are missing
    const third = await seedOwnerFromEnv(store.mockDb as unknown as PrismaClient, {});
    expect(third.action).toBe('skipped_missing_env');
  });

  test('full auth lifecycle: login, invalid login, 15m JWT, sliding 30d refresh, rotation, reuse detection, inactivity expiry, logout, password change, language persistence', async () => {
    const store = createInMemoryStore();
    jest.spyOn(prisma, '$transaction').mockImplementation(store.mockDb.$transaction as never);
    Object.assign(prisma, {
      shop: store.mockDb.shop,
      user: store.mockDb.user,
      refreshToken: store.mockDb.refreshToken,
    });

    // Seed owner
    await seedOwnerFromEnv(store.mockDb as unknown as PrismaClient, {
      SEED_OWNER_PHONE: testPhone,
      SEED_OWNER_PASSWORD: testPassword,
      SEED_OWNER_NAME: 'Owner',
      SEED_SHOP_NAME: 'Tailor Studio',
    } as unknown as NodeJS.ProcessEnv);

    // Invalid password rejected
    await expect(
      authService.login({ phone: testPhone, password: 'wrong-password' }),
    ).rejects.toMatchObject({ statusCode: 401, code: 'INVALID_CREDENTIALS' });

    // Login at Day 0
    const day0 = new Date('2026-01-01T09:00:00.000Z');
    const loginSession = await authService.login(
      { phone: testPhone, password: testPassword },
      { now: day0, userAgent: 'TailorBook-Android/1.0' },
    );

    expect(loginSession.user.role).toBe(UserRole.SHOP_OWNER);
    expect(loginSession.user.language).toBe('EN');
    expect(loginSession.refreshToken).toBeTruthy();

    // Access token expires after exactly 15 minutes (900s)
    const decodedAccess = jwt.decode(loginSession.accessToken) as {
      exp: number;
      iat: number;
      tv: number;
      type: string;
    };
    expect(decodedAccess.exp - decodedAccess.iat).toBe(900);
    expect(decodedAccess.type).toBe('access');
    expect(decodedAccess.tv).toBe(0);

    // Raw refresh token is NEVER stored in DB — only SHA-256 hash
    const storedRows = Array.from(store.refreshTokens.values());
    expect(storedRows).toHaveLength(1);
    expect(storedRows[0].tokenHash).toBe(hashRefreshToken(loginSession.refreshToken));
    expect(storedRows[0].tokenHash).not.toBe(loginSession.refreshToken);

    // Controlled clock: Day 20 -> refresh rotates token & slides inactivity expiry to Day 50
    const day20 = new Date(day0.getTime() + 20 * DAY_MS);
    const refreshed1 = await authService.refresh(loginSession.refreshToken, { now: day20 });
    expect(refreshed1.refreshToken).not.toBe(loginSession.refreshToken);
    expect(new Date(refreshed1.refreshTokenExpiresAt).getTime()).toBe(day20.getTime() + REFRESH_INACTIVITY_MS);

    // Controlled clock: Day 45 (within 30 days of Day 20!) -> still succeeds & slides to Day 75
    const day45 = new Date(day0.getTime() + 45 * DAY_MS);
    const refreshed2 = await authService.refresh(refreshed1.refreshToken, { now: day45 });
    expect(refreshed2.refreshToken).not.toBe(refreshed1.refreshToken);
    expect(new Date(refreshed2.refreshTokenExpiresAt).getTime()).toBe(day45.getTime() + REFRESH_INACTIVITY_MS);

    // Language update to Marathi persists without revoking refresh token or incrementing tokenVersion
    const updatedProfile = await authService.updateProfile(
      loginSession.user.id,
      loginSession.shop.id,
      { language: 'MR' },
    );
    expect(updatedProfile.user.language).toBe('MR');
    expect(updatedProfile.shop.defaultLanguage).toBe('MR');

    const refreshedAfterLang = await authService.refresh(refreshed2.refreshToken, {
      now: new Date(day45.getTime() + 1000),
    });
    expect(refreshedAfterLang.user.language).toBe('MR');

    // Reuse detection: presenting the already-rotated Day 0 token revokes the entire token family!
    await expect(
      authService.refresh(loginSession.refreshToken, { now: new Date(day45.getTime() + 2000) }),
    ).rejects.toMatchObject({ statusCode: 401, code: 'REFRESH_TOKEN_REVOKED' });
    await expect(
      authService.refresh(refreshedAfterLang.refreshToken, { now: new Date(day45.getTime() + 3000) }),
    ).rejects.toMatchObject({ statusCode: 401, code: 'REFRESH_TOKEN_REVOKED' });

    // Fresh login -> simulate 30 days of inactivity -> MUST expire
    const freshLogin = await authService.login({ phone: testPhone, password: testPassword }, { now: day0 });
    const day30Plus = new Date(day0.getTime() + 30 * DAY_MS + 1000);
    await expect(
      authService.refresh(freshLogin.refreshToken, { now: day30Plus }),
    ).rejects.toMatchObject({ statusCode: 401, code: 'REFRESH_TOKEN_EXPIRED' });

    // Logout revokes refresh token
    const logoutSession = await authService.login({ phone: testPhone, password: testPassword }, { now: day0 });
    const logoutRes = await authService.logout(logoutSession.refreshToken, day0);
    expect(logoutRes.loggedOut).toBe(true);
    expect(logoutRes.revokedCount).toBe(1);
    await expect(
      authService.refresh(logoutSession.refreshToken, { now: new Date(day0.getTime() + 60_000) }),
    ).rejects.toMatchObject({ statusCode: 401, code: 'REFRESH_TOKEN_REVOKED' });

    // Password change revokes ALL refresh tokens & immediately invalidates existing access JWT
    const pwSession = await authService.login({ phone: testPhone, password: testPassword }, { now: day0 });
    const oldAccess = pwSession.accessToken;
    const changeRes = await authService.changePassword(
      pwSession.user.id,
      pwSession.shop.id,
      { currentPassword: testPassword, newPassword: 'NewStrongPassword!456' },
      day0,
    );
    expect(changeRes.updated).toBe(true);
    expect(changeRes.revokedSessions).toBeGreaterThanOrEqual(1);

    // Old refresh token is dead
    await expect(
      authService.refresh(pwSession.refreshToken, { now: new Date(day0.getTime() + 1000) }),
    ).rejects.toMatchObject({ statusCode: 401, code: 'REFRESH_TOKEN_REVOKED' });

    // Old access JWT (even before 15m expiry!) is immediately rejected due to tokenVersion mismatch
    const req = { headers: { authorization: `Bearer ${oldAccess}` } } as unknown as Request;
    const res = {} as Response;
    const authErr = await new Promise<unknown>((resolve) => {
      authenticate(req, res, (err) => resolve(err));
    });
    expect(authErr).toMatchObject({ statusCode: 401, code: 'TOKEN_REVOKED' });

    // Login with new password succeeds & keeps Marathi language preference intact!
    const afterPwLogin = await authService.login(
      { phone: testPhone, password: 'NewStrongPassword!456' },
      { now: day0 },
    );
    expect(afterPwLogin.user.language).toBe('MR');

    // Old password no longer works
    await expect(
      authService.login({ phone: testPhone, password: testPassword }, { now: day0 }),
    ).rejects.toMatchObject({ statusCode: 401, code: 'INVALID_CREDENTIALS' });
  });

  test('isRefreshTokenInactiveExpired boundary checks and access token claim shape', () => {
    const start = new Date('2026-01-01T00:00:00.000Z');
    const record = {
      lastActiveAt: start,
      expiresAt: new Date(start.getTime() + 30 * DAY_MS),
    };
    expect(isRefreshTokenInactiveExpired(record, new Date(start.getTime() + 29 * DAY_MS))).toBe(false);
    expect(isRefreshTokenInactiveExpired(record, new Date(start.getTime() + 30 * DAY_MS))).toBe(true);

    const token = signAccessToken({
      sub: 'u1',
      shopId: 's1',
      role: UserRole.SHOP_OWNER,
      phone: '9000012345',
      tokenVersion: 2,
    });
    const decoded = jwt.decode(token) as { role: string; tv: number; type: string; exp: number; iat: number };
    expect(decoded.role).toBe('SHOP_OWNER');
    expect(decoded.tv).toBe(2);
    expect(decoded.type).toBe('access');
    expect(decoded.exp - decoded.iat).toBe(900);
  });
});
