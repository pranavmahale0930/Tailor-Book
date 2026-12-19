import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserRole } from '@prisma/client';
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

function signToken(payload: { sub: string; shopId: string; role: UserRole; phone: string }) {
  return jwt.sign(payload, env.JWT_SECRET, {
    expiresIn: env.JWT_EXPIRES_IN as jwt.SignOptions['expiresIn'],
  });
}

function serializeSession(user: {
  id: string;
  shopId: string;
  name: string;
  phone: string;
  email: string | null;
  role: UserRole;
  language: 'EN' | 'MR';
  shop: {
    id: string;
    name: string;
    phone: string | null;
    address: string | null;
    currency: string;
    defaultLanguage: 'EN' | 'MR';
  };
}) {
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

export const authService = {
  async register(input: RegisterInput) {
    const existing = await prisma.user.findUnique({ where: { phone: input.phone } });
    if (existing) {
      throw ApiError.conflict(
        'An account with this mobile number already exists',
        'PHONE_ALREADY_REGISTERED',
      );
    }

    const passwordHash = await bcrypt.hash(input.password, 12);

    const user = await prisma.$transaction(async (tx) => {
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
          role: UserRole.OWNER,
          language: input.language,
        },
        include: {
          shop: {
            select: {
              id: true,
              name: true,
              phone: true,
              address: true,
              currency: true,
              defaultLanguage: true,
            },
          },
        },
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

      return createdUser;
    });

    const token = signToken({
      sub: user.id,
      shopId: user.shopId,
      role: user.role,
      phone: user.phone,
    });

    return {
      token,
      ...serializeSession(user),
    };
  },

  async login(input: LoginInput) {
    const user = await prisma.user.findUnique({
      where: { phone: input.phone },
      include: {
        shop: {
          select: {
            id: true,
            name: true,
            phone: true,
            address: true,
            currency: true,
            defaultLanguage: true,
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw ApiError.unauthorized('Invalid mobile number or password', 'INVALID_CREDENTIALS');
    }

    const valid = await bcrypt.compare(input.password, user.passwordHash);
    if (!valid) {
      throw ApiError.unauthorized('Invalid mobile number or password', 'INVALID_CREDENTIALS');
    }

    const token = signToken({
      sub: user.id,
      shopId: user.shopId,
      role: user.role,
      phone: user.phone,
    });

    return {
      token,
      ...serializeSession(user),
    };
  },

  async getMe(userId: string, shopId: string) {
    const user = await prisma.user.findFirst({
      where: { id: userId, shopId, isActive: true },
      include: {
        shop: {
          select: {
            id: true,
            name: true,
            phone: true,
            address: true,
            currency: true,
            defaultLanguage: true,
          },
        },
      },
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
        include: {
          shop: {
            select: {
              id: true,
              name: true,
              phone: true,
              address: true,
              currency: true,
              defaultLanguage: true,
            },
          },
        },
      });
    });

    return serializeSession(updated);
  },

  async changePassword(userId: string, shopId: string, input: ChangePasswordInput) {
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
    await prisma.user.update({
      where: { id: userId },
      data: { passwordHash: newHash },
    });

    return { updated: true };
  },
};
