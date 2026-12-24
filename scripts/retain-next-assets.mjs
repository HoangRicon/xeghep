import { constants, copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const archive = ".next-static-archive";
const assets = ".next/static";
const restored = ".next/retained-assets.json";
const buildId = ".next/BUILD_ID";
const keep = 3;

// Chỉ lưu tài nguyên công khai có dấu vân tay trong tên. Không sao chép
// HTML, RSC, manifest, source map hay dữ liệu máy chủ giữa các bản build.
function* files(root, dir = "") {
  for (const entry of readdirSync(join(root, dir), { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (dir || ["chunks", "css", "media"].includes(entry.name)) yield* files(root, path);
    } else if (entry.isFile() && /[a-f0-9]{8,}.*\.(?:js|css|woff2?|ttf|png|webp|avif|svg|jpe?g|gif|ico)$/i.test(entry.name)) {
      yield path;
    }
  }
}

function copy(source, dest) {
  mkdirSync(dirname(dest), { recursive: true });
  copyFileSync(source, dest, constants.COPYFILE_EXCL);
}

function snapshot() {
  if (!existsSync(buildId) || !existsSync(assets)) return;
  const id = readFileSync(buildId, "utf8").trim();
  if (!/^[a-zA-Z0-9_-]+$/.test(id)) throw new Error("Invalid Next build ID");
  const target = join(archive, id);
  if (existsSync(target)) return;
  const temp = join(archive, ".saving-" + process.pid);
  mkdirSync(temp, { recursive: true });
  const previous = new Set(existsSync(restored) ? JSON.parse(readFileSync(restored, "utf8")) : []);
  for (const path of files(assets)) {
    if (!previous.has(path)) copy(join(assets, path), join(temp, path));
  }
  renameSync(temp, target);
}

function restore() {
  if (!existsSync(archive)) return;
  if (!existsSync(buildId) || !existsSync(assets)) throw new Error("Missing Next build");
  const versions = readdirSync(archive, { withFileTypes: true })
    .filter(item => item.isDirectory() && /^[a-zA-Z0-9_-]+$/.test(item.name))
    .map(item => join(archive, item.name))
    .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
  const added = new Set(existsSync(restored) ? JSON.parse(readFileSync(restored, "utf8")) : []);
  for (const version of versions.slice(0, keep)) {
    for (const path of files(version)) {
      const dest = join(assets, path);
      if (!existsSync(dest)) {
        copy(join(version, path), dest);
        added.add(path);
      }
    }
  }
  writeFileSync(restored, JSON.stringify([...added]));
  for (const version of versions.slice(keep)) rmSync(version, { recursive: true });
  console.log("Restored %d static assets from %d prior builds", added.size, Math.min(versions.length, keep));
}

switch (process.argv[2]) {
  case "snapshot": snapshot(); break;
  case "restore": restore(); break;
  default: throw new Error("Expected snapshot or restore");
}
