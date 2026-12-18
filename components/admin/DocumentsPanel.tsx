import DocumentUpload from "@/components/admin/DocumentUpload";
import { deleteDocumentAction, setDocumentVisibilityAction } from "@/app/admin/actions";
import type { Actor } from "@/lib/audit";
import { getDb } from "@/lib/db";
import { canManageDocType, INTERNAL_ONLY_TYPES, listDocuments, uploadableTypes, type DocumentType } from "@/lib/documents";
import { ACCEPT, maxUploadBytes } from "@/lib/files";
import { scannerConfigured } from "@/lib/scan";
import { storageReady } from "@/lib/storage";
import { formatDateTime } from "@/lib/time";

const size = (n: number | null) => (n == null ? "" : n < 1024 * 1024 ? `${Math.max(1, Math.round(n / 1024))} KB` : `${(n / 1024 / 1024).toFixed(1)} MB`);

/* Documents section of the shipment page (spec 8.5). */
export default async function DocumentsPanel({ shipmentId, staff, error, deleted }: { shipmentId: string; staff: Actor; error?: string; deleted?: boolean }) {
  const docs = await listDocuments(await getDb(), staff, shipmentId);
  const types = uploadableTypes(staff.role);
  const ready = storageReady();

  return (
    <div className="adm-panel" id="documents">
      <h2>Documents</h2>
      {error && (
        <div className="alert alert-err" role="alert" style={{ marginBottom: 14 }}>
          {error}
        </div>
      )}
      {deleted && (
        <div className="alert alert-ok" role="status" style={{ marginBottom: 14 }}>
          Document deleted.
        </div>
      )}
      {docs.length === 0 ? (
        <p className="muted" style={{ fontSize: 14 }}>No documents yet.</p>
      ) : (
        <ul className="doc-list">
          {docs.map((d) => {
            const manage = canManageDocType(staff.role, d.type);
            const locked = INTERNAL_ONLY_TYPES.includes(d.type as DocumentType);
            const viewable = /^(application\/pdf|image\/(jpeg|png))$/.test(d.contentType ?? "");
            return (
              <li key={d.id}>
                <div className="doc-main">
                  <span className="adm-badge">{d.type}</span>{" "}
                  {d.visibility === "shipper" ? <span className="adm-badge s-delivered">Shipper can see</span> : <span className="adm-badge internal">Internal</span>}{" "}
                  {d.scanStatus === "clean" && <span className="adm-badge s-transit">Scanned clean</span>}
                  {d.scanStatus === "not_scanned" && <span className="adm-badge s-exception" title="No virus scanner is set up yet">Not scanned</span>}
                  <div className="doc-name">
                    <a href={`/api/admin/documents/${d.id}${viewable ? "?view=1" : ""}`} target="_blank" rel="noopener">
                      {d.originalFilename}
                    </a>{" "}
                    <a className="muted" href={`/api/admin/documents/${d.id}`} style={{ fontSize: 13 }}>
                      Download
                    </a>
                  </div>
                  <div className="muted" style={{ fontSize: 13 }}>
                    {size(d.sizeBytes)} · {formatDateTime(d.createdAt)}
                    {d.uploadedByName ? ` · ${d.uploadedByName}` : ""}
                    {d.reference ? ` · Ref ${d.reference}` : ""}
                  </div>
                </div>
                {manage && (
                  <div className="doc-actions">
                    {!locked && (
                      <form action={setDocumentVisibilityAction.bind(null, d.id, shipmentId)}>
                        <input type="hidden" name="visibility" value={d.visibility === "shipper" ? "internal" : "shipper"} />
                        <button type="submit" className="btn btn-outline btn-sm">
                          {d.visibility === "shipper" ? "Make internal" : "Show to shipper"}
                        </button>
                      </form>
                    )}
                    <details className="doc-del">
                      <summary className="btn btn-outline btn-sm">Delete</summary>
                      <form action={deleteDocumentAction.bind(null, d.id, shipmentId)}>
                        <span>Delete this file for good?</span>
                        <button type="submit" className="btn btn-sm doc-del-btn">
                          Yes, delete
                        </button>
                      </form>
                    </details>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {types.length > 0 && ready && (
        <div style={{ marginTop: 20, paddingTop: 18, borderTop: "1px solid var(--line)" }}>
          <h3 style={{ fontSize: 16, marginBottom: 10 }}>Add a document</h3>
          <DocumentUpload shipmentId={shipmentId} types={types} internalOnly={INTERNAL_ONLY_TYPES} accept={ACCEPT} maxMb={Math.round(maxUploadBytes() / 1024 / 1024)} />
          {!scannerConfigured() && <p className="muted" style={{ fontSize: 12.5, marginTop: 10 }}>Files are checked for type and hidden scripts. Virus scanning turns on when the scanner key is added.</p>}
        </div>
      )}
      {types.length > 0 && !ready && <p className="alert alert-err" style={{ marginTop: 14 }}>File storage is not connected yet, so uploads are off.</p>}
    </div>
  );
}
