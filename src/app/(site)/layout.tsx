import type { Metadata, Viewport } from "next";
import { Be_Vietnam_Pro } from "next/font/google";
import dynamic from "next/dynamic";
import Script from "next/script";
import "./globals.css";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { FloatingContact } from "@/components/layout/FloatingContact";
import { JsonLd } from "@/components/seo/JsonLd";
import { buildGlobalBusinessSchema } from "@/lib/schema";
import {
  BRAND_NAME,
  DEFAULT_OG_IMAGE,
  DEFAULT_OG_SIZE,
  normalizeSiteDomain,
  getFallbackSiteDomain,
} from "@/lib/seo";
import { getRoutes, getCompanySettings, getCustomCode } from "@/lib/api";
import { buildHeadInjectionScript } from "@/lib/custom-code";
import { buildChunkRecovery } from "@/lib/chunk-recovery";

// Lazy load non-critical components to reduce initial bundle
const BookingActivityToast = dynamic(
  () =>
    import("@/components/layout/BookingActivityToast").then(
      (mod) => mod.BookingActivityToast
    )
);
const BookingSupportPopup = dynamic(
  () =>
    import("@/components/layout/BookingSupportPopup").then(
      (mod) => mod.BookingSupportPopup
    )
);

// Đồng bộ lại nội dung Payload/Postgres định kỳ mà không cần build lại toàn bộ site.
export const revalidate = 60;

const fontSans = Be_Vietnam_Pro({
  weight: ["400", "600", "700", "900"],
  subsets: ["vietnamese"],
  display: "swap",
  variable: "--font-sans",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#dc2626",
};

/**
 * Root Layout Metadata
 * NOTE: Strictly obeys AGENTS.md rule 1.3 & 14.1:
 * DO NOT define `alternates.canonical` in root layout to prevent incorrect inheritance across child routes!
 */
export async function generateMetadata(): Promise<Metadata> {
  const { info } = await getCompanySettings();
  const brandName = info.brandName || BRAND_NAME;
  const siteDomain =
    normalizeSiteDomain(info.website) || getFallbackSiteDomain();
  const ogImage =
    info.defaultOgImageUrl || `${siteDomain}${DEFAULT_OG_IMAGE}`;

  return {
    metadataBase: new URL(siteDomain),
    title: {
      template: `%s | ${brandName}`,
      default: `${brandName} - Tiện Chuyến, Bao Xe 4-7 Chỗ Đời Mới 24/7`,
    },
    description:
      info.summary ||
      "Dịch vụ xe ghép liên tỉnh chuyên tuyến Móng Cái – Hạ Long – Hải Phòng – Bắc Ninh – Bắc Giang – Hà Nội. Đưa đón tận nhà, xe đời mới, giá trọn gói, phục vụ 24/7.",
    openGraph: {
      type: "website",
      locale: "vi_VN",
      siteName: brandName,
      images: [
        {
          url: ogImage,
          ...(!info.defaultOgImageUrl && DEFAULT_OG_SIZE),
          alt: `${brandName} - Dịch vụ xe ghép liên tỉnh đón trả tận nơi`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
    },
    icons: {
      icon: [
        { url: "/icon.svg", type: "image/svg+xml", sizes: "any" },
      ],
      apple: "/icon.svg",
      shortcut: "/icon.svg",
    },
  };
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [companySettings, routes, customCode] = await Promise.all([
    getCompanySettings(),
    getRoutes(),
    getCustomCode(),
  ]);
  const globalSchema = buildGlobalBusinessSchema(companySettings);

  return (
    <html lang="vi" className={fontSans.variable}>
      <head>
        <meta charSet="UTF-8" />
        {/* Chạy trước khi React khởi động, kể cả khi chính tệp layout bị mất. */}
        <script
          id="site-chunk-recovery"
          dangerouslySetInnerHTML={{ __html: buildChunkRecovery(companySettings.info) }}
        />
        {customCode.headCode.trim() && (
          <Script
            id="custom-code-head-injection"
            strategy="afterInteractive"
            dangerouslySetInnerHTML={{
              __html: buildHeadInjectionScript(customCode.headCode),
            }}
          />
        )}
      </head>
      <body className="min-h-screen flex flex-col font-sans antialiased text-slate-900 bg-white selection:bg-red-100 selection:text-red-900">
        {customCode.bodyStartCode.trim() && (
          <div
            data-custom-code="body-start"
            suppressHydrationWarning
            dangerouslySetInnerHTML={{ __html: customCode.bodyStartCode }}
          />
        )}
        <JsonLd data={globalSchema} />
        <Header routes={routes} companyInfo={companySettings.info} />
        <main id="main-content" className="flex-grow">
          {children}
        </main>
        <Footer companyInfo={companySettings.info} routes={routes} />
        <FloatingContact companyInfo={companySettings.info} />
        <BookingActivityToast />
        <BookingSupportPopup companyInfo={companySettings.info} />
        {customCode.bodyEndCode.trim() && (
          <div
            data-custom-code="body-end"
            suppressHydrationWarning
            dangerouslySetInnerHTML={{ __html: customCode.bodyEndCode }}
          />
        )}
      </body>
    </html>
  );
}
