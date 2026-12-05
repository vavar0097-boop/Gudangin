import { getCloudflareContext } from "@opennextjs/cloudflare";

export async function getR2Bucket() {
  const { env } = await getCloudflareContext({ async: true });
  const bucket = env.R2_BUCKET;
  if (!bucket) {
    throw new Error("R2_BUCKET binding is not configured.");
  }
  return bucket;
}
