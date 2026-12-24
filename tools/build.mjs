// Writes sw.js with the list of files of the app and a version that changes with any of them.
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const { languages } = JSON.parse(readFileSync("content/index.json", "utf8"));
const FOLDERS = ["css", "js", "fonts", "icons", "themes", ...languages.map(({ id }) => `content/${id}`)];

export function buildWorker() {
  const files = ["index.html", "manifest.webmanifest", "content/index.json"];
  for (const folder of FOLDERS) {
    for (const entry of readdirSync(folder, { recursive: true, withFileTypes: true })) {
      if (entry.isFile() && !entry.name.endsWith(".txt")) files.push(`${entry.parentPath}/${entry.name}`.replaceAll("\\", "/"));
    }
  }
  files.sort();
  const template = readFileSync("tools/service-worker.js", "utf8").replaceAll("\r\n", "\n");
  const hash = createHash("sha256").update(template);
  for (const file of files) {
    const isText = !/\.(png|woff2)$/.test(file);
    // Git may change the line endings, and that must not change the version.
    hash.update(file).update(isText ? readFileSync(file, "utf8").replaceAll("\r\n", "\n") : readFileSync(file));
  }
  return template
    .replace("%VERSION%", hash.digest("hex").slice(0, 12))
    .replace("%FILES%", JSON.stringify(files.map((file) => (file === "index.html" ? "./" : file)), null, 2));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) writeFileSync("sw.js", buildWorker());
