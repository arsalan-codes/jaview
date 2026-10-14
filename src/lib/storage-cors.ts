/**
 * Installs the fixed CORS policy on the object-storage bucket so
 * browsers can stream presigned model uploads straight to it (and read
 * models back). The policy is constant — GET/HEAD/PUT from the deployed
 * origin(s) and localhost — never caller-controlled. Idempotent.
 *
 * The S3-compatible PutBucketCors needs a key with bucket-write
 * entitlements; when the application key is not entitled ("AccessDenied:
 * not entitled"), it falls back to the B2 native API
 * (b2_authorize_account + b2_update_bucket) with the same credentials.
 */
import { PutBucketCorsCommand, S3Client } from "@aws-sdk/client-s3";

export function storageCorsOrigins(): string[] {
  return [
    ...new Set(
      [
        process.env.NEXT_PUBLIC_APP_URL ?? "https://jaview.vercel.app",
        "https://jaview.vercel.app",
        "http://localhost:3000",
      ]
        .map((origin) => origin.replace(/\/$/, ""))
        .filter(Boolean),
    ),
  ];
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
  console.log(`[storage-cors] S3 PutBucketCors applied for origins:`, origins);
}

interface B2Session {
  storageApi?: {
    apiUrl?: string;
    bucketId?: string;
    bucketName?: string;
    capabilities?: string[];
  };
  apiInfo?: {
    clusterApiUrl?: string;
    storageApi?: {
      apiUrl?: string;
      bucketId?: string;
      bucketName?: string;
      capabilities?: string[];
    };
    storageApiUrls?: Array<{ storageApiUrl: string; region: string }>;
  };
  apiUrl?: string;
  accountId: string;
  authorizationToken: string;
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
  const session = (await auth.json()) as B2Session;
  // v3 nests the storage session under apiInfo.storageApi (older drafts had a
  // top-level storageApi or a flat apiUrl — keep all three for safety).
  const s3 = session.apiInfo?.storageApi ?? session.storageApi;
  const apiUrl =
    s3?.apiUrl ??
    session.apiInfo?.storageApiUrls?.[0]?.storageApiUrl ??
    session.apiInfo?.clusterApiUrl ??
    session.apiUrl;
  if (!apiUrl) {
    throw new Error(`no storage api url in authorize response: ${JSON.stringify(session).slice(0, 300)}`);
  }
  const capabilities = s3?.capabilities ?? [];
  console.log(`[storage-cors] b2 authorize ok (capabilities: ${capabilities.join(",") || "n/a"})`);

  // A bucket-scoped key names its bucket right in the authorize response;
  // otherwise resolve the name via b2_list_buckets.
  let bucketId = s3?.bucketId;
  let bucketName = s3?.bucketName ?? STORAGE_BUCKET;
  if (!bucketId) {
    const listRes = await fetch(`${apiUrl}/b2api/v3/b2_list_buckets`, {
      method: "POST",
      headers: { Authorization: session.authorizationToken, "Content-Type": "application/json" },
      body: JSON.stringify({ accountId: session.accountId }),
    });
    if (!listRes.ok) {
      throw new Error(`b2_list_buckets failed: ${listRes.status} ${(await listRes.text()).slice(0, 200)}`);
    }
    const list = (await listRes.json()) as { buckets?: Array<{ bucketId: string; bucketName: string }> };
    const bucket = (list.buckets ?? []).find((b) => b.bucketName === STORAGE_BUCKET);
    if (!bucket) {
      throw new Error(`bucket "${STORAGE_BUCKET}" not found among ${(list.buckets ?? []).length} buckets`);
    }
    bucketId = bucket.bucketId;
    bucketName = bucket.bucketName;
  }

  const update = await fetch(`${apiUrl}/b2api/v3/b2_update_bucket`, {
    method: "POST",
    headers: { Authorization: session.authorizationToken, "Content-Type": "application/json" },
    body: JSON.stringify({
      accountId: session.accountId,
      bucketId,
      corsRules: [
        {
          corsRuleName: "javiewBrowserUpload",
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
  console.log(`[storage-cors] B2 native corsRules applied to "${bucketName}" for origins:`, origins);
}

/**
 * Apply the fixed policy: try S3 first, fall back to the B2 native API.
 * Returns the transport that succeeded.
 */
export async function applyStorageCorsPolicy(
  origins: string[] = storageCorsOrigins(),
): Promise<{ via: "s3" | "b2-native" }> {
  try {
    await viaS3(origins);
    return { via: "s3" };
  } catch (s3Error) {
    const e = s3Error as { Code?: string; code?: string; message?: string };
    console.log(
      `[storage-cors] S3 PutBucketCors rejected (${String(e?.Code ?? e?.code ?? e?.message)}); trying B2 native API.`,
    );
  }
  await viaB2Native(origins);
  return { via: "b2-native" };
}
