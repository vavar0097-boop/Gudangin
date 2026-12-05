import { S3Client } from "@aws-sdk/client-s3";

const globalForR2 = globalThis as typeof globalThis & {
  r2Client?: S3Client;
};

export function getR2Client() {
  const accountId = process.env.R2_ACCOUNT_ID;
  const accessKeyId = process.env.R2_ACCESS_KEY_ID;
  const secretAccessKey = process.env.R2_SECRET_ACCESS_KEY;

  if (!accountId || !accessKeyId || !secretAccessKey) {
    throw new Error("R2 account ID and API credentials must be configured.");
  }

  if (!globalForR2.r2Client) {
    globalForR2.r2Client = new S3Client({
      endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
      region: "auto",
      forcePathStyle: true,
      credentials: { accessKeyId, secretAccessKey },
    });
  }

  return globalForR2.r2Client;
}
