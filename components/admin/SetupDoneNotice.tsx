"use client";

import { useSearchParams } from "next/navigation";

export default function SetupDoneNotice() {
  const params = useSearchParams();
  if (params.get("setup") !== "1") return null;
  return (
    <div className="alert alert-ok" style={{ marginBottom: 16 }}>
      Your admin login is ready. Sign in with the email and password you just chose.
    </div>
  );
}
