// Videos of official channels. Nothing external loads until the learner asks for it.
import { levelRank } from "../schedule.js";
import { button, h, heading, rich } from "../ui.js";

export function videos(app) {
  const levels = [...app.course.levels].sort((a, b) => levelRank(a, app.level) - levelRank(b, app.level));
  return h("div", {},
    heading("Vídeos", { back: "#/practicar", backText: "Practicar",
      lead: "Personas nativas en canales oficiales. Se ven en YouTube, que es un servicio externo y necesita conexión." }),
    levels.map((level) => {
      const own = app.course.videos.filter((video) => video.level === level);
      return own.length > 0 && h("section", {}, h("h2", {}, `Nivel ${level}`),
        h("ul", { class: "index lessons" }, own.map((video) => h("li", {}, h("a", { href: `#/videos/${video.id}` }, h("span", {},
          h("strong", {}, video.title), h("small", {}, `${video.kind}, ${video.channel}`)))))));
    }));
}

export function video(app, id) {
  const item = app.course.videos.find((each) => each.id === id);
  if (!item) return null;
  const list = (title, tasks) => h("section", {}, h("h2", {}, title), h("ul", {}, tasks.map((text) => h("li", {}, rich(text, app.course.id)))));
  const load = () => frame.replaceChildren(h("iframe", {
    src: `https://www.youtube-nocookie.com/embed/${item.youtube}?rel=0&cc_lang_pref=${app.course.id}&hl=es`,
    title: item.title, allow: "encrypted-media; picture-in-picture; fullscreen", referrerpolicy: "strict-origin-when-cross-origin",
  }));
  const frame = h("div", { class: "video" },
    h("p", {}, "Al cargar el vídeo te conectas a YouTube, que recibirá datos como tu dirección IP y puede guardar información en este navegador."),
    button("Cargar el vídeo de YouTube", load, { kind: "primary", iconName: "play" }));
  return h("div", {},
    heading(item.title, { back: "#/videos", backText: "Vídeos" }),
    h("p", {}, rich(item.about, app.course.id)),
    list("Antes de ver", item.before),
    frame,
    h("p", {}, h("a", { href: `https://www.youtube.com/watch?v=${item.youtube}`, target: "_blank", rel: "noopener" }, "Abrir en YouTube"),
      ". Vídeo del canal ", h("a", { href: item.channelUrl, target: "_blank", rel: "noopener" }, item.channel), "."),
    list("Mientras lo ves", item.during),
    list("Después", item.after));
}
