import { describe, expect, it, vi } from "vitest";
import { createRequire } from "node:module";
import { buildChunkRecovery } from "@/lib/chunk-recovery";

const { JSDOM } = createRequire(import.meta.url)("jsdom") as {
  JSDOM: new (html: string, options: { url: string; runScripts: string }) => { window: Window & typeof globalThis };
};

const contact = { hotline: "0886.609.309", hotlineHref: "tel:+84886609309", zaloHref: "https://zalo.me/84886609309" };
const chunk = "/_next/static/chunks/app/(site)/layout-d596cb9d8b661ff6.js";

function browser(path = "/tuyen-lien-tinh/hai-phong-ha-noi-noi-bai?gclid=test#gia") {
  const { window } = new JSDOM("<body><main>Trang bình thường</main></body>", {
    url: "https://xeghep24h.vn" + path, runScripts: "outside-only",
  });
  const reload = vi.fn();
  const run = (missing = false) => window.Function("location", buildChunkRecovery(contact, missing))({
    origin: window.location.origin, pathname: window.location.pathname, href: window.location.href, reload,
  });
  const fail = (src: string) => {
    const script = window.document.createElement("script");
    script.src = src;
    window.document.head.appendChild(script);
    script.dispatchEvent(new window.Event("error"));
  };
  return { window, document: window.document, run, fail, reload };
}

describe("Phục hồi trang khi mất JavaScript của Next", () => {
  it("tải lại đúng một lần kể cả khi nhiều chunk cùng lỗi, không lưu tham số quảng cáo", () => {
    const b = browser();
    b.run();
    b.fail(chunk);
    b.fail("/_next/static/chunks/webpack-12345678.js?v=2");
    b.run(true);
    expect(b.reload).toHaveBeenCalledTimes(1);
    expect(b.window.sessionStorage.key(0)).not.toContain("gclid");
    b.window.close();
  });

  it("hiện liên hệ đúng từ CMS khi đã thử, vẫn hoạt động sau khi Next thay body", async () => {
    const b = browser();
    b.window.sessionStorage.setItem("xg:chunk-retry:" + b.window.location.pathname, "1");
    b.run(true);
    expect(b.reload).not.toHaveBeenCalled();
    b.document.body = b.document.createElement("body");
    await Promise.resolve();
    expect(b.document.querySelector('a[href^="tel:"]')?.getAttribute("href")).toBe(contact.hotlineHref);
    expect(b.document.querySelector('a[target="_blank"]')?.getAttribute("href")).toBe(contact.zaloHref);
    b.document.addEventListener("click", event => event.stopPropagation(), true);
    b.document.querySelector("button")?.click();
    expect(b.reload).toHaveBeenCalledTimes(1);
    b.window.close();
  });

  it("bỏ qua GTM, script ngoài, ảnh, lỗi thường và khu vực admin", () => {
    const b = browser();
    b.run();
    b.fail("https://www.googletagmanager.com/gtm.js");
    b.fail("https://example.org" + chunk);
    b.fail("/custom.js");
    b.window.dispatchEvent(new b.window.ErrorEvent("error", { error: new Error("failed") }));
    expect(b.reload).not.toHaveBeenCalled();
    expect(b.document.querySelector("#site-contact-recovery")).toBeNull();
    b.window.close();
    const admin = browser("/admin/articles");
    admin.run(true);
    expect(admin.reload).not.toHaveBeenCalled();
    admin.window.close();
  });

  it("không lặp khi storage bị chặn và trang đã tải lại", () => {
    const b = browser();
    Object.defineProperty(b.window, "sessionStorage", { get: () => { throw new Error("blocked"); } });
    Object.defineProperty(b.window.performance, "getEntriesByType", { value: () => [{ type: "reload" }] });
    b.run(true);
    expect(b.reload).not.toHaveBeenCalled();
    expect(b.document.querySelector("#site-contact-recovery")).not.toBeNull();
    b.window.close();
  });

  it("không cho dữ liệu CMS đóng thẻ script hoặc tạo URL thực thi", () => {
    const script = buildChunkRecovery({ ...contact, hotline: "</script>", zaloHref: "javascript:alert(1)" });
    expect(script).not.toContain("</script>");
    expect(script).not.toContain("javascript:");
  });
});
