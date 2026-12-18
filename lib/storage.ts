import "server-only";

/*
 * Private file storage for shipment documents.
 *
 * Production (Vercel): a PRIVATE Vercel Blob store. Files are never public; every download
 * goes through /api/admin/documents/[id], which checks the signed-in user first.
 * The store is found from BLOB_READ_WRITE_TOKEN, or BLOB_STORE_ID with Vercel's OIDC token
 * (both are set by Vercel when a Blob store is connected to the project).
 *
 * Local development and tests: files go to .data/files on disk (never under public/).
 */

export function blobConfigured() {
  return Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID);
}

function localAllowed() {
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_LOCAL_FILES === "1";
}

export function storageReady(): boolean {
  return blobConfigured() || localAllowed();
}

function localPath(key: string) {
  if (!/^[a-zA-Z0-9/_.-]+$/.test(key) || key.includes("..")) throw new Error("Bad storage key");
  return `${process.env.LOCAL_FILES_DIR || ".data/files"}/${key}`;
}

export async function putFile(key: string, bytes: Uint8Array, contentType: string): Promise<void> {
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
  if (blobConfigured()) {
    const { del } = await import("@vercel/blob");
    await del(key);
    return;
  }
  if (!localAllowed()) return;
  const { rm } = await import("node:fs/promises");
  await rm(localPath(key), { force: true });
}
