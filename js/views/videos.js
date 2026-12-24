// Videos of official channels. Nothing external loads until the learner asks for it.
import { h, heading, button, target } from "../ui.js";

export function videos(app) {
  return h("div", {},
    heading("Vídeos", { back: "#/practicar", backText: "Practicar",
      lead: "Personas nativas en canales oficiales. Se ven en YouTube, que es un servicio externo y necesita conexión." }),
    h("ul", { class: "index lessons" }, app.course.videos.map((video) =>
      h("li", {}, h("a", { href: `#/videos/${video.id}` }, h("span", {},
        target(app.course.id, video.title, "strong"), h("small", {}, `${video.kind}, ${video.channel}. Nivel ${video.level}`)))))));
}

export function video(app, id) {
  const item = app.course.videos.find((each) => each.id === id);
  if (!item) return null;
  const list = (title, tasks) => h("section", {}, h("h2", {}, title), h("ul", {}, tasks.map((text) => h("li", {}, text))));
  const load = () => frame.replaceChildren(h("iframe", {
    src: `https://www.youtube-nocookie.com/embed/${item.youtube}?rel=0&cc_lang_pref=${app.course.id}&hl=es`,
    title: item.title, allow: "encrypted-media; picture-in-picture; fullscreen", referrerpolicy: "strict-origin-when-cross-origin",
  }));
  const frame = h("div", { class: "video" },
    h("p", {}, "Al cargar el vídeo te conectas a YouTube, que recibirá datos como tu dirección IP y puede guardar información en este navegador."),
    button("Cargar el vídeo de YouTube", load, { kind: "primary", iconName: "play" }));
  return h("div", {},
    heading(item.title, { back: "#/videos", backText: "Vídeos", language: app.course.id }),
    h("p", {}, item.about),
    list("Antes de ver", item.before),
    frame,
    h("p", {}, h("a", { href: `https://www.youtube.com/watch?v=${item.youtube}`, target: "_blank", rel: "noopener" }, "Abrir en YouTube"),
      ". Vídeo del canal ", h("a", { href: item.channelUrl, target: "_blank", rel: "noopener" }, item.channel), "."),
    list("Mientras lo ves", item.during),
    list("Después", item.after));
}
