# FlowPilot - Multi-Tenant Project Management SaaS

A production-ready multi-tenant project management application built with Next.js 16, Supabase, and shadcn/ui.

> **First Time Setup**: See [Database Setup](#database-setup) below before running the app.

## Features

- **Multi-Tenant Architecture**: Complete tenant isolation using Supabase RLS policies
- **Subscription Management**: FREE and PRO plans with feature-based access control
- **Entitlement System**: Server-side validation for all protected features
- **Usage Tracking**: Atomic increments with race condition prevention
- **Modern UI**: Clean interface with Tailwind CSS and shadcn/ui components

## Tech Stack

- **Framework**: Next.js 16 (App Router)
- **Database**: Supabase (PostgreSQL + Auth + RLS)
- **UI Components**: shadcn/ui
- **Styling**: Tailwind CSS v4
- **Icons**: lucide-react
- **Package Manager**: pnpm

## Getting Started

### Prerequisites

- Node.js 18+
- pnpm 8+
- Supabase account

### Installation

```bash
# Clone the repository
git clone <repository-url>
cd flowpilot

# Install dependencies
pnpm install

# Set up environment variables
cp .env.example .env.local
# Edit .env.local with your Supabase credentials
```

### Database Setup

1. Create a new Supabase project at [supabase.com](https://supabase.com)
2. Copy your Supabase URL and anon key from Project Settings → API
3. Update `.env.local` with your credentials:
   ```
   NEXT_PUBLIC_SUPABASE_URL=your-supabase-url
   NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
   ```
4. Run the database schema in Supabase SQL Editor:
   - Go to SQL Editor in Supabase dashboard
   - Copy contents of `supabase-schema.sql`
   - Click "Run"
5. Alternatively, use Supabase CLI:
   ```bash
   supabase db push
   ```

> **Important**: The schema includes RLS policies for tenant isolation and seed data for plans/features.

### Development

```bash
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Project Structure

```
src/
├── app/
│   ├── (auth)/
│   │   └── login/page.tsx          # Login page
│   ├── dashboard/
│   │   ├── layout.tsx              # Dashboard layout
│   │   ├── page.tsx                # Dashboard home
│   │   ├── projects/
│   │   │   ├── page.tsx           # Projects list
│   │   │   └── create/page.tsx    # Create project
│   │   ├── analytics/page.tsx     # Analytics (feature-gated)
│   │   └── settings/page.tsx      # Settings
│   ├── api/
│   │   ├── projects/route.ts      # Projects API
│   │   └── middleware/
│   │       └── entitlement.ts      # Entitlement check API
│   └── actions/
│       ├── project.ts               # Project server actions
│       └── subscription.ts         # Subscription server actions
├── components/
│   ├── ui/                         # shadcn/ui components
│   ├── layout/                     # Layout components (Sidebar, Header)
│   └── shared/                     # Shared components (FeatureGate, PlanBadge)
├── lib/
│   ├── supabase.ts                 # Supabase client
│   ├── entitlement.ts              # Entitlement check logic
│   ├── constants.ts                # App constants
│   └── utils.ts                    # Utility functions
└── middleware.ts                   # Next.js middleware
```

## Subscription Plans

### FREE Plan
- ✅ CREATE_PROJECT
- ❌ ADD_MEMBER
- ❌ VIEW_ANALYTICS
- ❌ PRIORITY_SUPPORT
- **Limit**: 2 projects max

### PRO Plan
- ✅ CREATE_PROJECT
- ✅ ADD_MEMBER
- ✅ VIEW_ANALYTICS
- ✅ PRIORITY_SUPPORT
- **Limit**: 10 projects max

## API Routes

### Projects API

```
POST /api/projects
  Body: { name: string, orgId: string }
  Response: { success: true, data: Project }

GET /api/projects?orgId=<orgId>
  Response: { success: true, data: Project[] }
```

### Entitlement Check

```
POST /api/middleware/entitlement
  Body: { orgId: string, featureKey: string, usageKey?: string }
  Response: { allowed: true }
  Errors: 403 with error code
```

## Error Codes

| Code | Description |
|------|-------------|
| `NO_ACTIVE_SUBSCRIPTION` | No active subscription found |
| `FEATURE_NOT_AVAILABLE` | Feature not enabled on plan |
| `USAGE_LIMIT_EXCEEDED` | Usage limit reached |
| `FEATURE_NOT_FOUND` | Feature key doesn't exist |

## Security

- All queries filter by `org_id` for tenant isolation
- RLS policies enforced at database level
- API routes validate entitlements server-side
- UI-level feature hiding is cosmetic only (never trusted)

## License

MIT
