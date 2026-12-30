import { randomUUID } from "node:crypto";
import { desc, eq } from "drizzle-orm";
import { writeAudit, type Actor } from "@/lib/audit";
import { DOCUMENT_TYPES, documents, shipments, user, type DB } from "@/lib/db";
import { checkFile, safeFilename } from "@/lib/files";
import { can } from "@/lib/permissions";
import { scanFile } from "@/lib/scan";
import { notifyCustomers } from "@/lib/notifications";
import { deleteFile, putFile } from "@/lib/storage";

/*
 * Shipment documents (spec 8.5). Every rule is checked here on the server.
 * - Internal by default. Only "shipper" documents will ever be shown in the shipper portal.
 * - Rate confirmations stay internal: they carry the carrier rate.
 * - Accounting may add and manage invoices only; Dispatch and Super Admin manage all types.
 */

export class DocumentError extends Error {}

export type DocumentType = (typeof DOCUMENT_TYPES)[number];
export const INTERNAL_ONLY_TYPES: DocumentType[] = ["Rate confirmation"];

export function canManageDocType(role: string, type: string): boolean {
  if (can(role, "documents.write")) return true;
  return type === "Invoice" && can(role, "documents.invoices");
}

/** Document types this role may upload (empty = may not upload). */
export function uploadableTypes(role: string): DocumentType[] {
  return DOCUMENT_TYPES.filter((t) => canManageDocType(role, t));
}

export async function listDocuments(db: DB, actor: Actor, shipmentId: string) {
  if (!can(actor.role, "documents.read")) throw new DocumentError("You do not have access to documents.");
  return db
    .select({
      id: documents.id,
      type: documents.type,
      originalFilename: documents.originalFilename,
      contentType: documents.contentType,
      sizeBytes: documents.sizeBytes,
      visibility: documents.visibility,
      scanStatus: documents.scanStatus,
      reference: documents.reference,
      createdAt: documents.createdAt,
      uploadedByName: user.name,
    })
    .from(documents)
    .leftJoin(user, eq(user.id, documents.uploadedBy))
    .where(eq(documents.shipmentId, shipmentId))
    .orderBy(desc(documents.createdAt));
}

export async function uploadDocument(
  db: DB,
  actor: Actor,
  input: { shipmentId: string; type: string; visibility?: string; reference?: string; filename: string; bytes: Uint8Array },
  ipAddress?: string | null,
) {
  const type = input.type as DocumentType;
  if (!DOCUMENT_TYPES.includes(type)) throw new DocumentError("Choose a document type.");
  if (!canManageDocType(actor.role, type)) throw new DocumentError(can(actor.role, "documents.invoices") ? "Your role can upload invoices only." : "Your role cannot upload documents.");
  const visibility = input.visibility === "shipper" && !INTERNAL_ONLY_TYPES.includes(type) ? "shipper" : "internal";

  const [ship] = await db.select({ id: shipments.id, loadNumber: shipments.loadNumber }).from(shipments).where(eq(shipments.id, input.shipmentId)).limit(1);
  if (!ship) throw new DocumentError("Shipment not found.");

  const filename = safeFilename(input.filename);
  const check = checkFile(filename, input.bytes);
  if (!check.ok) throw new DocumentError(check.error);

  const scan = await scanFile(filename, input.bytes, check.contentType);
  if (scan.status === "infected") {
    await writeAudit(db, { actor, action: "document.rejected", entityType: "shipment", entityId: ship.id, after: { filename, reason: `malware: ${scan.detail}` }, ipAddress });
    throw new DocumentError("This file failed the virus scan and was not saved.");
  }
  if (scan.status === "error") {
    console.error("Document scan failed:", scan.detail);
    throw new DocumentError("The virus scan could not run just now, so the file was not saved. Please try again in a minute.");
  }

  const storageKey = documentKey(ship.loadNumber, type, filename, check.ext);
  await putFile(storageKey, input.bytes, check.contentType);
  const reference = input.reference?.trim().slice(0, 100) || null;
  let row;
  try {
    [row] = await db
      .insert(documents)
      .values({
        shipmentId: ship.id,
        type,
        originalFilename: filename,
        storageKey,
        contentType: check.contentType,
        sizeBytes: input.bytes.length,
        visibility,
        scanStatus: scan.status,
        reference,
        uploadedBy: actor.id,
      })
      .returning();
  } catch (e) {
    await deleteFile(storageKey).catch(() => {});
    throw e;
  }
  await writeAudit(db, {
    actor,
    action: "document.upload",
    entityType: "document",
    entityId: row.id,
    after: { shipment: ship.loadNumber, type, filename, visibility, scan: scan.status, sizeBytes: input.bytes.length, reference },
    ipAddress,
  });
  if (type === "POD" && visibility === "shipper") await notifyCustomers(db, ship.id, "pod_available");
  return row;
}

