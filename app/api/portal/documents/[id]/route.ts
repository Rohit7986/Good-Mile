import { NextResponse } from "next/server";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { getPortalDocument } from "@/lib/portal";
import { getShipper } from "@/lib/portal-session";
import { clientIp } from "@/lib/staff-session";
import { getFile } from "@/lib/storage";

/*
 * Shipper download. The file is streamed from private storage only when it belongs to the
 * signed-in shipper's company and is marked Shipper. Anything else answers "not found".
 */
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  const s = await getShipper();
  if (!s) return NextResponse.json({ error: "Please sign in." }, { status: 401 });
  const { id } = await ctx.params;
  const db = await getDb();
  const doc = await getPortalDocument(db, s, id);
  if (!doc) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const stream = await getFile(doc.storageKey);
  if (!stream) return NextResponse.json({ error: "The file is missing. Please contact Good Mile." }, { status: 404 });
  await writeAudit(db, { actor: s, action: "document.portal_download", entityType: "document", entityId: doc.id, after: { filename: doc.originalFilename, companyId: s.companyId }, ipAddress: await clientIp() });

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
