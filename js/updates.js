// Keeps the app available offline and tells when there is a new version.
import { button, h } from "./ui.js";

function offer(worker) {
  const bar = document.getElementById("update");
  bar.replaceChildren(
    h("p", {}, "Hay una versión nueva."),
    button("Actualizar", () => worker.postMessage("activate"), { kind: "primary" }));
  bar.hidden = false;
}

export async function watchForUpdates() {
  if (!("serviceWorker" in navigator)) return;
  // The first visit also gets a worker, but nothing has to be reloaded then.
  let hadWorker = Boolean(navigator.serviceWorker.controller);
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (hadWorker) location.reload();
    hadWorker = true;
  });
  try {
    const registration = await navigator.serviceWorker.register("sw.js");
    const watch = (worker) => {
      if (!worker) return;
      const check = () => {
        // Waiting while another one works: it is an update, not the first visit.
        if (registration.waiting === worker && registration.active) offer(worker);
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