/**
 * Tidy, readable place in the bucket for each file:
 *   shipments/GM-1001/bol/2026-12-23_bol-gm-1001_a1b2c3.pdf
 * Folder per load number, then per document type; date, cleaned original name and a short
 * random part (so two files with the same name never overwrite each other).
 */
export function documentKey(loadNumber: string, type: string, filename: string, ext: string, now = new Date()) {
  const slug = (v: string) =>
    v
      .normalize("NFKD")
      .replace(/[^\x00-\x7f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");
  const load = loadNumber.replace(/[^A-Za-z0-9-]/g, "") || "unknown";
  const base = slug(filename.replace(/\.[^.]+$/, "")).slice(0, 60) || "file";
  const date = now.toISOString().slice(0, 10);
  const rand = randomUUID().replace(/-/g, "").slice(0, 6);
  return `shipments/${load}/${slug(type) || "other"}/${date}_${base}_${rand}.${ext}`;
}

async function loadDoc(db: DB, id: string) {
  const [d] = await db.select().from(documents).where(eq(documents.id, id)).limit(1);
  if (!d) throw new DocumentError("Document not found.");
  return d;
}

export async function setDocumentVisibility(db: DB, actor: Actor, id: string, visibility: string, ipAddress?: string | null) {
  const d = await loadDoc(db, id);
  if (!canManageDocType(actor.role, d.type)) throw new DocumentError("Your role cannot change this document.");
  if (visibility !== "internal" && visibility !== "shipper") throw new DocumentError("Unknown visibility.");
  if (visibility === "shipper" && INTERNAL_ONLY_TYPES.includes(d.type as DocumentType)) throw new DocumentError(`${d.type} documents always stay internal.`);
  if (d.visibility === visibility) return d;
  const [row] = await db.update(documents).set({ visibility }).where(eq(documents.id, id)).returning();
  await writeAudit(db, { actor, action: "document.visibility", entityType: "document", entityId: id, before: { visibility: d.visibility }, after: { visibility, filename: d.originalFilename }, ipAddress });
  if (d.type === "POD" && visibility === "shipper") await notifyCustomers(db, d.shipmentId, "pod_available");
  return row;
}

export async function deleteDocument(db: DB, actor: Actor, id: string, ipAddress?: string | null) {
  const d = await loadDoc(db, id);
  if (!canManageDocType(actor.role, d.type)) throw new DocumentError("Your role cannot delete this document.");
  await db.delete(documents).where(eq(documents.id, id));
  await deleteFile(d.storageKey).catch((e) => console.error("Could not delete stored file", d.storageKey, e));
  await writeAudit(db, {
    actor,
    action: "document.delete",
    entityType: "document",
    entityId: id,
    before: { shipmentId: d.shipmentId, type: d.type, filename: d.originalFilename, visibility: d.visibility },
    ipAddress,
  });
  return d.shipmentId;
}

/** For the staff download route. Shipper access (next milestone) will add a company check here. */
export async function getDocumentForStaff(db: DB, actor: Actor, id: string) {
  if (!can(actor.role, "documents.read")) throw new DocumentError("You do not have access to documents.");
  const d = await loadDoc(db, id);
  if (d.scanStatus === "infected") throw new DocumentError("This file is blocked.");
  return d;
}
