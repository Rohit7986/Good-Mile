import { beforeAll, describe, expect, it } from "vitest";
import { existsSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { and, eq } from "drizzle-orm";
import { accessTokens, auditEvents, documents, getDb, session, user, type DB } from "@/lib/db";
import { migrate } from "@/lib/db/migrate";
import { getAuth } from "@/lib/auth";
import type { Actor } from "@/lib/audit";
import { checkFile, safeFilename } from "@/lib/files";
import { createShipment } from "@/lib/shipments";
import { createStaffUser } from "@/lib/users";
import { deleteDocument, DocumentError, getDocumentForStaff, listDocuments, setDocumentVisibility, uploadDocument, uploadableTypes } from "@/lib/documents";
import { inviteStaff, listStaff, peekAccessLink, requestPasswordReset, sendAccessLink, setPasswordWithLink, StaffError, updateStaff } from "@/lib/staff-users";

const filesDir = mkdtempSync(join(tmpdir(), "gm-files-"));
process.env.LOCAL_FILES_DIR = filesDir;

const enc = (s: string) => new TextEncoder().encode(s);
const PDF = enc("%PDF-1.4\n1 0 obj << /Type /Catalog >> endobj\ntrailer\n%%EOF");
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const DOCX = enc("PK\u0003\u0004....[Content_Types].xml....word/document.xml....");
const DOCM = enc("PK\u0003\u0004....word/document.xml....word/vbaProject.bin....");
const EXE = enc("MZ\u0090\u0000 this program cannot be run in DOS mode");

let db: DB;
let admin: Actor, dispatch: Actor, accounting: Actor, readOnly: Actor;
let shipmentId: string;

beforeAll(async () => {
  db = await getDb();
  await migrate(db);
  const mk = async (email: string, role: "super_admin" | "dispatch" | "accounting" | "read_only", by: Actor | null) => {
    const u = await createStaffUser(db, by, { email, name: role, role, password: "correct-horse-battery" });
    return { id: u.id, email, role } as Actor;
  };
  admin = await mk("boss@docs.test", "super_admin", null);
  dispatch = await mk("disp@docs.test", "dispatch", admin);
  accounting = await mk("acct@docs.test", "accounting", admin);
  readOnly = await mk("ro@docs.test", "read_only", admin);
  const s = await createShipment(db, dispatch, { originCity: "Fresno", originState: "CA", destCity: "Portland", destState: "OR", destZip: "97218", equipment: "Dry Van" });
  shipmentId = s.id;
});

describe("storage names", () => {
  it("are tidy and readable", async () => {
    const { documentKey } = await import("@/lib/documents");
    expect(documentKey("GM-1001", "Rate confirmation", "RC #55 (final).PDF", "pdf", new Date("2026-12-23T10:00:00Z"))).toMatch(
      /^shipments\/GM-1001\/rate-confirmation\/2026-12-23_rc-55-final_[0-9a-f]{6}\.pdf$/,
    );
  });
});

describe("file checks", () => {
  it("accepts real PDFs, images and Word files whose name matches", () => {
    expect(checkFile("bol.pdf", PDF)).toMatchObject({ ok: true, kind: "pdf", contentType: "application/pdf" });
    expect(checkFile("pod.PNG", PNG)).toMatchObject({ ok: true, kind: "png" });
    expect(checkFile("notes.docx", DOCX)).toMatchObject({ ok: true, kind: "docx" });
  });
  it("rejects programs, renamed files, macros and PDFs with scripts", () => {
    expect(checkFile("bol.pdf", EXE).ok).toBe(false);
    expect(checkFile("invoice.png", PDF).ok).toBe(false);
    expect(checkFile("macro.docx", DOCM).ok).toBe(false);
    expect(checkFile("x.pdf", enc("%PDF-1.7 << /OpenAction << /S /JavaScript /JS (app.alert(1)) >> >>")).ok).toBe(false);
    expect(checkFile("empty.pdf", new Uint8Array()).ok).toBe(false);
  });
  it("cleans file names", () => {
    expect(safeFilename("../../etc/passwd")).toBe("passwd");
    expect(safeFilename('BOL #123 "final".pdf')).toBe("BOL _123 _final_.pdf");
  });
});

describe("documents", () => {
  it("are internal by default and stored privately", async () => {
    const d = await uploadDocument(db, dispatch, { shipmentId, type: "BOL", filename: "BOL 1001.pdf", bytes: PDF });
    expect(d.visibility).toBe("internal");
    expect(d.scanStatus).toBe("not_scanned");
    expect(d.storageKey).toMatch(/^shipments\/GM-\d+\/bol\/\d{4}-\d{2}-\d{2}_bol-1001_[0-9a-f]{6}\.pdf$/);
    expect(existsSync(join(filesDir, d.storageKey))).toBe(true);
    const [audit] = await db.select().from(auditEvents).where(and(eq(auditEvents.action, "document.upload"), eq(auditEvents.entityId, d.id)));
    expect(audit).toBeTruthy();
  });
  it("can be shared with the shipper, except rate confirmations", async () => {
    const pod = await uploadDocument(db, dispatch, { shipmentId, type: "POD", visibility: "shipper", filename: "pod.png", bytes: PNG });
    expect(pod.visibility).toBe("shipper");
    const rc = await uploadDocument(db, dispatch, { shipmentId, type: "Rate confirmation", visibility: "shipper", filename: "rc.pdf", bytes: PDF });
    expect(rc.visibility).toBe("internal");
    await expect(setDocumentVisibility(db, dispatch, rc.id, "shipper")).rejects.toThrow(/always stay internal/);
    const back = await setDocumentVisibility(db, dispatch, pod.id, "internal");
    expect(back.visibility).toBe("internal");
  });
  it("follow the roles: accounting handles invoices only, read only uploads nothing", async () => {
    expect(uploadableTypes("accounting")).toEqual(["Invoice"]);
    expect(uploadableTypes("read_only")).toEqual([]);
    await expect(uploadDocument(db, accounting, { shipmentId, type: "BOL", filename: "b.pdf", bytes: PDF })).rejects.toBeInstanceOf(DocumentError);
    const inv = await uploadDocument(db, accounting, { shipmentId, type: "Invoice", reference: "INV-77", filename: "inv.pdf", bytes: PDF });
    expect(inv.reference).toBe("INV-77");
    await expect(uploadDocument(db, readOnly, { shipmentId, type: "Invoice", filename: "i.pdf", bytes: PDF })).rejects.toThrow(/cannot upload/);
    const list = await listDocuments(db, readOnly, shipmentId);
    expect(list.length).toBeGreaterThanOrEqual(4);
    const bol = list.find((d) => d.type === "BOL")!;
    await expect(deleteDocument(db, accounting, bol.id)).rejects.toThrow(/cannot delete/);
    await expect(getDocumentForStaff(db, readOnly, bol.id)).resolves.toMatchObject({ id: bol.id });
  });
  it("rejects bad files before anything is stored", async () => {
    const before = (await db.select().from(documents)).length;
    await expect(uploadDocument(db, dispatch, { shipmentId, type: "Other", filename: "virus.pdf", bytes: EXE })).rejects.toThrow(/not allowed/);
    await expect(uploadDocument(db, dispatch, { shipmentId: "nope", type: "BOL", filename: "a.pdf", bytes: PDF })).rejects.toThrow(/not found/);
    expect((await db.select().from(documents)).length).toBe(before);
  });
  it("delete removes the file and keeps an audit record", async () => {
    const d = await uploadDocument(db, dispatch, { shipmentId, type: "Other", filename: "temp.pdf", bytes: PDF });
    await deleteDocument(db, dispatch, d.id);
    expect(existsSync(join(filesDir, d.storageKey))).toBe(false);
    expect(await db.select().from(documents).where(eq(documents.id, d.id))).toHaveLength(0);
    const [a] = await db.select().from(auditEvents).where(and(eq(auditEvents.action, "document.delete"), eq(auditEvents.entityId, d.id)));
    expect((a.before as { filename: string }).filename).toBe("temp.pdf");
  });
});

describe("staff users", () => {
  let inviteLink = "";
  let newId = "";
  const tokenOf = (link: string) => new URL(link).searchParams.get("token")!;

  it("only a Super Admin can manage staff", async () => {
    await expect(listStaff(db, dispatch)).rejects.toBeInstanceOf(StaffError);
    await expect(inviteStaff(db, dispatch, { name: "X", email: "x@docs.test", role: "dispatch" })).rejects.toBeInstanceOf(StaffError);
  });

  it("invites a user who then chooses their own password", async () => {
    const r = await inviteStaff(db, admin, { name: "New Dispatcher", email: "New@Docs.test", role: "dispatch" });
    newId = r.id;
    expect(r.emailed).toBe(false); // no email key in tests, so the admin gets the link
    inviteLink = r.link!;
    expect(inviteLink).toMatch(/\/admin\/set-password\?token=/);
    const row = (await listStaff(db, admin)).find((u) => u.id === newId)!;
    expect(row).toMatchObject({ email: "new@docs.test", role: "dispatch", status: "active", hasPassword: false });
    expect((await listStaff(db, admin)).find((u) => u.id === admin.id)?.hasPassword).toBe(true);
    const [t] = await db.select().from(accessTokens).where(eq(accessTokens.userId, newId));
    expect(t.tokenHash).not.toContain(tokenOf(inviteLink)); // only a hash is stored
    expect(await peekAccessLink(db, tokenOf(inviteLink))).toMatchObject({ purpose: "invite", email: "new@docs.test" });
    await expect(inviteStaff(db, admin, { name: "Dup", email: "new@docs.test", role: "dispatch" })).rejects.toThrow(/already exists/);
  });

  it("the link sets the password once", async () => {
    await expect(setPasswordWithLink(db, tokenOf(inviteLink), "short")).rejects.toBeInstanceOf(StaffError);
    await setPasswordWithLink(db, tokenOf(inviteLink), "a-brand-new-password");
    await expect(setPasswordWithLink(db, tokenOf(inviteLink), "another-new-password")).rejects.toThrow(/expired or was already used/);
    const auth = await getAuth();
    const ok = await auth.api.signInEmail({ body: { email: "new@docs.test", password: "a-brand-new-password" } });
    expect(ok.user.id).toBe(newId);
  });

  it("reset links replace older links and expire", async () => {
    const a = await sendAccessLink(db, admin, newId);
    expect(a.purpose).toBe("reset");
    const b = await sendAccessLink(db, admin, newId);
    expect(await peekAccessLink(db, tokenOf(a.link!))).toBeNull(); // older link stopped working
    await db.update(accessTokens).set({ expiresAt: new Date(Date.now() - 1000) }).where(eq(accessTokens.userId, newId));
    expect(await peekAccessLink(db, tokenOf(b.link!))).toBeNull();
    await requestPasswordReset(db, "nobody@docs.test"); // unknown email: no error, nothing revealed
  });

  it("disabling signs the person out and blocks links; guards protect admins", async () => {
    await db.insert(session).values({ id: "s-test", token: "tok-test", userId: newId, expiresAt: new Date(Date.now() + 3600e3) });
    await updateStaff(db, admin, newId, { role: "dispatch", status: "disabled" });
    expect(await db.select().from(session).where(eq(session.userId, newId))).toHaveLength(0);
    await expect(sendAccessLink(db, admin, newId)).rejects.toThrow(/Enable the account/);
    await updateStaff(db, admin, newId, { role: "read_only", status: "active" });
    const [u] = await db.select().from(user).where(eq(user.id, newId));
    expect(u.role).toBe("read_only");
    await expect(updateStaff(db, admin, admin.id, { role: "dispatch", status: "active" })).rejects.toThrow(/your own role/);
    const audits = await db.select().from(auditEvents).where(eq(auditEvents.entityId, newId));
    expect(audits.map((x) => x.action)).toEqual(expect.arrayContaining(["user.invite", "user.password_created", "user.disable", "user.enable"]));
  });

  it("keeps at least one active Super Admin", async () => {
    const other = await inviteStaff(db, admin, { name: "Second Boss", email: "boss2@docs.test", role: "super_admin" });
    const boss2: Actor = { id: other.id, email: "boss2@docs.test", role: "super_admin" };
    await updateStaff(db, boss2, admin.id, { role: "super_admin", status: "disabled" }); // fine: boss2 remains
    await expect(updateStaff(db, admin, boss2.id, { role: "dispatch", status: "active" })).rejects.toBeDefined();
  });
});
