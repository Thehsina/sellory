# Sellory Database Migrations

These SQL migrations define the complete multi-tenant PostgreSQL schema, Row Level Security (RLS) policies, Supabase Storage isolation, and atomic RPC functions.

## Applying Migrations

### Option A: Supabase Dashboard (SQL Editor)
Run each file in order inside your Supabase project's **SQL Editor**:
1. `supabase/migrations/202611300001_initial_schema.sql`
2. `supabase/migrations/202611300002_rls_and_storage.sql`
3. `supabase/migrations/202611300003_rpc_functions.sql`
4. `supabase/migrations/202611300004_business_onboarding_fields.sql`
5. `supabase/migrations/202611300005_order_lifecycle_rpc.sql`
6. `supabase/migrations/202611300006_harden_orders_inventory_rls.sql`
7. `supabase/migrations/202611300007_phase9_invoices_payments_hardening.sql`
8. `supabase/migrations/202612050001_auto_confirm_paid_orders.sql`
9. `supabase/migrations/202612060001_demo_mode_seed_and_reset.sql`

### Option B: Supabase CLI
```bash
npx supabase link --project-ref <your-project-ref>
npx supabase db push
```

## Regenerating TypeScript Types (Optional)
Whenever you modify the schema in Supabase, update `src/types/database.ts`:
```bash
npx supabase gen types typescript --linked > src/types/database.ts
```
