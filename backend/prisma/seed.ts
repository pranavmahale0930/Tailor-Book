import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { PrismaClient, UserRole } from '@prisma/client';
import { DEFAULT_SERVICES } from '../src/modules/services/defaultServices';

const prisma = new PrismaClient();

export async function seedDefaultServicesForShop(shopId: string): Promise<number> {
  let createdOrUpdated = 0;

  for (const service of DEFAULT_SERVICES) {
    // Only create if missing so we never overwrite the shop owner's customized prices on re-seed!
    const existing = await prisma.serviceCatalog.findFirst({
      where: {
        shopId,
        OR: [{ code: service.code }, { name: service.name }],
      },
    });

    if (!existing) {
      await prisma.serviceCatalog.create({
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
      await prisma.serviceCatalog.update({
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

async function main() {
  console.log('Starting idempotent TailorBook seed...');

  // 1. If SEED_OWNER_PHONE & SEED_OWNER_PASSWORD are provided, ensure owner + shop exist
  const ownerPhone = process.env.SEED_OWNER_PHONE?.trim();
  const ownerPassword = process.env.SEED_OWNER_PASSWORD;

  if (ownerPhone && ownerPassword) {
    const existingUser = await prisma.user.findUnique({ where: { phone: ownerPhone } });
    if (!existingUser) {
      const passwordHash = await bcrypt.hash(ownerPassword, 12);
      const shop = await prisma.shop.create({
        data: {
          name: process.env.SEED_SHOP_NAME?.trim() || 'TailorBook Studio',
          phone: ownerPhone,
          currency: 'INR',
        },
      });
      await prisma.user.create({
        data: {
          shopId: shop.id,
          name: process.env.SEED_OWNER_NAME?.trim() || 'Shop Owner',
          phone: ownerPhone,
          passwordHash,
          role: UserRole.OWNER,
        },
      });
      console.log(`Created initial shop "${shop.name}" and owner account.`);
    } else {
      console.log('Owner account already exists — skipping user creation.');
    }
  }

  // 2. Seed missing default services for every existing shop (never modifies owner-edited prices)
  const shops = await prisma.shop.findMany({ select: { id: true, name: true } });
  if (shops.length === 0) {
    console.log('No shops found yet. Default services will be automatically seeded when an owner registers.');
    return;
  }

  for (const shop of shops) {
    const count = await seedDefaultServicesForShop(shop.id);
    console.log(`Shop "${shop.name}": added ${count} missing default services.`);
  }

  console.log('Seed completed cleanly.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
