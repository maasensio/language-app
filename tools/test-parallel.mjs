// Runs the whole suite faster: each browser is split into parts that run at the same time,
// each with its own server. Two workers per part, so an 8-core computer is not overloaded.
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

const PARTS = [["desktop", "1/1"], ["iphone", "1/3"], ["iphone", "2/3"], ["iphone", "3/3"]];
// Outside the project: another test run would empty "test-results".
const folder = mkdtempSync(join(tmpdir(), "language-app-"));
const started = Date.now();
const results = await Promise.all(PARTS.map(([project, shard], index) => new Promise((resolve) => {
  const name = `${project}-${shard[0]}`;
  const report = join(folder, `${name}.json`);
  const child = spawn(process.execPath, ["node_modules/@playwright/test/cli.js", "test", `--project=${project}`, `--shard=${shard}`,
    "--workers=2", "--reporter=json", `--output=${join(folder, name)}`],
  { env: { ...process.env, PORT: String(8140 + index), PLAYWRIGHT_JSON_OUTPUT_NAME: report }, stdio: "ignore" });
  child.on("close", (code) => resolve({ name, code, report }));
})));

let failed = 0;
const times = [];
for (const { name, code, report } of results) {
  const { stats, suites } = JSON.parse(readFileSync(report, "utf8"));
  console.log(`${name}: ${stats.expected} passed, ${stats.unexpected} failed, ${stats.flaky} flaky, ${stats.skipped} skipped, ${Math.round(stats.duration / 1000)} s`);
  if (code !== 0) failed += 1;
  const visit = (suite) => {
    suite.suites?.forEach(visit);
    for (const { title, tests } of suite.specs ?? []) {
      for (const { status, results: runs } of tests) {
        times.push([runs.at(-1)?.duration ?? 0, name, title]);
        if (status === "unexpected") {
          const messages = runs.at(-1).errors.map(({ message }) => message.replace(/\x1b\[[0-9;]*m/g, "").slice(0, 600));
          console.log(`FAILED ${name} | ${title}\n${messages.join("\n")}`);
        }
      }
    }
  };
  suites.forEach(visit);
}
if (process.argv.includes("--slow")) for (const [ms, name, title] of times.sort((a, b) => b[0] - a[0]).slice(0, 10)) console.log(`${(ms / 1000).toFixed(1)} s ${name} ${title}`);
console.log(`Total: ${Math.round((Date.now() - started) / 1000)} s`);
process.exit(failed);
