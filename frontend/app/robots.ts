import type { MetadataRoute } from "next";

/** The archive is private, so crawlers get no path at all. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", disallow: "/" }],
  };
}
