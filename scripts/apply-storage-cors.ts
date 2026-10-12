/**
 * One-shot maintenance script (run during a temporary buildCommand
 * patch): installs the fixed CORS policy on the object-storage bucket
 * so browsers can stream presigned model uploads straight to it.
 *
 * Tries the S3-compatible PutBucketCors first; if the application key
 * is not allowed to set CORS over S3, falls back to the B2 native API
 * (b2_authorize_account + b2_update_bucket) with the same credentials.
 * The policy is constant — never caller-controlled. Idempotent.
 *
 * Usage: npx tsx scripts/apply-storage-cors.ts   (needs STORAGE_* env)
 */
import { PutBucketCorsCommand, S3Client } from "@aws-sdk/client-s3";

function buildOrigins(): string[] {
  return [
    ...new Set(
      [
        process.env.NEXT_PUBLIC_APP_URL ?? "https://malekano.vercel.app",
        "https://malekano.vercel.app",
        "http://localhost:3000",
      ]
        .map((origin) => origin.replace(/\/$/, ""))
        .filter(Boolean),
    ),
  ];
}

function s3ErrorInfo(error: unknown): { code: string; message: string } {
  const e = error as { Code?: string; code?: string; message?: string; $metadata?: { httpStatusCode?: number } };
  return {
    code: String(e?.Code ?? e?.code ?? e?.$metadata?.httpStatusCode ?? "unknown"),
    message: String(e?.message ?? error),
  };
}

async function viaS3(origins: string[]): Promise<void> {
  const {
    STORAGE_BUCKET,
    STORAGE_ENDPOINT,
    STORAGE_REGION = "auto",
    STORAGE_ACCESS_KEY,
    STORAGE_SECRET_KEY,
  } = process.env;
  if (!STORAGE_BUCKET || !STORAGE_ACCESS_KEY || !STORAGE_SECRET_KEY) {
    throw new Error("STORAGE_BUCKET / STORAGE_ACCESS_KEY / STORAGE_SECRET_KEY must be set.");
  }

  const client = new S3Client({
    region: STORAGE_REGION,
    endpoint: STORAGE_ENDPOINT || undefined,
    credentials: {
      accessKeyId: STORAGE_ACCESS_KEY,
      secretAccessKey: STORAGE_SECRET_KEY,
    },
    forcePathStyle: Boolean(STORAGE_ENDPOINT),
  });

  await client.send(
    new PutBucketCorsCommand({
      Bucket: STORAGE_BUCKET,
      CORSConfiguration: {
        CORSRules: [
          {
            AllowedOrigins: origins,
            AllowedMethods: ["GET", "HEAD", "PUT"],
            AllowedHeaders: ["*"],
            ExposeHeaders: ["ETag"],
            MaxAgeSeconds: 3600,
          },
        ],
      },
    }),
  );
  console.log(`[cors] S3 PutBucketCors applied to "${STORAGE_BUCKET}" for origins:`, origins);
}

async function viaB2Native(origins: string[]): Promise<void> {
  const { STORAGE_BUCKET, STORAGE_ACCESS_KEY, STORAGE_SECRET_KEY } = process.env;
  if (!STORAGE_ACCESS_KEY || !STORAGE_SECRET_KEY) {
    throw new Error("B2 key id / application key must be set.");
  }

  const auth = await fetch("https://api.backblazeb2.com/b2api/v3/b2_authorize_account", {
    headers: {
      Authorization: `Basic ${Buffer.from(`${STORAGE_ACCESS_KEY}:${STORAGE_SECRET_KEY}`).toString("base64")}`,
    },
  });
  if (!auth.ok) {
    throw new Error(`b2_authorize_account failed: ${auth.status} ${(await auth.text()).slice(0, 200)}`);
  }
  const session = (await auth.json()) as {
    apiInfo?: {
      clusterApiUrl?: string;
      storageApiUrls?: Array<{ storageApiUrl: string; region: string }>;
    };
    apiUrl?: string;
    authorizationToken: string;
    accountId: string;
  };
  console.log("[cors] authorize ok, response keys:", Object.keys(session).join(","));
  // v3 moved the API base into apiInfo; v2 had a flat apiUrl.
  const apiUrl =
    session.apiInfo?.storageApiUrls?.[0]?.storageApiUrl ??
    session.apiInfo?.clusterApiUrl ??
    session.apiUrl;
  if (!apiUrl) {
    throw new Error(`no storage api url in authorize response: ${JSON.stringify(session.apiInfo).slice(0, 200)}`);
  }

  // Find the bucket id for the bucket name.
  const listRes = await fetch(`${apiUrl}/b2api/v3/b2_list_buckets`, {
    method: "POST",
    headers: { Authorization: session.authorizationToken, "Content-Type": "application/json" },
    body: JSON.stringify({ accountId: session.accountId }),
  });
  const list = (await listRes.json()) as {
    buckets?: Array<{ bucketId: string; bucketName: string }>;
  };
  const bucket = (list.buckets ?? []).find(
    (b) => b.bucketName === STORAGE_BUCKET || !STORAGE_BUCKET,
  );
  if (!bucket) {
    throw new Error(`bucket "${STORAGE_BUCKET}" not found among ${(list.buckets ?? []).length} buckets`);
  }

  const update = await fetch(`${apiUrl}/b2api/v3/b2_update_bucket`, {
    method: "POST",
    headers: { Authorization: session.authorizationToken, "Content-Type": "application/json" },
    body: JSON.stringify({
      bucketId: bucket.bucketId,
      corsRules: [
        {
          corsRuleName: "malekanoBrowserUpload",
          allowedOrigins: origins,
          allowedOperations: [
            "b2_upload_file",
            "b2_download_file_by_name",
            "b2_download_file_by_id",
            "s3_put",
            "s3_get",
            "s3_head",
          ],
          allowedHeaders: ["*"],
          exposeHeaders: ["ETag"],
          maxAgeSeconds: 3600,
        },
      ],
    }),
  });
  if (!update.ok) {
    throw new Error(`b2_update_bucket failed: ${update.status} ${(await update.text()).slice(0, 200)}`);
  }
  console.log(`[cors] B2 native corsRules applied to "${bucket.bucketName}" for origins:`, origins);
}

async function main() {
  const origins = buildOrigins();
  try {
    await viaS3(origins);
    return;
  } catch (s3Error) {
    const info = s3ErrorInfo(s3Error);
    console.log(`[cors] S3 PutBucketCors rejected (${info.code}: ${info.message}) — trying B2 native API…`);
  }
  await viaB2Native(origins);
}

main().catch((error) => {
  console.error("apply-storage-cors FAILED:", error instanceof Error ? error.message : error);
  process.exit(1);
});
