/*
 * Checks every uploaded document before it is stored (spec: validate type and extension,
 * configurable size limit). The file's own bytes decide its type, not the name the browser sends.
 */

export const ACCEPT = ".pdf,.jpg,.jpeg,.png,.tif,.tiff,.docx,.xlsx";

/** Upload limit in MB (DOC_MAX_MB). Vercel accepts at most 4.5 MB per request, so 4 MB is the ceiling there. */
export function maxUploadBytes(): number {
  const mb = Number(process.env.DOC_MAX_MB || 4);
  const cap = process.env.VERCEL ? 4 : 50;
  return Math.round(Math.min(Math.max(mb, 0.1), cap) * 1024 * 1024);
}

type Kind = { ext: string[]; type: string };
const KINDS: Record<string, Kind> = {
  pdf: { ext: ["pdf"], type: "application/pdf" },
  jpg: { ext: ["jpg", "jpeg"], type: "image/jpeg" },
  png: { ext: ["png"], type: "image/png" },
  tif: { ext: ["tif", "tiff"], type: "image/tiff" },
  docx: { ext: ["docx"], type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document" },
  xlsx: { ext: ["xlsx"], type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" },
};

const startsWith = (b: Uint8Array, sig: number[]) => sig.every((x, i) => b[i] === x);

function latin1(b: Uint8Array) {
  return Buffer.from(b.buffer, b.byteOffset, b.byteLength).toString("latin1");
}

/** Keeps a readable, safe name: letters, digits, space, dot, dash, underscore, parentheses. */
export function safeFilename(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "file";
  const cleaned = base
    .normalize("NFKD")
    .replace(/[^\w .()-]+/g, "_")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+/, "")
    .trim()
    .slice(-120);
  return cleaned || "file";
}

export type FileCheck = { ok: true; kind: string; contentType: string; ext: string } | { ok: false; error: string };

export function checkFile(name: string, bytes: Uint8Array): FileCheck {
  const ext = (name.split(".").pop() ?? "").toLowerCase();
  if (bytes.length === 0) return { ok: false, error: "The file is empty." };
  if (bytes.length > maxUploadBytes()) return { ok: false, error: `The file is larger than ${Math.round(maxUploadBytes() / 1024 / 1024)} MB.` };

  let kind: string | null = null;
  if (startsWith(bytes, [0x25, 0x50, 0x44, 0x46, 0x2d])) kind = "pdf"; // %PDF-
  else if (startsWith(bytes, [0xff, 0xd8, 0xff])) kind = "jpg";
  else if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) kind = "png";
  else if (startsWith(bytes, [0x49, 0x49, 0x2a, 0x00]) || startsWith(bytes, [0x4d, 0x4d, 0x00, 0x2a])) kind = "tif";
  else if (startsWith(bytes, [0x50, 0x4b, 0x03, 0x04])) {
    const text = latin1(bytes);
    if (text.includes("word/")) kind = "docx";
    else if (text.includes("xl/")) kind = "xlsx";
  }
  if (!kind) return { ok: false, error: "This file type is not allowed. Use PDF, JPG, PNG, TIFF, Word (.docx) or Excel (.xlsx)." };
  if (!KINDS[kind].ext.includes(ext)) return { ok: false, error: `The file's name (.${ext || "none"}) does not match what it contains (${kind.toUpperCase()}). Rename it or export it again.` };

  // Active content a shipment document never needs.
  if (kind === "docx" || kind === "xlsx") {
    if (/vbaProject\.bin|activeX|oleObject/i.test(latin1(bytes))) return { ok: false, error: "Office files with macros or embedded objects are not allowed. Save it as PDF and upload again." };
  }
  if (kind === "pdf") {
    if (/\/(JavaScript|JS|Launch|EmbeddedFile|RichMedia)\b/.test(latin1(bytes))) return { ok: false, error: "This PDF contains scripts or embedded files, which are not allowed. Print it to a new PDF and upload again." };
  }
  return { ok: true, kind, contentType: KINDS[kind].type, ext: KINDS[kind].ext[0] };
}
