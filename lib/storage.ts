import "server-only";

/*
 * Private file storage for shipment documents.
 *
 * Production: a PRIVATE DigitalOcean Spaces bucket (S3 compatible), turned on by
 * SPACES_KEY and SPACES_SECRET. Bucket "goodmile" in Toronto (tor1) unless SPACES_BUCKET /
 * SPACES_ENDPOINT say otherwise. Objects are uploaded private; the bucket never serves them directly.
 *
 * Fallback: a PRIVATE Vercel Blob store. Files are never public; every download
 * goes through /api/admin/documents/[id], which checks the signed-in user first.
 * The store is found from BLOB_READ_WRITE_TOKEN, or BLOB_STORE_ID with Vercel's OIDC token
 * (both are set by Vercel when a Blob store is connected to the project).
 *
 * Local development and tests: files go to .data/files on disk (never under public/).
 */

export function spacesConfigured() {
  return Boolean(process.env.SPACES_KEY && process.env.SPACES_SECRET);
}

/** Accepts the region endpoint (https://tor1.digitaloceanspaces.com) or the bucket URL (https://goodmile.tor1.digitaloceanspaces.com). */
function spacesTarget() {
  let endpoint = (process.env.SPACES_ENDPOINT || "https://tor1.digitaloceanspaces.com").replace(/\/+$/, "");
  let bucket = process.env.SPACES_BUCKET || "goodmile";
  const m = endpoint.match(/^https:\/\/([a-z0-9.-]+)\.([a-z0-9]+)\.digitaloceanspaces\.com$/);
  if (m) {
    if (!process.env.SPACES_BUCKET) bucket = m[1];
    endpoint = `https://${m[2]}.digitaloceanspaces.com`;
  }
  const region = endpoint.match(/^https:\/\/([a-z0-9]+)\.digitaloceanspaces\.com$/)?.[1] ?? "us-east-1";
  return { endpoint, bucket, region };
}

let s3Client: import("@aws-sdk/client-s3").S3Client | undefined;
async function spaces() {
  const { S3Client } = await import("@aws-sdk/client-s3");
  const t = spacesTarget();
  if (!s3Client) {
    s3Client = new S3Client({
      endpoint: t.endpoint,
      region: t.region,
      forcePathStyle: false,
      // Newer AWS SDKs add CRC checksums that S3-compatible services may reject; send them only when required.
      requestChecksumCalculation: "WHEN_REQUIRED",
      responseChecksumValidation: "WHEN_REQUIRED",
      credentials: { accessKeyId: process.env.SPACES_KEY!, secretAccessKey: process.env.SPACES_SECRET! },
    });
  }
  return { client: s3Client, bucket: t.bucket };
}

export function blobConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

function localAllowed() {
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_LOCAL_FILES === "1";
}

export function storageReady(): boolean {
  return spacesConfigured() || blobConfigured() || localAllowed();
}

function localPath(key: string) {
  if (!/^[a-zA-Z0-9/_.-]+$/.test(key) || key.includes("..")) throw new Error("Bad storage key");
  return `${process.env.LOCAL_FILES_DIR || ".data/files"}/${key}`;
}

export async function putFile(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
  if (spacesConfigured()) {
    const { PutObjectCommand } = await import("@aws-sdk/client-s3");
    const { client, bucket } = await spaces();
    await client.send(new PutObjectCommand({ Bucket: bucket, Key: key, Body: bytes, ContentType: contentType, ACL: "private", CacheControl: "private, no-store" }));
    return;
  }
  if (blobConfigured()) {
    const { put } = await import("@vercel/blob");
    await put(key, Buffer.from(bytes), { access: "private", contentType, addRandomSuffix: false, allowOverwrite: false });
    return;
  }
  if (!localAllowed()) throw new Error("File storage is not set up (connect a private Vercel Blob store).");
  const { mkdir, writeFile } = await import("node:fs/promises");
  const { dirname } = await import("node:path");
  const p = localPath(key);
  await mkdir(dirname(p), { recursive: true });
  await writeFile(p, bytes, { flag: "wx" });
}

export async function getFile(key: string): Promise<ReadableStream<Uint8Array> | null> {
  if (spacesConfigured()) {
    const { GetObjectCommand, NoSuchKey } = await import("@aws-sdk/client-s3");
    const { client, bucket } = await spaces();
    try {
      const r = await client.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
      return (r.Body?.transformToWebStream() as ReadableStream<Uint8Array> | undefined) ?? null;
    } catch (e) {
      if (e instanceof NoSuchKey || (e as { name?: string }).name === "NoSuchKey") return null;
      throw e;
    }
  }
  if (blobConfigured()) {
    const { get } = await import("@vercel/blob");
    const r = await get(key, { access: "private" });
    return r?.stream ?? null;
  }
  if (!localAllowed()) return null;
  const { readFile } = await import("node:fs/promises");
  try {
    const buf = await readFile(localPath(key));
    return new Response(buf).body;
  } catch {
    return null;
  }
}

export async function deleteFile(key: string): Promise<void> {
  if (spacesConfigured()) {
    const { DeleteObjectCommand } = await import("@aws-sdk/client-s3");
    const { client, bucket } = await spaces();
    await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }));
    return;
  }
  if (blobConfigured()) {
    const { del } = await import("@vercel/blob");
    await del(key);
    return;
  }
  if (!localAllowed()) return;
  const { rm } = await import("node:fs/promises");
  await rm(localPath(key), { force: true });
}
