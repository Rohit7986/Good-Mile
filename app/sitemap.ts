import type { MetadataRoute } from "next";
import { site } from "@/lib/site";

const paths = [
  "",
  "/shippers",
  "/services",
  "/request-a-quote",
  "/freight-security",
  "/carriers",
  "/about",
  "/verify",
  "/contact",
  "/privacy",
  "/terms",
];

export default function sitemap(): MetadataRoute.Sitemap {
  return paths.map((path) => ({ url: `${site.url}${path}` }));
}
