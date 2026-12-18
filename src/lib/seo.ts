import type { Metadata } from "next";

/**
 * Normalizes any URL or domain string into a clean origin (e.g. "https://xeghep24h.vn").
 */
export function normalizeSiteDomain(input?: string | null): string {
  const raw = typeof input === "string" ? input.trim() : "";
  if (!raw) return "";
  try {
    const withProto = raw.includes("://") ? raw : `https://${raw}`;
    const parsed = new URL(withProto);
    return `${parsed.protocol}//${parsed.host}`.replace(/\/+$/, "");
  } catch {
    return raw.replace(/\/+$/, "");
  }
}

/**
 * Fallback domain when database is not yet initialized or during build time.
 */
export function getFallbackSiteDomain(): string {
  return (
    normalizeSiteDomain(process.env.NEXT_PUBLIC_SITE_URL) ||
    "https://xeghep24h.vn"
  );
}

export const SITE_DOMAIN = getFallbackSiteDomain();
export const BRAND_NAME = "Xe Ghép Liên Tỉnh";
export const DEFAULT_OG_IMAGE = "/images/og-xe-ghep-lien-tinh.webp";
export const DEFAULT_OG_SIZE = { width: 1920, height: 1080 };

export interface PageMetadataInput {
  title: string;
  description: string;
  path: string;
  type?: "website" | "article";
  publishedTime?: string;
  modifiedTime?: string;
  author?: string;
  image?: string;
  imageWidth?: number | null;
  imageHeight?: number | null;
  noindex?: boolean;
  siteDomain?: string;
  appendBrand?: boolean;
}

/**
 * Creates standardized, compliant SEO Metadata for Next.js App Router
 * Strictly complies with AGENTS.md sections 1, 2, 4, 14.1
 */
export function constructMetadata({
  title,
  description,
  path,
  type = "website",
  publishedTime,
  modifiedTime,
  author,
  image = DEFAULT_OG_IMAGE,
  imageWidth,
  imageHeight,
  noindex = false,
  siteDomain,
  appendBrand = true,
}: PageMetadataInput): Metadata {
  const canonicalUrl = siteDomain ? `${normalizeSiteDomain(siteDomain)}${path}` : path;
  const cleanTitle = title.endsWith(` | ${BRAND_NAME}`)
    ? title.slice(0, -(BRAND_NAME.length + 3))
    : title;
  const fullTitle = appendBrand ? `${cleanTitle} | ${BRAND_NAME}` : cleanTitle;
  const imageSize = image === DEFAULT_OG_IMAGE ? DEFAULT_OG_SIZE : {
    width: imageWidth ?? undefined,
    height: imageHeight ?? undefined,
  };

  const metadata: Metadata = {
    // appendBrand = true: layout template "%s | brandName" tự nối hậu tố.
    // appendBrand = false: dùng title.absolute để bỏ hẳn hậu tố thương hiệu.
    title: appendBrand ? cleanTitle : { absolute: cleanTitle },
    description,
    alternates: {
      canonical: canonicalUrl,
    },
    openGraph: {
      title: fullTitle,
      description,
      url: canonicalUrl,
      siteName: BRAND_NAME,
      locale: "vi_VN",
      type,
      images: [
        {
          url: image,
          ...imageSize,
          alt: title,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [image],
    },
    robots: noindex
      ? {
          index: false,
          follow: false,
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
            "max-video-preview": -1,
          },
        },
  };

  if (type === "article" && publishedTime) {
    metadata.openGraph = {
      ...metadata.openGraph,
      type: "article",
      publishedTime,
      modifiedTime: modifiedTime || publishedTime,
      authors: author ? [author] : [BRAND_NAME],
    };
  }

  return metadata;
}
