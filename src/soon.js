/* ---------- Monsters and maps that are not in the game yet: Orbis and El Nath ----------
   soon.json is made by scripts/build_soon.py (closed test of August 2026; the drops are those of old MapleStory, so a guess).
   They are in the lists and windows of Monsters and Maps, always with the label. EVAL never holds these monsters (they are in EVAL_SOON), so no tile, top 5 or advice
   counts them, except the tiles about EXP, mesos and maps once "Include new content" is ticked (S.newC, off by default). */
const SOON = /*__SOON__*/{};
const mapSoon = id => !!(SOON.maps[id] || SOON.npcMaps[id]);
const SOON_TAG = '<span class="tag t-soon" title="From the closed test of August 2026. Can still change before the release.">Not in game yet</span>';
for (const [m, L] of Object.entries(SOON.mobMaps)) MOB_MAPS[m] = [...MOB_MAPS[m] || [], ...L];
Object.assign(MAP_NAMES, SOON.maps); Object.assign(NPC_MAPS, SOON.npcMaps);
Object.assign(MOB_SPAWNS, spawnsRead(SOON.spawns)); Object.assign(MAP_NPCS, SOON.npcs); Object.assign(MAP_LINKS, SOON.links);
for (const [id, name] of SOON.mobs) MOB_GMS[name] = "MCW/CBT2:" + id;
FLYING_MOBS.add("crimson balrog");

/* build.py keeps the big map data (spawn spots, NPCs, portals, possible drops) out of the page, in mapdata.json: it loads the first time a map or one of its explanations opens. Asking again after a failure tries again */
let MAPD = null;
const mapData = () => MAPD ||= fetch("mapdata.json?v=__BUILDVER__").then(r => r.json()).then(d => {
  Object.assign(MOB_SPAWNS, spawnsRead(d.spawns)); Object.assign(MAP_NPCS, d.npcs); Object.assign(MAP_LINKS, d.links); Object.assign(SOON.drops, d.drops); mapData.ok = true; }).catch(() => { MAPD = null; });
