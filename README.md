# Gudangin WMS

Warehouse management application using Next.js, TypeScript, PostgreSQL on Neon,
Clerk, Resend, Cloudflare R2, and Cloudflare Workers.

## Local setup

Requirements: Node.js 20.9 or later and npm.

1. Copy `.env.example` to `.env.local` and add development credentials.
2. Set `DATABASE_URL` to Neon's pooled connection URL and `DIRECT_URL` to its
   direct connection URL.
3. Configure Clerk and Resend; the local Worker setup binds the existing R2 bucket.
4. Install dependencies and generate the Prisma client:

   ```powershell
   npm install
   npx prisma generate
   ```

5. Start the development server:

   ```powershell
   npm run dev
   ```

The application shows an integration setup checklist until Clerk is configured.
After signing in, use **Jalankan tes** to check the Clerk session, run `SELECT 1`
against Neon, list at most one object name from R2, and validate the Resend API
key by listing domains. The R2 check requires bucket listing permission. The
check does not send email or modify stored data.

## Database

The initial Prisma schema contains a user profile and WMS role enum. New Clerk
accounts start with the `PENDING` role. Assign business roles through a reviewed
administrative flow before granting access to WMS data.

Create and apply the first migration after setting `DIRECT_URL`:

```powershell
npm run db:migrate
```

## Cloudflare Workers

This app is a full-stack Next.js app and deploys to **Cloudflare Workers** using
the OpenNext adapter. Cloudflare Pages is not used; Pages is only appropriate
here if the app is changed to a static export.

```powershell
npx wrangler login
npm run preview
npm run deploy
```

For local Worker preview, copy `.dev.vars.example` to `.dev.vars`. Set
`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` in the build environment. Add the following
GitHub repository secrets and variable before using **Actions → Deploy
Cloudflare Worker → Run workflow**:

- Secrets: `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`
- Variables: `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY`,
  `RESEND_FROM_EMAIL`

After the first deploy, add these under the Worker **Settings → Variables and
Secrets**. Keep the sensitive values as secrets:

- Secrets: `CLERK_SECRET_KEY`, `DATABASE_URL`, `RESEND_API_KEY`

The workflow maps the two GitHub variables to Worker variables during deploy.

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
- The integration check requires an authenticated Clerk session.
- The Resend check only reads domain metadata; it never sends a message.
- User roles are stored in PostgreSQL and should be enforced server-side.
