Authentication & RBAC

Endpoints:
- POST /api/auth/register { email, password, name, orgName } -> creates org and admin user
- POST /api/auth/login { email, password } -> returns token

Middleware:
- requireAuth -> checks Bearer token
- requireRole('admin') -> restricts by role

Seed script: `ts-node scripts/seed.ts` creates DemoOrg and admin@demo.local / password
