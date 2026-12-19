# TailorBook

Production-ready Android tailoring management application for ladies' tailoring businesses, with complete English and Marathi support.

## Architecture

- **Backend (`/backend`)**: Node.js, Express, TypeScript, Prisma ORM, PostgreSQL, Zod, bcryptjs, JWT (modular monolith).
- **Mobile (`/mobile`)**: React Native, Expo (SDK 52), Expo Router, TypeScript, React Native Paper, Zustand, Axios, i18next (English & Marathi), Expo SecureStore.
- **Infrastructure (Stage 2)**: Supabase PostgreSQL, Render Web Service (`render.yaml`), GitHub, EAS Build (direct Android APK).

## Project Structure

```
Tailor-Book/
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/20261219000000_init/migration.sql
│   │   └── seed.ts
│   ├── src/
│   │   ├── config/          # env, prisma, redacted structured logger
│   │   ├── middleware/      # JWT auth, Zod validation, rate limiter, error handler
│   │   ├── utils/           # ApiError, asyncHandler, exact paise money helpers, pagination
│   │   └── modules/         # auth, customers, measurements, services, orders, payments, analytics, exports
│   └── tests/               # unit + full end-to-end integration tests
├── mobile/
│   ├── app/                 # Expo Router file-based screens
│   │   ├── (auth)/          # login, register
│   │   ├── (tabs)/          # Home, Orders, Customers, Reports, Settings
│   │   ├── customers/       # new, detail, edit
│   │   ├── measurements/    # new garment-specific measurement
│   │   ├── orders/          # new, detail, edit
│   │   ├── payments/        # record payment
│   │   └── settings/        # profile, services, CSV/PDF export, account
│   └── src/
│       ├── theme/           # Warm minimal neutral design system
│       ├── components/      # Reusable UI primitives & searchable selectors
│       ├── api/             # Typed Axios API modules
│       ├── store/           # Zustand auth & language store
│       ├── i18n/            # Complete EN & MR translations (307 keys each)
│       ├── types/
│       ├── constants/
│       └── utils/
├── docs/
│   ├── DATABASE.md          # ER diagram & schema notes
│   ├── API.md               # REST API documentation
│   └── DEPLOYMENT.md        # Stage 2 runbook (Supabase, Render, GitHub, EAS APK)
└── render.yaml
```

## Running Locally

### 1. Backend
```bash
cd backend
cp .env.example .env
# Set DATABASE_URL, DIRECT_URL, TEST_DATABASE_URL, and JWT_SECRET in .env
npm install
npx prisma migrate deploy
npm run prisma:seed
npm run dev
```

Health check: `http://localhost:4000/api/health`

### 2. Tests
Ensure `TEST_DATABASE_URL` points to a **separate test database** whose name contains `test`:
```bash
cd backend
npm test
```

### 3. Mobile
```bash
cd mobile
cp .env.example .env
# Emulator: EXPO_PUBLIC_API_URL=http://10.0.2.2:4000/api
# Physical phone on same Wi-Fi: EXPO_PUBLIC_API_URL=http://<YOUR_LAN_IP>:4000/api
npm install
npm start
```

## Documentation
- [Database & ER Diagram](docs/DATABASE.md)
- [API Reference](docs/API.md)
- [Deployment & Maintenance Runbook](docs/DEPLOYMENT.md)
# Tailor-Book
