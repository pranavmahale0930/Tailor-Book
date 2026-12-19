import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { Language, PrismaClient, UserRole } from '@prisma/client';
import { DEFAULT_SERVICES } from '../src/modules/services/defaultServices';
import { normalizePhone } from '../src/utils/money';

export async function seedDefaultServicesForShop(
  client: PrismaClient,
  shopId: string,
): Promise<number> {
  let createdOrUpdated = 0;

  for (const service of DEFAULT_SERVICES) {
    // Only create if missing so we never overwrite the shop owner's customized prices on re-seed.
    const existing = await client.serviceCatalog.findFirst({
      where: {
        shopId,
        OR: [{ code: service.code }, { name: service.name }],
      },
    });

    if (!existing) {
      await client.serviceCatalog.create({
        data: {
          shopId,
          code: service.code,
          name: service.name,
          nameMr: service.nameMr,
          category: service.category,
          defaultPrice: service.defaultPrice,
          description: service.description,
          sortOrder: service.sortOrder,
          isActive: true,
        },
      });
      createdOrUpdated += 1;
    } else if (!existing.code || !existing.nameMr) {
      await client.serviceCatalog.update({
        where: { id: existing.id },
        data: {
          code: existing.code ?? service.code,
          nameMr: existing.nameMr ?? service.nameMr,
        },
      });
    }
  }

  return createdOrUpdated;
}

export interface OwnerSeedResult {
  action: 'created' | 'skipped_existing' | 'skipped_missing_env';
  shopId?: string;
  userId?: string;
}

/**
 * Idempotent initial SHOP_OWNER seed reading credentials strictly from environment variables.
 * Never hardcodes or logs plaintext credentials, and never overwrites an existing account's password.
 */
export async function seedOwnerFromEnv(
  client: PrismaClient,
  sourceEnv: NodeJS.ProcessEnv = process.env,
): Promise<OwnerSeedResult> {
  const rawPhone = sourceEnv.SEED_OWNER_PHONE?.trim();
  const rawPassword = sourceEnv.SEED_OWNER_PASSWORD;

  if (!rawPhone || !rawPassword) {
    return { action: 'skipped_missing_env' };
  }

  const normalizedPhone = normalizePhone(rawPhone);
  if (normalizedPhone.length < 10 || normalizedPhone.length > 15) {
    throw new Error('SEED_OWNER_PHONE must be a valid 10 to 15 digit mobile number');
  }
  if (rawPassword.length < 6) {
    throw new Error('SEED_OWNER_PASSWORD must be at least 6 characters');
  }

  const existingUser = await client.user.findUnique({
    where: { phone: normalizedPhone },
    select: { id: true, shopId: true },
  });

  if (existingUser) {
    return {
      action: 'skipped_existing',
      shopId: existingUser.shopId,
      userId: existingUser.id,
    };
  }

  const language: Language =
    sourceEnv.SEED_OWNER_LANGUAGE?.trim().toUpperCase() === 'MR' ? Language.MR : Language.EN;
  const shopName = sourceEnv.SEED_SHOP_NAME?.trim() || 'TailorBook Studio';
  const ownerName = sourceEnv.SEED_OWNER_NAME?.trim() || 'Shop Owner';
  const passwordHash = await bcrypt.hash(rawPassword, 12);

  const created = await client.$transaction(async (tx) => {
    const shop = await tx.shop.create({
      data: {
        name: shopName,
        phone: normalizedPhone,
        currency: 'INR',
        defaultLanguage: language,
      },
    });

    const user = await tx.user.create({
      data: {
        shopId: shop.id,
        name: ownerName,
        phone: normalizedPhone,
        passwordHash,
        role: UserRole.SHOP_OWNER,
        language,
        isActive: true,
      },
      select: { id: true, shopId: true },
    });

    return user;
  });

  return {
    action: 'created',
    shopId: created.shopId,
    userId: created.id,
  };
}

async function main() {
  const prisma = new PrismaClient();
  try {
    console.log('Starting idempotent TailorBook seed...');

    const ownerResult = await seedOwnerFromEnv(prisma);
    if (ownerResult.action === 'created') {
      console.log('Initial SHOP_OWNER account and shop created.');
    } else if (ownerResult.action === 'skipped_existing') {
      console.log('Owner account already exists — skipped without modifying password or creating duplicates.');
    } else {
      console.log('Owner seed environment variables not set — skipped owner creation.');
    }

    const shops = await prisma.shop.findMany({ select: { id: true, name: true } });
    if (shops.length === 0) {
      console.log('No shops found yet. Default services will be seeded when an owner registers or is seeded.');
      return;
    }

    for (const shop of shops) {
      const count = await seedDefaultServicesForShop(prisma, shop.id);
      console.log(`Shop "${shop.name}": added ${count} missing default services.`);
    }

    console.log('Seed completed cleanly.');
  } finally {
    await prisma.$disconnect();
  }
}

if (require.main === module) {
  main().catch((error) => {
    console.error('Seed failed:', error instanceof Error ? error.message : 'Unknown error');
    process.exit(1);
  });
}
