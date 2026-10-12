/**
 * One-shot maintenance script (run during a temporary buildCommand
 * patch): installs the fixed CORS policy on the object-storage bucket
 * so browsers can stream presigned model uploads straight to it.
 *
 * The policy is constant — GET/HEAD/PUT from the deployed origin(s) and
 * localhost — never caller-controlled. Safe to re-run (idempotent).
 *
 * Usage: npx tsx scripts/apply-storage-cors.ts   (needs STORAGE_* env)
 */
import {
  PutBucketCorsCommand,
  S3Client,
} from "@aws-sdk/client-s3";

async function main() {
  const {
    STORAGE_BUCKET,
    STORAGE_ENDPOINT,
    STORAGE_REGION = "auto",
    STORAGE_ACCESS_KEY,
    STORAGE_SECRET_KEY,
    NEXT_PUBLIC_APP_URL,
  } = process.env;

  if (!STORAGE_BUCKET || !STORAGE_ACCESS_KEY || !STORAGE_SECRET_KEY) {
    throw new Error(
      "STORAGE_BUCKET / STORAGE_ACCESS_KEY / STORAGE_SECRET_KEY must be set.",
    );
  }

  const origins = [
    ...new Set(
      [
        NEXT_PUBLIC_APP_URL ?? "https://malekano.vercel.app",
        "https://malekano.vercel.app",
        "http://localhost:3000",
      ]
        .map((origin) => origin.replace(/\/$/, ""))
        .filter(Boolean),
    ),
  ];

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

  console.log(`CORS policy applied to "${STORAGE_BUCKET}" for origins:`, origins);
}

main().catch((error) => {
  console.error("apply-storage-cors failed:", error);
  process.exit(1);
});
