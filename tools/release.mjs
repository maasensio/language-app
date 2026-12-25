// Runs every test and, only if all pass, publishes the last commit, waits for the public site and visits it.
// Usage: npm run release -- en:B1 en:B2   (the courses to visit are optional)
import { execFileSync, spawnSync } from "node:child_process";

const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const run = (...args) => spawnSync(process.execPath, args, { stdio: "inherit" }).status === 0;
const site = "https://maasensio.github.io/language-app/";
const stop = (text) => { console.error(text); process.exit(1); };

if (git("branch", "--show-current") !== "main") stop("Not on main.");
if (git("status", "--porcelain")) stop("There are changes without a commit.");
const commit = git("rev-parse", "HEAD");
if (!run("tools/test-parallel.mjs")) stop("Tests failed: nothing published.");
if (git("rev-parse", "HEAD") !== commit || git("status", "--porcelain")) stop("The files changed during the tests: nothing published.");
execFileSync("git", ["push", "-q", "origin", "main"], { stdio: "inherit" });
console.log(`Pushed ${commit.slice(0, 7)}.`);
const version = (text) => text.match(/VERSION = "(\w+)"/)?.[1];
const expected = version(git("show", "HEAD:sw.js"));
for (let i = 0; ; i++) {
  if (version(await (await fetch(`${site}sw.js?${Date.now()}`)).text().catch(() => "")) === expected) break;
  if (i === 40) stop("The public site still has the old version after several minutes.");
  await new Promise((resolve) => setTimeout(resolve, 8000));
}
console.log("The public site has the new version.");
const courses = process.argv.slice(2);
if (courses.length > 0 && !run("tools/crawl.mjs", site, ...courses)) stop("Problems on the public site.");
