# Gudangin WMS

Warehouse management application using Next.js, TypeScript, PostgreSQL on Neon,
Clerk, Resend, Cloudflare R2, and Cloudflare Workers.

## Local setup

Requirements: Node.js 20.9 or later and npm.

1. Copy `.env.example` to `.env.local` and add development credentials.
2. Set `DATABASE_URL` to Neon's pooled connection URL and `DIRECT_URL` to its
   direct connection URL.
3. Configure Clerk, Resend, and an R2 S3 API token and bucket.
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
against Neon, verify access to the R2 bucket, and validate the Resend API key by
listing domains. The check does not send email or modify stored data.

## Database

The initial Prisma schema contains a user profile and WMS role enum. New Clerk
accounts start with the `PENDING` role. Assign business roles through a reviewed
administrative flow before granting access to WMS data.

Create and apply the first migration after setting `DIRECT_URL`:

```powershell
npm run db:migrate
```

## Cloudflare Workers

This app uses the OpenNext Cloudflare adapter. Copy `.dev.vars.example` to
`.dev.vars` for local Worker preview, then configure the credentials as Worker
secrets/variables in Cloudflare. `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` must also
be supplied to the build because it is a public build-time value.

```powershell
npm run preview
npm run deploy
```

The R2 integration uses the S3-compatible endpoint. Create the bucket and an
R2 API token with the minimum required bucket permissions before running the
connection check.

OpenNext reports limited Windows support. If the Worker preview build fails
with a symlink permission error, run it from WSL/Linux or a Linux CI runner.

## Security notes

- Never commit `.env.local`, `.dev.vars`, or provider secrets.
- The integration check requires an authenticated Clerk session.
- The Resend check only reads domain metadata; it never sends a message.
- User roles are stored in PostgreSQL and should be enforced server-side.
