# Gudangin WMS

Warehouse management application using Next.js, TypeScript, PostgreSQL on Neon,
email/password authentication, Resend, Cloudflare R2, and Cloudflare Workers.

## Local setup

Requirements: Node.js 20.9 or later and npm.

1. Copy `.env.example` to `.env.local` and add local credentials.
2. Set `DATABASE_URL` to Neon's pooled connection URL and `DIRECT_URL` to its
   direct connection URL.
3. Set a random `OWNER_SETUP_TOKEN` of at least 32 characters. It is used only
   to create the first owner account.
4. Configure Resend if operational email is needed; the local Worker setup binds
   the existing R2 bucket.
5. Install dependencies and generate the Prisma client:

   ```powershell
   npm install
   npx prisma generate
   ```

6. Apply the database migration and start the development server:

   ```powershell
   npm run db:migrate
   npm run dev
   ```

If the database has no owner, visit `/setup/owner` and enter the setup token to
create the first owner. Public registration is disabled. The owner can create
staff accounts and assign their WMS role at `/users`. After signing in, use
**Jalankan tes** to verify the app session, run `SELECT 1` against Neon, list at
most one object name from R2, and validate the Resend API key by listing domains.
The R2 check requires bucket listing permission. The check does not send email
or modify stored data.

## Database

The Prisma schema includes the email/password identity and the first WMS data
foundation for one company with multiple warehouses and bin-level locations:

- Product catalog, categories, units of measure, customers, and suppliers.
- Stock balances and a movement ledger, plus receipts and count adjustments.
- Sales orders with approval/fulfillment states and location-level reservations.
- Partial deliveries, invoices, payment allocations, and collection follow-ups.
- User attribution and audit events for operational records.

Inventory quantities use each product's base unit. Monetary values default to
IDR. `InventoryMovement` records the stock history; `InventoryBalance` is the
current on-hand projection and must be updated in the same database transaction
as each posted movement. Approval reserves stock; dispatch reduces on-hand stock.
The initial master-data UI at `/master-data` supports units, categories, products,
customers, warehouses, and warehouse locations. Stock receipt, adjustment,
order-approval/reservation, and dispatch workflows still need to be implemented.

Passwords are hashed with PBKDF2-HMAC-SHA-256; sessions use random HTTP-only
cookies whose hashes are stored in Neon. New accounts must be created by the
owner; public signup is disabled.

Apply the migration after setting `DIRECT_URL`:

```powershell
npm run db:migrate
```

For an already-deployed production database, run
`npm run db:migrate:deploy` from a trusted terminal after configuring
`DIRECT_URL`.

## Cloudflare Workers

This app is a full-stack Next.js app and deploys to **Cloudflare Workers** using
the OpenNext adapter. Cloudflare Pages is not used; Pages is only appropriate
here if the app is changed to a static export.

```powershell
npx wrangler login
npm run preview
npm run deploy
```

For local Worker preview, copy `.dev.vars.example` to `.dev.vars`. Add the
following GitHub repository secrets and variables before using
**Actions → Deploy Cloudflare Worker → Run workflow**:

- Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`
- Variables: `NEXT_PUBLIC_APP_URL`, `RESEND_FROM_EMAIL`

After the first deploy, add these under the Worker **Settings → Variables and
Secrets**. Keep the sensitive values as secrets:

- Secrets: `DATABASE_URL`, `OWNER_SETUP_TOKEN`, `RESEND_API_KEY`

The workflow maps the GitHub variables to Worker variables during deploy. Run
the Prisma migration against Neon before visiting `/setup/owner`. Remove
`OWNER_SETUP_TOKEN` from Worker secrets after the first owner account is
created.

The R2 integration uses a native Worker binding to the existing `gudangin`
bucket, so the app does not need R2 S3 API credentials for server-side access.
The deployment targets the existing `gudangin` Worker and replaces its current
placeholder code. `NEXT_PUBLIC_APP_URL` should be set to the production
`workers.dev` URL.
The deployment workflow is manual so it will not deploy until you explicitly
run it. Configure a Cloudflare API token scoped to this account and with the
minimum Worker deployment permissions required by Wrangler. Runtime credentials
are set directly in Cloudflare and are not copied into GitHub Actions.

OpenNext reports limited Windows support. If the Worker preview build fails
with a symlink permission error, run it from WSL/Linux or a Linux CI runner.

## Security notes

- Never commit `.env.local`, `.dev.vars`, or provider secrets.
- The integration check requires an authenticated app session.
- The Resend check only reads domain metadata; it never sends a message.
- User roles are stored in PostgreSQL and should be enforced server-side.
- Login attempts are throttled, and session cookies are HTTP-only and same-site.
