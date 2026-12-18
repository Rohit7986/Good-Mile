import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { getDb } from "@/lib/db";
import { DocumentError, uploadDocument } from "@/lib/documents";
import { maxUploadBytes } from "@/lib/files";
import { clientIp, getStaff } from "@/lib/staff-session";
import { siteUrls } from "@/lib/urls";

/* Upload one shipment document (multipart form). Staff only; the role rules live in lib/documents.ts. */
export async function POST(req: Request) {
  // Same-site check: only the admin panel itself may post here (cookies alone are not enough).
  const origin = req.headers.get("origin");
  const host = req.headers.get("host");
  const sameHost = origin && host && new URL(origin).host === host;
  if (!sameHost && !(origin && siteUrls().trusted.includes(origin))) {
    return NextResponse.json({ error: "Not allowed." }, { status: 403 });
  }
  const staff = await getStaff();
  if (!staff) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const len = Number(req.headers.get("content-length") || 0);
  if (len > maxUploadBytes() + 64 * 1024) {
    return NextResponse.json({ error: `The file is larger than ${Math.round(maxUploadBytes() / 1024 / 1024)} MB.` }, { status: 413 });
  }
  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return NextResponse.json({ error: "The upload did not arrive. Please try again." }, { status: 400 });
  }
  const file = fd.get("file");
  if (!(file instanceof File) || file.size === 0) return NextResponse.json({ error: "Choose a file to upload." }, { status: 400 });
  const shipmentId = String(fd.get("shipmentId") ?? "");
  try {
    const doc = await uploadDocument(
      await getDb(),
      staff,
      {
        shipmentId,
        type: String(fd.get("type") ?? ""),
        visibility: String(fd.get("visibility") ?? "internal"),
        reference: String(fd.get("reference") ?? ""),
        filename: file.name,
        bytes: new Uint8Array(await file.arrayBuffer()),
      },
      await clientIp(),
    );
    revalidatePath(`/admin/shipments/${shipmentId}`);
    return NextResponse.json({ ok: true, id: doc.id, scan: doc.scanStatus });
  } catch (e) {
    if (e instanceof DocumentError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error(e);
    return NextResponse.json({ error: "Something went wrong. The file was not saved." }, { status: 500 });
  }
}
