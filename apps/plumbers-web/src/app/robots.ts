import { MetadataRoute } from "next";
import { absoluteUrl } from "@/config/plumbing-routes";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        // /api/og serves the share-preview images referenced by og:image.
        // Social and image crawlers obey robots.txt, so the blanket /api/
        // block left every shared link without a preview image.
        allow: ["/", "/api/og"],
        disallow: ["/admin/", "/api/"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
