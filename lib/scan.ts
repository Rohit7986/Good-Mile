import "server-only";

/*
 * Virus/malware scan before a document is stored (spec: file security).
 * Provider: Cloudmersive Virus Scan API, turned on by CLOUDMERSIVE_API_KEY.
 * Without a key, files still pass the strict checks in lib/files.ts and are marked "not_scanned",
 * which the admin panel shows. Set the key before launch.
 */

export type ScanResult = { status: "clean" } | { status: "infected"; detail: string } | { status: "not_scanned" } | { status: "error"; detail: string };

export function scannerConfigured() {
  return Boolean(process.env.CLOUDMERSIVE_API_KEY);
}

export async function scanFile(name: string, bytes: Uint8Array, contentType: string): Promise<ScanResult> {
  const key = process.env.CLOUDMERSIVE_API_KEY;
  if (!key) return { status: "not_scanned" };
  try {
    const fd = new FormData();
    fd.append("inputFile", new Blob([Buffer.from(bytes)], { type: contentType }), name);
    const res = await fetch("https://api.cloudmersive.com/virus/scan/file", {
      method: "POST",
      headers: { Apikey: key },
      body: fd,
      signal: AbortSignal.timeout(20000),
    });
    if (!res.ok) return { status: "error", detail: `Scanner returned ${res.status}` };
    const data = (await res.json()) as { CleanResult?: boolean; FoundViruses?: { VirusName?: string }[] | null };
    if (data.CleanResult === true) return { status: "clean" };
    if (data.CleanResult === false) return { status: "infected", detail: (data.FoundViruses ?? []).map((v) => v.VirusName).filter(Boolean).join(", ") || "threat found" };
    return { status: "error", detail: "Unexpected scanner response" };
  } catch (e) {
    return { status: "error", detail: (e as Error).message };
  }
}
