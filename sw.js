// Only for the notification "your custom banner is ready" (src/banner.js). The message from the login Worker has no contents, so the words are here. It keeps nothing and never touches how the site loads.
const wins = () => clients.matchAll({type: "window", includeUncontrolled: true}).then(L => L.filter(c => c.url.startsWith(registration.scope)));
addEventListener("push", e => e.waitUntil(wins().then(L => L.some(c => c.visibilityState === "visible") ? null : registration.showNotification("News about your custom banner", {body: "Open Damage Check to see it.", icon: "borders/bronze-top.webp", tag: "banner"}))));
addEventListener("notificationclick", e => { e.notification.close(); e.waitUntil(wins().then(([c]) => c ? (c.postMessage("banner"), c.focus()) : clients.openWindow("./"))); });
