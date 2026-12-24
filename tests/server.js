// Minimal web server for the tests. The one in Python drops requests
// when several browsers ask at the same time.
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.join(__dirname, "..");
const TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css",
  ".js": "text/javascript",
  ".json": "application/json",
  ".webmanifest": "application/manifest+json",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".woff2": "font/woff2",
};

// "change" lets a test publish a different version of a file.
function createServer(change = (_, data) => data) {
  return http.createServer((request, response) => {
    const { pathname } = new URL(request.url, "http://localhost");
    const file = path.join(ROOT, pathname === "/" ? "index.html" : decodeURIComponent(pathname));
    fs.readFile(file, (error, data) => {
      if (error || !file.startsWith(ROOT)) return response.writeHead(404).end();
      response.writeHead(200, { "Content-Type": TYPES[path.extname(file)] ?? "application/octet-stream" });
      response.end(change(pathname, data));
    });
  });
}

if (require.main === module) createServer().listen(Number(process.argv[2]), "127.0.0.1");
module.exports = { createServer };
