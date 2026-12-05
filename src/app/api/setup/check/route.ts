import { auth } from "@clerk/nextjs/server";
import { HeadBucketCommand } from "@aws-sdk/client-s3";
import { Resend } from "resend";
import { getR2Client } from "@/lib/r2";
import { getPrismaClient } from "@/lib/prisma";

type CheckStatus = "connected" | "not_configured" | "failed";

type ServiceResult = {
  name: string;
  status: CheckStatus;
  detail: string;
};

async function checkService(
  name: string,
  configured: boolean,
  check: () => Promise<void>,
): Promise<ServiceResult> {
  if (!configured) {
    return { name, status: "not_configured", detail: "Belum diatur" };
  }

  try {
    await check();
    return { name, status: "connected", detail: "Terhubung" };
  } catch (error) {
    console.error(`Integration check failed for ${name}`, error);
    return { name, status: "failed", detail: "Gagal; periksa log server" };
  }
}

export async function POST() {
  if (!process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY || !process.env.CLERK_SECRET_KEY) {
    return Response.json(
      { error: "Konfigurasi Clerk belum lengkap." },
      { status: 503 },
    );
  }

  const { userId } = await auth();
  if (!userId) {
    return Response.json({ error: "Silakan login untuk menjalankan tes." }, { status: 401 });
  }

  const resendConfigured = Boolean(process.env.RESEND_API_KEY);
  const r2Configured = Boolean(
    process.env.R2_ACCOUNT_ID &&
      process.env.R2_ACCESS_KEY_ID &&
      process.env.R2_SECRET_ACCESS_KEY &&
      process.env.R2_BUCKET_NAME,
  );

  const services = await Promise.all([
    Promise.resolve<ServiceResult>({
      name: "Clerk",
      status: "connected",
      detail: "Sesi pengguna aktif",
    }),
    checkService("Neon", Boolean(process.env.DATABASE_URL), async () => {
      await getPrismaClient().$queryRaw`SELECT 1`;
    }),
    checkService("R2", r2Configured, async () => {
      const bucketName = process.env.R2_BUCKET_NAME;
      if (!bucketName) {
        throw new Error("R2_BUCKET_NAME is required.");
      }
      await getR2Client().send(new HeadBucketCommand({ Bucket: bucketName }));
    }),
    checkService("Resend", resendConfigured, async () => {
      const apiKey = process.env.RESEND_API_KEY;
      if (!apiKey) {
        throw new Error("RESEND_API_KEY is required.");
      }
      const { error } = await new Resend(apiKey).domains.list();
      if (error) {
        throw new Error("Resend rejected the API key.");
      }
    }),
  ]);

  return Response.json({ services });
}
