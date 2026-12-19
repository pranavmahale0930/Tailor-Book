import type { UserRole } from '@prisma/client';

export interface AuthContext {
  userId: string;
  shopId: string;
  role: UserRole;
  phone: string;
}

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export {};
