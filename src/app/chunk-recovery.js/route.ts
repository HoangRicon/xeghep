import { getCompanySettings } from "@/lib/api";
import { buildChunkRecovery } from "@/lib/chunk-recovery";

export const dynamic = "force-dynamic";

// Chỉ dùng cho trình duyệt tải script thật sự bị thiếu, qua error_page của Nginx.
export async function GET() {
  const { info } = await getCompanySettings();
  return new Response(buildChunkRecovery(info, true), {
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "private, no-store, max-age=0",
      "CDN-Cache-Control": "no-store",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
