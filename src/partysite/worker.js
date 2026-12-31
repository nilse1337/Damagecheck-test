// party-finder.it: damagecheck.it with the party finder on its front page, while the address bar keeps saying party-finder.it (Niels, 31 Dec).
// Nothing is stored or copied here: every file comes straight from damagecheck.it, so a go-live there is at once here too.
// Runs on the route *party-finder.it/* (Cloudflare > party-finder.it > Workers Routes); deployed by the Action "Deploy workers" as Worker "party-finder".
const HOME = "https://damagecheck.it";
// pages with an address of their own on damagecheck.it (login, Quester's saved quests and Google belong there)
const THERE = /^\/(quester|maple-leaf|monster|item|map|training|api|stats|privacy|terms|admin\.html)(\/|$)/;
export default {
  async fetch(req){
    const u = new URL(req.url), to = (x, st = 302) => new Response(null, {status: st, headers: {Location: x}});
    if (u.hostname !== "party-finder.it" && u.hostname.endsWith("party-finder.it")) return to("https://party-finder.it" + u.pathname + u.search, 301);
    if (req.method !== "GET" && req.method !== "HEAD") return new Response("Not allowed", {status: 405});
    if (/^\/party-finder\/?$/.test(u.pathname)) return to("/" + u.search);
    if (THERE.test(u.pathname)) return to(HOME + u.pathname + u.search);
    const h = new Headers(); for (const k of ["Accept", "If-None-Match", "If-Modified-Since", "Range"]) if (req.headers.has(k)) h.set(k, req.headers.get(k));   // no cookies, no visitor's address
    return fetch(HOME + (u.pathname === "/" ? "/party-finder/" : u.pathname) + u.search, {method: req.method, headers: h, redirect: "manual"});
  }
};
