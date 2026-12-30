import type { Metadata } from "next";
import "../admin/admin.css";

export const metadata: Metadata = {
  title: { default: "Shipper portal | Good Mile", template: "%s | Good Mile Shipper Portal" },
  robots: { index: false, follow: false },
};

export default function PortalRootLayout({ children }: LayoutProps<"/portal">) {
  return children;
}
