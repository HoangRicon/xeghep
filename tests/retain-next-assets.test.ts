import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";

it("giữ ba bản tài nguyên công khai, không thay file mới và không sao chép HTML hay source map", () => {
  const dir = mkdtempSync(join(tmpdir(), "xg-assets-"));
  const next = join(dir, ".next");
  const chunks = join(next, "static/chunks/app/(site)");
  const run = (action: string) => execFileSync(process.execPath, [resolve("scripts/retain-next-assets.mjs"), action], { cwd: dir });
  try {
    for (let i = 0; i <= 4; i++) {
      run("snapshot");
      rmSync(next, { recursive: true, force: true });
      mkdirSync(chunks, { recursive: true });
      writeFileSync(join(next, "BUILD_ID"), "v" + i);
      writeFileSync(join(chunks, "layout-12345678" + i + ".js"), "v" + i);
      writeFileSync(join(chunks, "webpack-abcdef12.js"), "new" + i);
      if (i === 0) {
        writeFileSync(join(chunks, "layout-12345678.js.map"), "map");
        writeFileSync(join(chunks, "server-12345678.html"), "old");
      }
      run("restore");
      expect(readFileSync(join(chunks, "webpack-abcdef12.js"), "utf8")).toBe("new" + i);
      if (i) {
        expect(existsSync(join(chunks, "layout-12345678.js.map"))).toBe(false);
        expect(existsSync(join(chunks, "server-12345678.html"))).toBe(false);
      }
    }
    expect(existsSync(join(chunks, "layout-123456780.js"))).toBe(false);
    for (const i of [1, 2, 3, 4]) expect(existsSync(join(chunks, "layout-12345678" + i + ".js"))).toBe(true);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}, 20000);
