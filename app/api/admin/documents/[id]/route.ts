import { NextResponse } from "next/server";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { DocumentError, getDocumentForStaff } from "@/lib/documents";
import { clientIp, getStaff } from "@/lib/staff-session";
import { getFile } from "@/lib/storage";

/*
 * Download a document. The file never has a public address: it is streamed from private
 * storage only after the signed-in staff member is checked. ?view=1 opens PDFs and images in the browser.
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const staff = await getStaff();
  if (!staff) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { id } = await ctx.params;
  const db = await getDb();
  let doc;
  try {
    doc = await getDocumentForStaff(db, staff, id);
  } catch (e) {
    if (e instanceof DocumentError) return NextResponse.json({ error: e.message }, { status: 404 });
    throw e;
  }
  const stream = await getFile(doc.storageKey);
  if (!stream) return NextResponse.json({ error: "The file is missing from storage." }, { status: 404 });
  await writeAudit(db, { actor: staff, action: "document.download", entityType: "document", entityId: doc.id, after: { filename: doc.originalFilename }, ipAddress: await clientIp() });

  const view = new URL(req.url).searchParams.get("view") === "1";
  const inlineOk = view && /^(application\/pdf|image\/(jpeg|png))$/.test(doc.contentType ?? "");
  const ascii = doc.originalFilename.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return new Response(stream, {
    headers: {
      "Content-Type": doc.contentType || "application/octet-stream",
      "Content-Disposition": `${inlineOk ? "inline" : "attachment"}; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(doc.originalFilename)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Content-Security-Policy": "default-src 'none'; img-src 'self'; style-src 'unsafe-inline'; sandbox",
      "X-Robots-Tag": "noindex",
    },
  });
}
