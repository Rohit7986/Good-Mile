"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";

/* Upload form for one shipment document. The server checks the role, the file and the scan again. */
export default function DocumentUpload({
  shipmentId,
  types,
  internalOnly,
  accept,
  maxMb,
}: {
  shipmentId: string;
  types: string[];
  internalOnly: string[];
  accept: string;
  maxMb: number;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [type, setType] = useState(types.includes("BOL") ? "BOL" : types[0]);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok?: string; error?: string } | null>(null);
  const locked = internalOnly.includes(type);

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const file = fd.get("file");
    if (!(file instanceof File) || file.size === 0) return setMsg({ error: "Choose a file to upload." });
    if (file.size > maxMb * 1024 * 1024) return setMsg({ error: `The file is larger than ${maxMb} MB.` });
    fd.set("shipmentId", shipmentId);
    setBusy(true);
    setMsg(null);
    try {
      const res = await fetch("/api/admin/documents", { method: "POST", body: fd });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string; scan?: string };
      if (!res.ok || !data.ok) {
        setMsg({ error: data.error || (res.status === 413 ? `The file is larger than ${maxMb} MB.` : "Upload failed. Please try again.") });
      } else {
        setMsg({ ok: data.scan === "clean" ? "Uploaded and scanned clean." : "Uploaded." });
        formRef.current?.reset();
        setType(types.includes("BOL") ? "BOL" : types[0]);
        router.refresh();
      }
    } catch {
      setMsg({ error: "The upload did not reach the server. Check the connection and try again." });
    } finally {
      setBusy(false);
    }
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} className="form doc-upload" noValidate>
      {msg?.error && (
        <div className="alert alert-err" role="alert">
          {msg.error}
        </div>
      )}
      {msg?.ok && (
        <div className="alert alert-ok" role="status">
          {msg.ok}
        </div>
      )}
      <div className="fields">
        <div className="field">
          <label htmlFor="doc-type">Type</label>
          <select id="doc-type" name="type" value={type} onChange={(e) => setType(e.target.value)}>
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="doc-vis">Who can see it</label>
          <select id="doc-vis" name="visibility" defaultValue="internal" disabled={locked} key={locked ? "locked" : "open"}>
            <option value="internal">Internal only (Good Mile staff)</option>
            {!locked && <option value="shipper">Shipper can see it (portal)</option>}
          </select>
          {locked && <span className="hint">{type} always stays internal.</span>}
        </div>
        <div className="field">
          <label htmlFor="doc-ref">
            Reference <span className="optional">(optional)</span>
          </label>
          <input id="doc-ref" name="reference" maxLength={100} placeholder="Invoice no., BOL no." />
        </div>
        <div className="field wide">
          <label htmlFor="doc-file">File</label>
          <input id="doc-file" name="file" type="file" accept={accept} required />
          <span className="hint">PDF, JPG, PNG, TIFF, Word (.docx) or Excel (.xlsx), up to {maxMb} MB.</span>
        </div>
      </div>
      <div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? "Uploading..." : "Upload document"}
        </button>
      </div>
    </form>
  );
}
