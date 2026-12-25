// Finds and checks videos for content/<language>/es/videos.json. It needs an internet connection.
//   node tools/videos.mjs "@channel=words to look for" ...   videos of an official channel
//   node tools/videos.mjs <video id> ...                     title, channel, subtitles and description
const headers = { "user-agent": "Mozilla/5.0 Chrome/140.0", "accept-language": "en", cookie: "SOCS=CAI" };
const get = async (url) => { const response = await fetch(url, { headers, signal: AbortSignal.timeout(20000) }); return response.ok ? response.text() : ""; };

async function search(job) {
  const [channel, words] = job.split("=");
  const page = await get(`https://www.youtube.com/${channel}/search?query=${encodeURIComponent(words)}&hl=en`);
  const data = page.match(/ytInitialData\s*=\s*(\{.*?\});\s*<\/script>/s)?.[1];
  const found = [];
  (function walk(value) {
    if (!value || typeof value !== "object") return;
    const video = value.videoRenderer;
    if (video) found.push(`${video.videoId} | ${video.title?.runs?.[0].text} | ${video.lengthText?.simpleText}`);
    else Object.values(value).forEach(walk);
  })(data && JSON.parse(data));
  return [`== ${job}`, ...found.slice(0, 8)].join("\n");
}

async function check(id) {
  const watch = `https://www.youtube.com/watch?v=${id}`;
  const [about, page] = await Promise.all([get(`https://www.youtube.com/oembed?format=json&url=${watch}`), get(`${watch}&hl=en`)]);
  if (!about) return `${id}: not available`;
  const { title, author_name: channel, author_url: address } = JSON.parse(about);
  const subtitles = [...new Set([...page.matchAll(/"vssId":"([^"]+)"/g)].map(([, code]) => code))].slice(0, 5); // "a." is automatic.
  return [id, title, channel, address, `embed: ${page.match(/"playableInEmbed":(\w+)/)?.[1]}`, `subtitles: ${subtitles}`, page.match(/"shortDescription":"(.*?)(?<!\\)"/)?.[1].slice(0, 300)].join(" | ");
}

const jobs = process.argv.slice(2);
console.log((await Promise.all(jobs.map((job) => (job.startsWith("@") ? search(job) : check(job)).catch((error) => `${job}: ${error.message}`)))).join("\n"));
