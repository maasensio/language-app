// Keeps the app available offline and tells when there is a new version.
import { button, h } from "./ui.js";

function offer(app, worker) {
  const bar = document.getElementById("update");
  bar.replaceChildren(
    h("p", {}, "Hay una versión nueva."),
    button("Actualizar", () => {
      if (app.leaveWarning && !confirm(app.leaveWarning)) return;
      app.leaveWarning = null;
      // Already active when another tab started the update during an exam.
      if (worker.state === "activated") location.reload();
      else worker.postMessage("activate");
    }, { kind: "primary" }));
  bar.hidden = false;
}

export async function watchForUpdates(app) {
  if (!("serviceWorker" in navigator)) return;
  // The first visit also gets a worker, but nothing has to be reloaded then.
  let hadWorker = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    // Another tab can start the update: an exam in progress is finished first.
    if (hadWorker && app.leaveWarning) app.onLeave(() => setTimeout(() => location.reload()));
    else if (hadWorker) location.reload();
    hadWorker = true;
  });
  try {
    const registration = await navigator.serviceWorker.register("sw.js");
    const watch = (worker) => {
      if (!worker) return;
      const check = () => {
        // Waiting while another one works: it is an update, not the first visit.
        if (registration.waiting === worker && registration.active) offer(app, worker);
      };
      worker.addEventListener("statechange", check);
      check();
    };
    watch(registration.waiting ?? registration.installing);
    registration.addEventListener("updatefound", () => watch(registration.installing));
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) registration.update().catch(() => {}); // Offline: try again later.
    });
  } catch (error) {
    console.error(error); // The app still works, only not offline.
  }
}
