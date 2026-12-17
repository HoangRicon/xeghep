// @vitest-environment jsdom
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { unstable_getResponseFromNextConfig } from "next/experimental/testing/server";
import { describe, expect, it, vi } from "vitest";
import { IntroTeaser } from "@/components/home/IntroTeaser";
import { Footer } from "@/components/layout/Footer";
import { FALLBACK_ROUTES } from "@/data/fallback-routes";
import { resolveRedirect } from "@/lib/redirects";
import nextConfig from "../next.config";

vi.mock("@payloadcms/next/withPayload", () => ({ withPayload: (config: unknown) => config }));
Object.assign(globalThis, { React });

describe("Liên kết tuyến trên trang chủ và chân trang", () => {
  const routes = [
    { ...FALLBACK_ROUTES[0], name: "Tuyến đổi tên", slug: "tuyen-doi-ten" },
    ...FALLBACK_ROUTES.slice(1, 4),
  ];

  it.each([IntroTeaser, Footer])("lấy tên và URL từ cùng bản ghi trong %s", (Component) => {
    const html = renderToStaticMarkup(React.createElement(Component, { routes }));
    const container = document.createElement("div");
    container.innerHTML = html;
    const links = container.querySelectorAll('a[href^="/tuyen-lien-tinh/"]');
    expect(links).toHaveLength(3);
    links.forEach((link, i) => {
      expect(link.getAttribute("href")).toBe(`/tuyen-lien-tinh/${routes[i].slug}`);
      expect(link.querySelector("span")?.textContent).toBe(routes[i].name);
    });
  });
});

describe("Chuyển hướng tên miền", () => {
  it.each(["/", "/lien-he?utm_source=ads&gclid=AbC", "/sitemap.xml"])(
    "giữ nguyên đường dẫn và truy vấn %s",
    async (path) => {
      const host = "www.xeghep24h.vn";
      const result = await unstable_getResponseFromNextConfig({
        url: `https://${host}${path}`, headers: { host }, nextConfig,
      });
      expect(result.status).toBe(308);
      expect(result.headers.get("location")).toBe(`https://xeghep24h.vn${path}`);
    },
  );

  it.each(["xeghep24h.vn", "api.xeghep24h.vn", "www.xeghep24h.vn.example"])(
    "không chuyển hướng %s",
    async (host) => {
      const result = await unstable_getResponseFromNextConfig({
        url: `https://${host}/`, headers: { host }, nextConfig,
      });
      expect(result.headers.get("location")).toBeNull();
    },
  );
});

describe("URL đã gỡ trong CMS", () => {
  it("trả 410 khi không có đích và chỉ khớp đúng đường dẫn", () => {
    const rules = [{ from: "/2022/02/04/bai-cu", to: "", statusCode: 410 }];
    expect(resolveRedirect("/2022/02/04/bai-cu/", rules)).toEqual({ type: "gone" });
    expect(resolveRedirect("/2022/02/04/bai-khac", rules)).toEqual({ type: "none" });
    expect(resolveRedirect("/", [{ ...rules[0], from: "" }])).toEqual({ type: "none" });
  });

  it("vẫn bỏ qua chuyển hướng 301 thiếu đích", () => {
    expect(resolveRedirect("/cu", [{ from: "/cu", to: "", statusCode: 301 }]))
      .toEqual({ type: "none" });
  });
});
