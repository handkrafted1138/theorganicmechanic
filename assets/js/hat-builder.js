/* Design Your Hat — hand-painted hat commission builder (The Organic Mechanic)
   Vanilla JS, no dependencies. SVG diagram + 4-step flow + FormSubmit quote request.
   Delivery: a normal multipart POST to FormSubmit (so a snapshot of the design and any reference
   photos arrive as attachments). See tools/README.md "Design Your Hat". */
(function () {
  "use strict";
  const root = document.getElementById("hat-builder");
  if (!root) return;

  /* ---------- data ---------- */
  const STYLES = {
    snapback: { label: "Snapback", blurb: "Structured, high crown, flat brim, snap strap.", crown: 1, closure: "snap" },
    trucker: { label: "Trucker", blurb: "Seamless front for big art, breathable mesh back.", crown: 1.04, closure: "snap", mesh: true, oneFront: true },
    fitted: { label: "Fitted", blurb: "Structured and closed back, sized to your head.", crown: 0.98, closure: "none" },
    dad: { label: "Dad hat", blurb: "Soft, low profile, curved brim, strap back.", crown: 0.8, closure: "strap", soft: true },
    bucket: { label: "Bucket", blurb: "All-round brim, a whole circle of canvas.", bucket: true },
  };
  const SIZES = {
    adjustable: [["One size (adjustable)", "One size, adjustable"], ["Youth / kids", "Youth / kids"]],
    fitted: ["6 3/4 (54 cm)", "6 7/8 (55 cm)", "7 (56 cm)", "7 1/8 (57 cm)", "7 1/4 (58 cm)", "7 3/8 (59 cm)", "7 1/2 (60 cm)", "7 5/8 (61 cm)", "7 3/4 (62 cm)", "7 7/8 (63 cm)", "8 (64 cm)", "Not sure yet, I'll measure"].map((s) => [s, s]),
    bucket: [["S/M (55–57 cm)", "S/M"], ["L/XL (58–60 cm)", "L/XL"], ["Not sure yet", "Not sure yet"]],
  };
  const BLANKS = [
    ["black", "Black", "#161616"], ["white", "White", "#eeeae0"], ["khaki", "Khaki", "#c7b48a"],
    ["navy", "Navy", "#1d2a4a"], ["grey", "Heather grey", "#8e8f93"], ["olive", "Olive", "#5b6138"],
    ["red", "Red", "#9e1f1f"], ["denim", "Denim", "#3d5a80"],
  ];
  const COLORS = [
    ["Midnight black", "#121212"], ["Bone white", "#f3eee3"], ["Om gold", "#c9a24a"], ["Fire red", "#d7261e"],
    ["Sunset orange", "#f2791f"], ["Solar yellow", "#f6d02f"], ["Lime fractal", "#9bd13b"], ["Forest green", "#2f7a3d"],
    ["Teal dream", "#20b2aa"], ["Electric blue", "#1f6fe0"], ["Deep indigo", "#3b2a8f"], ["Ultra violet", "#7b3fbf"],
    ["Magenta", "#d6338f"], ["Blush pink", "#f3a6c0"], ["Earth brown", "#7a4a2a"], ["Silver", "#b8bcc4"],
    ["Rainbow blend", "rainbow"],
  ];
  const THEMES = [
    ["fractal", "Fractal", "Self-similar patterns that repeat into infinity. Fractals show up in everything."],
    ["mandala", "Mandala", "Radial, meditative, built out from a center point."],
    ["cosmic", "Cosmic", "Nebulae, stars, planets, galaxies."],
    ["sacred", "Sacred geometry", "Flower of Life, Metatron's cube, seed of life."],
    ["floral", "Trippy florals", "Mushrooms, flowers, vines and growing things."],
    ["portrait", "Portrait / pet", "Your pet, a person, a character. Send a photo."],
    ["lettering", "Lettering", "A name, a word, a date, a lyric."],
    ["solid", "Solid color", "A clean base coat in this color."],
    ["custom", "Your idea", "Something else entirely. Tell me in step 3."],
  ];
  const THEME = Object.fromEntries(THEMES.map((t) => [t[0], t]));
  const COLOR_NAME = Object.fromEntries(COLORS.map((c) => [c[1], c[0]]));

  const CAP_ZONES = [
    ["front-left", "Front left panel"], ["front-right", "Front right panel"], ["front", "Front panel"],
    ["side-left", "Left side panel"], ["side-right", "Right side panel"],
    ["back-left", "Back left panel"], ["back-right", "Back right panel"],
    ["button", "Top button"], ["brim-top", "Brim, top"], ["brim-under", "Under-brim"], ["strap", "Back strap"],
  ];
  const BUCKET_ZONES = [
    ["crown-top", "Crown top"], ["crown-front", "Crown front"], ["crown-left", "Crown left side"],
    ["crown-right", "Crown right side"], ["crown-back", "Crown back"], ["band", "Hat band"],
    ["brim-top", "Brim, top"], ["brim-under", "Brim, underside"],
  ];
  const ZONE_LABEL = Object.fromEntries([...CAP_ZONES, ...BUCKET_ZONES]);
  function zonesFor(style) {
    const s = STYLES[style];
    if (s.bucket) return BUCKET_ZONES.map((z) => z[0]);
    return CAP_ZONES.map((z) => z[0]).filter((id) => {
      if (s.oneFront) { if (id === "front-left" || id === "front-right") return false; }
      else if (id === "front") return false;
      if (id === "strap" && s.closure === "none") return false;
      return true;
    });
  }
  function isMesh(style, id) { return STYLES[style].mesh && /^(side|back)-/.test(id); }
  /* translate a zone id between hat types, so a design survives a style change */
  function mapZone(id, style) {
    const s = STYLES[style];
    if (s.bucket) {
      return ({ "front-left": "crown-front", "front-right": "crown-front", front: "crown-front", "side-left": "crown-left",
        "side-right": "crown-right", "back-left": "crown-back", "back-right": "crown-back", button: "crown-top", strap: "band" })[id] || id;
    }
    const fromBucket = ({ "crown-front": s.oneFront ? "front" : "front-left", "crown-left": "side-left", "crown-right": "side-right",
      "crown-back": "back-left", "crown-top": "button", band: s.closure === "none" ? null : "strap" })[id];
    if (fromBucket !== undefined) return fromBucket;
    if (s.oneFront && (id === "front-left" || id === "front-right")) return "front";
    if (!s.oneFront && id === "front") return "front-left";
    if (id === "strap" && s.closure === "none") return null;
    return id;
  }

  /* ---------- state ---------- */
  const STORE_KEY = "om.hatbuilder.v1";
  const blankState = () => ({ style: "snapback", blank: "black", source: "artist", size: "One size (adjustable)", zones: {} });
  let state = blankState();
  let view = "front";
  let selection = new Set();
  let step = 1;

  function encode(s) {
    const json = JSON.stringify({ v: 1, s: s.style, b: s.blank, o: s.source, z: s.size, p: s.zones });
    return btoa(unescape(encodeURIComponent(json))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function decode(str) {
    try {
      const j = JSON.parse(decodeURIComponent(escape(atob(str.replace(/-/g, "+").replace(/_/g, "/")))));
      if (!j || !STYLES[j.s]) return null;
      const out = { style: j.s, blank: BLANKS.some((b) => b[0] === j.b) ? j.b : "black", source: j.o === "own" ? "own" : "artist", size: String(j.z || ""), zones: {} };
      const valid = new Set(zonesFor(j.s));
      Object.entries(j.p || {}).forEach(([k, v]) => {
        if (valid.has(k) && v && typeof v.c === "string" && /^(#[0-9a-f]{6}|rainbow)$/i.test(v.c) && THEME[v.t]) out.zones[k] = { c: v.c, t: v.t };
      });
      return out;
    } catch (e) { return null; }
  }
  function save() { try { localStorage.setItem(STORE_KEY, encode(state)); } catch (e) {} }
  function designLink() { return location.origin + location.pathname + "#design=" + encode(state); }

  /* ---------- helpers ---------- */
  const $ = (sel, el) => (el || root).querySelector(sel);
  const $$ = (sel, el) => Array.from((el || root).querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const live = $("#hb-live");
  let liveTimer;
  function announce(msg) { clearTimeout(liveTimer); live.textContent = ""; liveTimer = setTimeout(() => { live.textContent = msg; }, 60); }
  function lum(hex) {
    if (hex === "rainbow") return 0.5;
    const n = parseInt(hex.slice(1), 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
  }
  const blankHex = () => (BLANKS.find((b) => b[0] === state.blank) || BLANKS[0])[2];
  const colorLabel = (c) => COLOR_NAME[c] || ("custom color " + c.toUpperCase());

  /* ---------- SVG geometry ---------- */
  const VIEWS_CAP = [["front", "Front"], ["right", "Right"], ["back", "Back"], ["left", "Left"], ["top", "Top"], ["under", "Under"]];
  const ROTATION = ["front", "right", "back", "left"];
  const pt = (cx, cy, r, a) => [(cx + r * Math.cos((a * Math.PI) / 180)).toFixed(1), (cy + r * Math.sin((a * Math.PI) / 180)).toFixed(1)];
  function wedge(cx, cy, r, a1, a2) { const p1 = pt(cx, cy, r, a1), p2 = pt(cx, cy, r, a2); return "M" + cx + "," + cy + " L" + p1 + " A" + r + "," + r + " 0 " + (a2 - a1 > 180 ? 1 : 0) + " 1 " + p2 + " Z"; }
  function ringSeg(cx, cy, r1, r2, a1, a2) {
    const o1 = pt(cx, cy, r2, a1), o2 = pt(cx, cy, r2, a2), i2 = pt(cx, cy, r1, a2), i1 = pt(cx, cy, r1, a1);
    return "M" + o1 + " A" + r2 + "," + r2 + " 0 0 1 " + o2 + " L" + i2 + " A" + r1 + "," + r1 + " 0 0 0 " + i1 + " Z";
  }
  const ring = (cx, cy, r1, r2) => "M" + (cx - r2) + "," + cy + " a" + r2 + "," + r2 + " 0 1 0 " + 2 * r2 + ",0 a" + r2 + "," + r2 + " 0 1 0 " + -2 * r2 + ",0 Z M" + (cx - r1) + "," + cy + " a" + r1 + "," + r1 + " 0 1 1 " + 2 * r1 + ",0 a" + r1 + "," + r1 + " 0 1 1 " + -2 * r1 + ",0 Z";

  /* Each view returns a list of layers: {z: zoneId|null, d, cls, extra} drawn in order. */
  function capFront(style, back) {
    const s = STYLES[style], L = [];
    const leftId = back ? "side-left" : "side-right", rightId = back ? "side-right" : "side-left";
    const cL = back ? "back-left" : "front-right", cR = back ? "back-right" : "front-left";
    if (back) L.push({ z: "brim-top", d: "M26,238 C80,214 320,214 374,238 C362,252 38,252 26,238 Z" });
    const crown = [];
    crown.push({ z: leftId, d: "M200,52 C110,54 62,122 70,232 L112,232 C104,140 130,62 200,52 Z" });
    crown.push({ z: rightId, d: "M200,52 C290,54 338,122 330,232 L288,232 C296,140 270,62 200,52 Z" });
    if (!back && s.oneFront) crown.push({ z: "front", d: "M200,52 C130,62 104,140 112,232 L288,232 C296,140 270,62 200,52 Z" });
    else {
      crown.push({ z: cL, d: "M200,52 C130,62 104,140 112,232 L200,232 Z" });
      crown.push({ z: cR, d: "M200,52 C270,62 296,140 288,232 L200,232 Z" });
    }
    if (back && s.closure !== "none") {
      crown.push({ z: null, d: "M156,233 C156,186 244,186 244,233 Z", cls: "hb-void" });
      if (s.closure === "snap") crown.push({ z: "strap", d: "M150,214 L250,214 L250,232 L150,232 Z", extra: '<g class="hb-deco" aria-hidden="true"><circle cx="170" cy="223" r="3.2"/><circle cx="186" cy="223" r="3.2"/><circle cx="202" cy="223" r="3.2"/><circle cx="218" cy="223" r="3.2"/><circle cx="234" cy="223" r="3.2"/></g>' });
      else crown.push({ z: "strap", d: "M148,220 L252,220 L252,230 L148,230 Z", extra: '<rect class="hb-buckle" x="214" y="216" width="16" height="18" rx="2" aria-hidden="true"/>' });
    }
    crown.push({ z: "button", d: "M190,52 a10,6 0 1 0 20,0 a10,6 0 1 0 -20,0 Z" });
    const eyes = s.oneFront && !back ? [] : [[160, 118], [240, 118]];
    L.push({ group: crown, crown: s.crown, base: 232, eyes, shade: "M70,232 C62,122 110,54 200,52 C290,54 338,122 330,232 Z" });
    if (!back) {
      L.push({ z: "brim-top", d: s.soft ? "M62,224 C130,206 270,206 338,224 C360,232 356,258 330,268 C270,290 130,290 70,268 C44,258 40,232 62,224 Z" : "M64,224 C130,206 270,206 336,224 C356,230 354,252 330,260 C270,280 130,280 70,260 C46,252 44,230 64,224 Z" });
      L.push({ z: "brim-under", d: s.soft ? "M70,268 C130,290 270,290 330,268 C326,282 296,302 200,304 C104,302 74,282 70,268 Z" : "M70,260 C130,280 270,280 330,260 C326,272 296,290 200,292 C104,290 74,272 70,260 Z" });
    }
    return L;
  }
  function capSide(style, side) {
    const s = STYLES[style], L = [], sfx = side;
    const crown = [
      { z: (s.oneFront ? "front" : "front-" + sfx), d: "M225,56 C150,56 104,120 110,230 L166,230 C162,150 186,90 225,56 Z" },
      { z: "side-" + sfx, d: "M225,56 C186,90 162,150 166,230 L282,230 C284,150 268,90 225,56 Z" },
      { z: "back-" + sfx, d: "M225,56 C268,90 284,150 282,230 L324,230 C332,124 300,58 225,56 Z" },
    ];
    if (s.closure !== "none") crown.push({ z: "strap", d: "M296,214 L326,210 L327,230 L298,231 Z" });
    crown.push({ z: "button", d: "M216,55 a9,5 0 1 0 18,0 a9,5 0 1 0 -18,0 Z" });
    L.push({ group: crown, crown: s.crown, base: 230, eyes: s.oneFront ? [[222, 120], [290, 128]] : [[170, 118], [222, 120], [290, 128]], shade: "M110,230 C104,120 150,56 225,56 C300,58 332,124 324,230 Z" });
    L.push({ z: "brim-top", d: s.soft ? "M128,222 C84,226 36,248 16,276 C24,280 34,280 44,276 C84,258 118,248 152,246 Z" : "M126,220 C86,220 40,238 18,262 C24,266 32,266 40,264 C80,252 115,244 150,242 Z" });
    L.push({ z: "brim-under", d: s.soft ? "M16,276 C24,280 34,280 44,276 C84,258 118,248 152,246 L152,254 C114,258 72,272 30,288 C20,288 13,283 16,276 Z" : "M18,262 C24,266 32,266 40,264 C80,252 115,244 150,242 L150,250 C112,252 70,262 30,274 C22,274 16,270 18,262 Z" });
    return L;
  }
  function capTop(style) {
    const s = STYLES[style], cx = 200, cy = 140, R = 105, L = [];
    L.push({ z: "brim-top", d: "M298.7,175.9 A105,105 0 0 1 101.3,175.9 C70,250 130,302 200,304 C270,302 330,250 298.7,175.9 Z" });
    const panels = s.oneFront
      ? [["front", 30, 150], ["side-right", 150, 210], ["back-right", 210, 270], ["back-left", 270, 330], ["side-left", 330, 390]]
      : [["front-left", 30, 90], ["front-right", 90, 150], ["side-right", 150, 210], ["back-right", 210, 270], ["back-left", 270, 330], ["side-left", 330, 390]];
    const group = panels.map(([z, a1, a2]) => ({ z, d: wedge(cx, cy, R, a1, a2) }));
    group.push({ z: "button", d: "M191,140 a9,9 0 1 0 18,0 a9,9 0 1 0 -18,0 Z" });
    const eyes = panels.filter((p) => !s.oneFront || p[0] !== "front").map(([, a1, a2]) => pt(cx, cy, 66, (a1 + a2) / 2).map(Number));
    L.push({ group, crown: 1, base: 0, eyes, shade: "M95,140 a105,105 0 1 0 210,0 a105,105 0 1 0 -210,0 Z", radial: true });
    return L;
  }
  function capUnder(style) {
    return [
      { z: null, d: ring(200, 130, 86, 100), cls: "hb-sweat" },
      { z: null, d: "M114,130 a86,86 0 1 0 172,0 a86,86 0 1 0 -172,0 Z", cls: "hb-void" },
      { z: "brim-under", d: "M298.7,165.9 A105,105 0 0 1 101.3,165.9 C70,240 130,300 200,302 C270,300 330,240 298.7,165.9 Z" },
    ];
  }
  function bucketFront(view) {
    const map = { front: ["crown-right", "crown-front", "crown-left"], back: ["crown-left", "crown-back", "crown-right"], left: ["crown-front", "crown-left", "crown-back"], right: ["crown-back", "crown-right", "crown-front"] }[view];
    const group = [
      { z: map[0], d: "M132,100 L154,94 L134,198 L104,198 Z" },
      { z: map[1], d: "M154,94 C185,88 215,88 246,94 L266,198 L134,198 Z" },
      { z: map[2], d: "M246,94 L268,100 L296,198 L266,198 Z" },
      { z: "crown-top", d: "M132,100 C150,78 250,78 268,100 C250,90 150,90 132,100 Z" },
      { z: "band", d: "M106,180 L294,180 L298,199 L102,199 Z" },
    ];
    return [
      { group, crown: 1, base: 0, eyes: [], shade: "M132,100 C150,78 250,78 268,100 L298,199 L102,199 Z" },
      { z: "brim-top", d: "M102,197 L298,197 C330,214 360,236 374,258 C300,288 100,288 26,258 C40,236 70,214 102,197 Z" },
      { z: "brim-under", d: "M26,258 C100,288 300,288 374,258 C370,268 300,300 200,300 C100,300 30,268 26,258 Z" },
    ];
  }
  function bucketTop() {
    const cx = 200, cy = 150;
    const group = [
      { z: "crown-front", d: ringSeg(cx, cy, 56, 82, 45, 135) }, { z: "crown-right", d: ringSeg(cx, cy, 56, 82, 135, 225) },
      { z: "crown-back", d: ringSeg(cx, cy, 56, 82, 225, 315) }, { z: "crown-left", d: ringSeg(cx, cy, 56, 82, 315, 405) },
      { z: "crown-top", d: "M144,150 a56,56 0 1 0 112,0 a56,56 0 1 0 -112,0 Z" },
    ];
    return [{ z: "brim-top", d: ring(cx, cy, 82, 148), evenodd: true }, { group, crown: 1, base: 0, eyes: [], shade: "M118,150 a82,82 0 1 0 164,0 a82,82 0 1 0 -164,0 Z", radial: true }];
  }
  function bucketUnder() {
    return [{ z: "brim-under", d: ring(200, 150, 82, 148), evenodd: true }, { z: null, d: "M118,150 a82,82 0 1 0 164,0 a82,82 0 1 0 -164,0 Z", cls: "hb-void" }, { z: null, d: ring(200, 150, 72, 82), cls: "hb-sweat" }];
  }
  function layersFor(style, v) {
    if (STYLES[style].bucket) {
      if (v === "top") return { layers: bucketTop() };
      if (v === "under") return { layers: bucketUnder() };
      return { layers: bucketFront(v), mirror: false };
    }
    if (v === "front") return { layers: capFront(style, false) };
    if (v === "back") return { layers: capFront(style, true) };
    if (v === "left") return { layers: capSide(style, "left") };
    if (v === "right") return { layers: capSide(style, "right"), mirror: true };
    if (v === "top") return { layers: capTop(style) };
    return { layers: capUnder(style) };
  }

  /* patterns: one light-ink and one dark-ink copy of each theme */
  function patternDefs() {
    const motifs = {
      fractal: { w: 44, h: 38, d: "M22,2 L42,36 L2,36 Z M22,36 L12,19 L32,19 Z M12,19 L7,27.5 L17,27.5 Z M32,19 L27,27.5 L37,27.5 Z M22,2 L17,10.5 L27,10.5 Z" },
      mandala: { w: 48, h: 48, d: "M24,4 a20,20 0 1 0 0.01,0 Z M24,12 a12,12 0 1 0 0.01,0 Z M24,4 Q30,18 24,24 Q18,18 24,4 Z M44,24 Q30,30 24,24 Q30,18 44,24 Z M24,44 Q18,30 24,24 Q30,30 24,44 Z M4,24 Q18,18 24,24 Q18,30 4,24 Z" },
      cosmic: { w: 70, h: 70, d: "M10,12 l1.2,3 3,1.2 -3,1.2 -1.2,3 -1.2,-3 -3,-1.2 3,-1.2 Z M52,40 l1.6,4 4,1.6 -4,1.6 -1.6,4 -1.6,-4 -4,-1.6 4,-1.6 Z M30,30 a10,4 -20 1 0 0.1,0 Z M30,30 a3,3 0 1 0 0.1,0 Z M60,10 a1.4,1.4 0 1 0 0.1,0 Z M20,58 a1.6,1.6 0 1 0 0.1,0 Z M42,62 a1,1 0 1 0 0.1,0 Z M66,56 a1,1 0 1 0 0.1,0 Z", dots: true },
      sacred: { w: 32, h: 27.7, d: "M16,1.85 a12,12 0 1 0 0.01,0 Z M0,1.85 a12,12 0 1 0 0.01,0 Z M32,1.85 a12,12 0 1 0 0.01,0 Z M8,15.7 a12,12 0 1 0 0.01,0 Z M24,15.7 a12,12 0 1 0 0.01,0 Z" },
      floral: { w: 46, h: 46, d: "M16,10 c4,-8 12,0 4,6 c8,-2 8,10 -1,7 c4,7 -8,9 -7,1 c-6,6 -12,-4 -4,-7 c-9,-3 -3,-12 4,-7 c-2,-8 9,-8 4,0 Z M16,16 a3,3 0 1 0 0.1,0 Z M30,30 c2,-6 10,-6 10,0 c0,3 -4,4 -4,4 l0,8 l-2,0 l0,-8 c0,0 -4,-1 -4,-4 Z" },
      portrait: { w: 64, h: 64, d: "M32,10 c9,0 14,8 13,16 c-1,7 -6,12 -13,12 c-7,0 -12,-5 -13,-12 c-1,-8 4,-16 13,-16 Z M10,62 c2,-14 12,-20 22,-20 c10,0 20,6 22,20" },
      lettering: { w: 60, h: 24, d: "M2,14 c4,-10 8,-10 8,0 c0,6 4,6 6,0 c2,-6 6,-6 6,0 c0,4 3,6 6,0 l2,-8 l0,10 c2,-4 6,-4 6,0 c1,4 5,4 6,0 c2,-6 6,-6 6,2 c0,4 4,4 8,-4" },
      custom: { w: 40, h: 40, d: "M20,8 l3,9 9,3 -9,3 -3,9 -3,-9 -9,-3 9,-3 Z M34,34 l1,3 3,1 -3,1 -1,3 -1,-3 -3,-1 3,-1 Z" },
    };
    let out = "";
    Object.entries(motifs).forEach(([k, m]) => {
      [["l", "rgba(255,248,230,.72)"], ["d", "rgba(10,8,20,.55)"]].forEach(([tone, ink]) => {
        out += '<pattern id="hbp-' + k + "-" + tone + '" width="' + m.w + '" height="' + m.h + '" patternUnits="userSpaceOnUse"' + (k === "fractal" || k === "sacred" ? ' patternTransform="rotate(12)"' : "") + '><path d="' + m.d + '" fill="' + (m.dots ? ink : "none") + '" fill-opacity="' + (m.dots ? ".35" : "0") + '" stroke="' + ink + '" stroke-width="1.3" stroke-linejoin="round"/></pattern>';
      });
    });
    out += '<pattern id="hbp-mesh" width="7" height="6" patternUnits="userSpaceOnUse"><circle cx="3.5" cy="3" r="1.6" fill="rgba(0,0,0,.45)"/></pattern>';
    out += '<linearGradient id="hbg-rainbow" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d7261e"/><stop offset=".2" stop-color="#f2791f"/><stop offset=".38" stop-color="#f6d02f"/><stop offset=".55" stop-color="#9bd13b"/><stop offset=".72" stop-color="#1f6fe0"/><stop offset=".88" stop-color="#7b3fbf"/><stop offset="1" stop-color="#d6338f"/></linearGradient>';
    out += '<linearGradient id="hbg-shade" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".38"/><stop offset=".35" stop-color="#fff" stop-opacity=".10"/><stop offset=".55" stop-color="#fff" stop-opacity=".04"/><stop offset="1" stop-color="#000" stop-opacity=".42"/></linearGradient>';
    out += '<radialGradient id="hbg-radial" cx=".42" cy=".38" r=".7"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity=".4"/></radialGradient>';
    return out;
  }
  const DEFS = patternDefs();

  function zoneFill(id) {
    const p = state.zones[id];
    if (!p) return blankHex();
    return p.c === "rainbow" ? "url(#hbg-rainbow)" : p.c;
  }
  function overlayFor(id) {
    const p = state.zones[id];
    if (!p || p.t === "solid") return "none";
    return "url(#hbp-" + p.t + "-" + (lum(p.c) > 0.55 ? "d" : "l") + ")";
  }
  function zoneMarkup(layer, interactive) {
    const id = layer.z;
    const fr = layer.evenodd ? ' fill-rule="evenodd"' : "";
    if (!id) return '<path class="' + (layer.cls || "") + '" d="' + layer.d + '"' + fr + ' aria-hidden="true"/>';
    const painted = !!state.zones[id], sel = interactive && selection.has(id);
    const label = ZONE_LABEL[id] + (painted ? ", painted " + colorLabel(state.zones[id].c) + ", " + THEME[state.zones[id].t][1] : ", unpainted");
    const a11y = interactive ? ' tabindex="0" role="button" aria-pressed="' + sel + '" aria-label="' + esc(label) + '"' : "";
    return '<g class="hb-zone' + (sel ? " is-selected" : "") + (painted ? " is-painted" : "") + '" data-zone="' + id + '"' + a11y + '>' +
      '<path class="hb-base" d="' + layer.d + '" fill="' + zoneFill(id) + '"' + fr + '/>' +
      '<path class="hb-pat" d="' + layer.d + '" fill="' + overlayFor(id) + '"' + fr + '/>' +
      (isMesh(state.style, id) ? '<path class="hb-mesh" d="' + layer.d + '" fill="url(#hbp-mesh)"/>' : "") +
      '<path class="hb-outline" d="' + layer.d + '" fill="none"' + fr + '/>' + (layer.extra || "") + "</g>";
  }
  function svgFor(v, interactive) {
    const { layers, mirror } = layersFor(state.style, v);
    let body = "";
    layers.forEach((layer) => {
      if (layer.group) {
        const sy = layer.crown, ty = layer.base * (1 - sy);
        body += '<g transform="translate(0,' + ty.toFixed(1) + ") scale(1," + sy + ')">';
        layer.group.forEach((g) => { body += zoneMarkup(g, interactive); });
        body += '<path class="hb-shade" d="' + layer.shade + '" fill="url(#' + (layer.radial ? "hbg-radial" : "hbg-shade") + ')" aria-hidden="true"/>';
        layer.eyes.forEach(([x, y]) => { body += '<circle class="hb-eyelet" cx="' + x + '" cy="' + y + '" r="3.4" aria-hidden="true"/>'; });
        body += "</g>";
      } else body += zoneMarkup(layer, interactive);
    });
    if (mirror) body = '<g transform="translate(400,0) scale(-1,1)">' + body + "</g>";
    const title = STYLES[state.style].label + " hat, " + v + " view";
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 320" class="hb-svg" role="group" aria-label="' + esc(title) + '"><defs>' + DEFS + "</defs>" +
      '<ellipse class="hb-floor" cx="200" cy="306" rx="170" ry="10" aria-hidden="true"/>' + body + "</svg>";
  }

  /* ---------- rendering ---------- */
  const stage = $("#hb-svg-wrap");
  function renderStage(keepFocusZone) {
    stage.innerHTML = svgFor(view, true);
    stage.setAttribute("data-view", view);
    $$("[data-view-btn]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.viewBtn === view)));
    $("#hb-view-name").textContent = VIEWS_CAP.find((x) => x[0] === view)[1] + " view";
    if (keepFocusZone) { const z = stage.querySelector('[data-zone="' + keepFocusZone + '"]'); if (z) z.focus({ preventScroll: true }); }
    renderSelectionInfo();
  }
  function renderZoneList() {
    const ids = zonesFor(state.style);
    $("#hb-zone-list").innerHTML = ids.map((id) => {
      const p = state.zones[id];
      const sw = p ? '<span class="hb-chip-sw" style="background:' + (p.c === "rainbow" ? "linear-gradient(135deg,#d7261e,#f6d02f,#9bd13b,#1f6fe0,#7b3fbf)" : p.c) + '"></span>' : '<span class="hb-chip-sw is-empty"></span>';
      return '<label class="hb-chip' + (selection.has(id) ? " is-on" : "") + '"><input type="checkbox" value="' + id + '"' + (selection.has(id) ? " checked" : "") + ">" + sw +
        '<span class="hb-chip-text"><span>' + ZONE_LABEL[id] + "</span><small>" + (p ? esc(colorLabel(p.c)) + " · " + THEME[p.t][1] : isMesh(state.style, id) ? "Mesh, bold color works best" : "Unpainted") + "</small></span></label>";
    }).join("");
  }
  function renderSelectionInfo() {
    const n = selection.size;
    const names = Array.from(selection).map((id) => ZONE_LABEL[id]);
    $("#hb-sel-info").innerHTML = n ? "<strong>" + n + " selected:</strong> " + esc(names.join(", ")) : "Tap a panel on the hat (or pick from the list) to start painting it.";
    $("#hb-paint-target").textContent = n ? names.join(", ") : "nothing selected yet";
    root.classList.toggle("has-selection", n > 0);
    const first = n ? state.zones[Array.from(selection)[0]] : null;
    $$("#hb-colors [data-color]").forEach((b) => b.setAttribute("aria-pressed", String(!!first && first.c === b.dataset.color)));
    $$("#hb-themes [data-theme]").forEach((b) => b.setAttribute("aria-pressed", String(!!first && first.t === b.dataset.theme)));
  }
  function renderSizes() {
    const sel = $("#hb-size");
    const s = STYLES[state.style];
    const list = s.bucket ? SIZES.bucket : state.style === "fitted" ? SIZES.fitted : SIZES.adjustable;
    sel.innerHTML = (state.style === "fitted" ? '<option value="">Choose a fitted size</option>' : "") + list.map(([label]) => '<option' + (label === state.size ? " selected" : "") + ">" + esc(label) + "</option>").join("");
    if (!list.some(([l]) => l === state.size)) state.size = sel.value;
    $("#hb-size-help").textContent = state.style === "fitted" ? "Wrap a soft tape measure around your head about an inch above your eyebrows. Not sure? Pick “Not sure yet” and we’ll sort it out together." : s.bucket ? "Bucket hats come in two sizes. Tell me your head measurement in the notes if you know it." : "Adjustable caps fit most adults. Choose Youth for little heads.";
  }
  function renderSummary() {
    const s = STYLES[state.style];
    const blank = BLANKS.find((b) => b[0] === state.blank);
    const ids = zonesFor(state.style).filter((id) => state.zones[id]);
    const rows = [
      ["Hat", s.label + " · " + (state.source === "own" ? "I'll mail you my own hat (closest color: " + blank[1] + ")" : blank[1] + " blank, sourced by William")],
      ["Size", state.size || "Not chosen yet"],
    ];
    const html = '<dl class="hb-sum-dl">' + rows.map(([k, v]) => "<div><dt>" + k + "</dt><dd>" + esc(v) + "</dd></div>").join("") + "</dl>" +
      (ids.length ? '<ul class="hb-sum-zones">' + ids.map((id) => { const p = state.zones[id]; return '<li><span class="hb-chip-sw" style="background:' + (p.c === "rainbow" ? "linear-gradient(135deg,#d7261e,#f6d02f,#9bd13b,#1f6fe0,#7b3fbf)" : p.c) + '"></span><span><strong>' + ZONE_LABEL[id] + "</strong> " + esc(colorLabel(p.c)) + " · " + THEME[p.t][1] + "</span></li>"; }).join("") + "</ul>"
        : '<p class="hb-sum-empty">No panels painted yet.</p>');
    $$("[data-summary]").forEach((el) => { el.innerHTML = html; });
    $("#hb-sum-count").textContent = ids.length ? ids.length + (ids.length === 1 ? " panel" : " panels") + " painted" : "Not painted yet";
    const big = $("#hb-review-views");
    if (big && step === 4) big.innerHTML = (s.bucket ? ["front", "left", "top", "under"] : ["front", "left", "back", "top"]).map((v) => '<figure>' + svgFor(v, false) + "<figcaption>" + v + "</figcaption></figure>").join("");
  }
  function stepDone(n) {
    if (n === 1) return !!state.style && !!state.size;
    if (n === 2) return Object.keys(state.zones).length > 0;
    if (n === 3) return $("#hb-idea").value.trim().length > 0;
    if (n === 4) return $("#hb-name").value.trim() && $("#hb-email").validity.valid && $("#hb-email").value.trim();
    return false;
  }
  function renderProgress() {
    $$(".hb-progress [data-step-btn]").forEach((b) => {
      const n = +b.dataset.stepBtn;
      b.classList.toggle("is-current", n === step);
      b.classList.toggle("is-done", !!stepDone(n));
      if (n === step) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current");
      b.querySelector(".hb-step-state").textContent = n === step ? "(current step)" : stepDone(n) ? "(done)" : "(not done yet)";
    });
    const pct = ((step - 1) / 3) * 100;
    $(".hb-progress-fill").style.width = pct + "%";
  }
  function renderAll() { renderStage(); renderZoneList(); renderSummary(); renderProgress(); save(); }
  function goStep(n, focus) {
    step = Math.max(1, Math.min(4, n));
    $$("[data-step]").forEach((f) => { f.hidden = +f.dataset.step !== step; });
    root.setAttribute("data-current-step", step);
    if (step === 2 && view === "top" && false) view = "front";
    renderSummary(); renderProgress();
    if (focus !== false) {
      const h = $('[data-step="' + step + '"] .hb-step-title');
      if (h) { h.focus({ preventScroll: true }); }
      const top = $(".hb-progress").getBoundingClientRect().top + window.scrollY - 90;
      if (window.scrollY > top) window.scrollTo({ top, behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
    announce("Step " + step + " of 4: " + $('[data-step="' + step + '"] .hb-step-title').textContent);
  }

  /* ---------- interactions ---------- */
  function toggleZone(id, fromKeyboard) {
    if (selection.has(id)) selection.delete(id); else selection.add(id);
    renderStage(fromKeyboard ? id : null); renderZoneList();
    announce(ZONE_LABEL[id] + (selection.has(id) ? " selected. " : " deselected. ") + selection.size + " selected.");
    if (step !== 2) goStep(2, false);
  }
  stage.addEventListener("click", (e) => { const g = e.target.closest("[data-zone]"); if (g) toggleZone(g.dataset.zone, false); });
  stage.addEventListener("keydown", (e) => {
    const g = e.target.closest("[data-zone]");
    if (g && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggleZone(g.dataset.zone, true); }
    else if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); rotate(e.key === "ArrowRight" ? 1 : -1, true); }
  });
  function rotate(dir, keepFocus) {
    const i = ROTATION.indexOf(view);
    view = ROTATION[((i < 0 ? 0 : i) + dir + 4) % 4];
    renderStage();
    if (keepFocus) { const first = stage.querySelector("[data-zone]"); if (first) first.focus({ preventScroll: true }); }
    announce(VIEWS_CAP.find((x) => x[0] === view)[1] + " view");
  }
  $$("[data-rotate]").forEach((b) => b.addEventListener("click", () => rotate(+b.dataset.rotate)));
  $$("[data-view-btn]").forEach((b) => b.addEventListener("click", () => { view = b.dataset.viewBtn; renderStage(); announce(b.textContent.trim() + " view"); }));
  /* swipe to rotate */
  let sx = null;
  stage.addEventListener("pointerdown", (e) => { sx = e.clientX; });
  stage.addEventListener("pointerup", (e) => { if (sx !== null && Math.abs(e.clientX - sx) > 50 && ROTATION.includes(view)) rotate(e.clientX < sx ? 1 : -1); sx = null; });

  $("#hb-zone-list").addEventListener("change", (e) => {
    const id = e.target.value;
    if (e.target.checked) selection.add(id); else selection.delete(id);
    renderStage(); renderZoneList();
    const box = $('#hb-zone-list input[value="' + id + '"]'); if (box) box.focus();
    announce(ZONE_LABEL[id] + (selection.has(id) ? " selected." : " deselected."));
  });
  $("#hb-select-all").addEventListener("click", () => { zonesFor(state.style).forEach((id) => selection.add(id)); renderStage(); renderZoneList(); announce("All " + selection.size + " panels selected."); });
  $("#hb-select-crown").addEventListener("click", () => { selection = new Set(zonesFor(state.style).filter((id) => /^(front|side|back|crown)/.test(id))); renderStage(); renderZoneList(); announce("Crown panels selected."); });
  $("#hb-select-none").addEventListener("click", () => { selection.clear(); renderStage(); renderZoneList(); announce("Selection cleared."); });

  function paint(patch, label) {
    if (!selection.size) { announce("Select a panel first: tap the hat or pick one from the list."); $("#hb-sel-info").classList.add("is-nudge"); setTimeout(() => $("#hb-sel-info").classList.remove("is-nudge"), 900); return; }
    selection.forEach((id) => {
      const cur = state.zones[id] || { c: patch.c || "#c9a24a", t: "solid" };
      state.zones[id] = { c: patch.c || cur.c, t: patch.t || cur.t };
    });
    renderAll();
    announce(label + " applied to " + Array.from(selection).map((id) => ZONE_LABEL[id]).join(", ") + ".");
  }
  $("#hb-colors").innerHTML = COLORS.map(([name, c]) => '<button type="button" class="hb-swatch' + (c === "rainbow" ? " is-rainbow" : "") + '" data-color="' + c + '" aria-pressed="false" style="--sw:' + (c === "rainbow" ? "transparent" : c) + '"><span class="hb-swatch-dot" aria-hidden="true"></span><span class="hb-swatch-name">' + name + "</span></button>").join("");
  $("#hb-colors").addEventListener("click", (e) => { const b = e.target.closest("[data-color]"); if (b) paint({ c: b.dataset.color }, COLOR_NAME[b.dataset.color]); });
  $("#hb-custom-color").addEventListener("change", (e) => paint({ c: e.target.value.toLowerCase() }, "Custom color " + e.target.value.toUpperCase()));
  $("#hb-themes").innerHTML = THEMES.map(([id, name, d]) => '<button type="button" class="hb-theme" data-theme="' + id + '" aria-pressed="false"><svg viewBox="0 0 60 44" aria-hidden="true"><defs>' + "" + '</defs><rect width="60" height="44" rx="8" fill="#1b1730"/><rect width="60" height="44" rx="8" fill="' + (id === "solid" ? "#c9a24a" : "url(#hbt-" + id + ")") + '"/></svg><span class="hb-theme-name">' + name + '</span><span class="hb-theme-desc">' + d + "</span></button>").join("");
  /* theme thumbnails reuse the light-ink patterns from a hidden svg */
  const thumbDefs = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  thumbDefs.setAttribute("width", "0"); thumbDefs.setAttribute("height", "0"); thumbDefs.setAttribute("aria-hidden", "true"); thumbDefs.style.position = "absolute";
  thumbDefs.innerHTML = "<defs>" + DEFS.replace(/id="hbp-([a-z]+)-l"/g, 'id="hbt-$1"').replace(/id="hbp-([a-z]+)-d"/g, 'id="hbx-$1"').replace(/id="hbg-/g, 'id="hbt-g-').replace(/id="hbp-mesh"/, 'id="hbt-mesh"') + "</defs>";
  document.body.appendChild(thumbDefs);
  $("#hb-themes").addEventListener("click", (e) => { const b = e.target.closest("[data-theme]"); if (b) paint({ t: b.dataset.theme }, THEME[b.dataset.theme][1]); });
  $("#hb-erase").addEventListener("click", () => {
    if (!selection.size) { announce("Select a panel first."); return; }
    selection.forEach((id) => delete state.zones[id]); renderAll(); announce("Paint removed from the selected panels.");
  });

  /* step 1 controls */
  $("#hb-styles").innerHTML = Object.entries(STYLES).map(([id, s]) => '<label class="hb-card"><input type="radio" name="x_style" value="' + id + '" data-builder' + (id === state.style ? " checked" : "") + '><span class="hb-card-art" aria-hidden="true">' + miniHat(id) + '</span><span class="hb-card-name">' + s.label + '</span><span class="hb-card-desc">' + s.blurb + "</span></label>").join("");
  function miniHat(id) {
    if (id === "bucket") return '<svg viewBox="0 0 80 50"><path d="M26,10 L54,10 L60,32 L20,32 Z" fill="currentColor" opacity=".85"/><path d="M20,31 L60,31 C68,35 74,40 78,45 C55,50 25,50 2,45 C6,40 12,35 20,31 Z" fill="currentColor"/></svg>';
    const low = id === "dad" ? 6 : 0;
    return '<svg viewBox="0 0 80 50"><path d="M12,' + (36) + ' C12,' + (14 + low) + ' 26,' + (4 + low) + ' 40,' + (4 + low) + ' C54,' + (4 + low) + ' 68,' + (14 + low) + ' 68,36 Z" fill="currentColor" opacity=".85"/>' + (id === "trucker" ? '<path d="M40,' + (4 + low) + ' C54,' + (4 + low) + ' 68,14 68,36 L52,36 C52,22 47,12 40,' + (4 + low) + ' Z" fill="url(#hbt-mesh)" />' : "") + '<path d="M6,35 C24,31 56,31 74,35 C76,40 70,44 62,45 C46,48 34,48 18,45 C10,44 4,40 6,35 Z" fill="currentColor"/></svg>';
  }
  $("#hb-styles").addEventListener("change", (e) => {
    if (e.target.name !== "x_style") return;
    const old = state.style; state.style = e.target.value;
    const z = {};
    Object.entries(state.zones).forEach(([id, p]) => { const n = mapZone(id, state.style); if (n && !z[n]) z[n] = p; });
    state.zones = z; selection = new Set(Array.from(selection).map((id) => mapZone(id, state.style)).filter(Boolean));
    if (STYLES[state.style].bucket !== STYLES[old].bucket && !["front", "left", "right", "back", "top", "under"].includes(view)) view = "front";
    renderSizes(); renderAll(); announce(STYLES[state.style].label + " chosen.");
  });
  $("#hb-blanks").innerHTML = BLANKS.map(([id, name, hex]) => '<label class="hb-swatch hb-blank"><input type="radio" name="x_blank" value="' + id + '" data-builder' + (id === state.blank ? " checked" : "") + '><span class="hb-swatch-dot" style="--sw:' + hex + '" aria-hidden="true"></span><span class="hb-swatch-name">' + name + "</span></label>").join("");
  $("#hb-blanks").addEventListener("change", (e) => { state.blank = e.target.value; renderAll(); });
  $$('input[name="x_source"]').forEach((r) => r.addEventListener("change", () => { state.source = r.value; renderSummary(); save(); }));
  $("#hb-size").addEventListener("change", (e) => { state.size = e.target.value; renderSummary(); renderProgress(); save(); });

  /* presets / inspiration */
  const PRESETS = {
    cosmic: { label: "Cosmic Crown", z: { "front-left": ["#3b2a8f", "cosmic"], "front-right": ["#3b2a8f", "cosmic"], "side-left": ["#121212", "cosmic"], "side-right": ["#121212", "cosmic"], "back-left": ["#7b3fbf", "cosmic"], "back-right": ["#7b3fbf", "cosmic"], "brim-top": ["#c9a24a", "mandala"], "brim-under": ["#7b3fbf", "fractal"], button: ["#c9a24a", "solid"] } },
    fractal: { label: "Fractal Bloom", z: { "front-left": ["#d6338f", "fractal"], "front-right": ["#d6338f", "fractal"], "side-left": ["#20b2aa", "fractal"], "side-right": ["#20b2aa", "fractal"], "back-left": ["#7b3fbf", "fractal"], "back-right": ["#7b3fbf", "fractal"], "brim-top": ["#9bd13b", "floral"], "brim-under": ["#121212", "sacred"] } },
    mandala: { label: "Mandala Sun", z: { "front-left": ["#c9a24a", "mandala"], "front-right": ["#c9a24a", "mandala"], "brim-top": ["#f2791f", "sacred"], "brim-under": ["#d7261e", "mandala"], button: ["#f6d02f", "solid"] } },
    rainbow: { label: "Festival Rainbow", z: { "front-left": ["rainbow", "lettering"], "front-right": ["rainbow", "lettering"], "brim-top": ["#121212", "cosmic"], "brim-under": ["rainbow", "fractal"], "side-left": ["#121212", "solid"], "side-right": ["#121212", "solid"] } },
  };
  function applyPreset(key) {
    const z = {};
    Object.entries(PRESETS[key].z).forEach(([id, [c, t]]) => { const n = mapZone(id, state.style); if (n && !z[n]) z[n] = { c, t }; });
    state.zones = z; selection.clear(); renderAll(); announce(PRESETS[key].label + " loaded. Make it yours: select any panel to change it.");
  }
  $$("[data-preset]").forEach((b) => b.addEventListener("click", () => applyPreset(b.dataset.preset)));
  $("#hb-surprise").addEventListener("click", () => {
    const palettes = [["#3b2a8f", "#c9a24a", "#20b2aa"], ["#d6338f", "#f6d02f", "#1f6fe0"], ["#2f7a3d", "#9bd13b", "#c9a24a"], ["#121212", "#d7261e", "#f2791f"], ["#7b3fbf", "#f3a6c0", "#20b2aa"]];
    const pal = palettes[Math.floor(Math.random() * palettes.length)];
    const themes = ["fractal", "mandala", "cosmic", "sacred", "floral", "solid"];
    const ids = zonesFor(state.style);
    state.zones = {};
    ids.forEach((id) => { if (Math.random() < 0.75) state.zones[id] = { c: pal[Math.floor(Math.random() * pal.length)], t: themes[Math.floor(Math.random() * themes.length)] }; });
    if (!Object.keys(state.zones).length) state.zones[ids[0]] = { c: pal[0], t: "fractal" };
    selection.clear(); renderAll(); announce("Surprise design loaded.");
  });
  $("#hb-reset").addEventListener("click", () => { state.zones = {}; selection.clear(); renderAll(); announce("Paint cleared. Blank hat."); });

  /* share / copy link */
  $("#hb-share").addEventListener("click", async () => {
    const url = designLink();
    history.replaceState(null, "", "#design=" + encode(state));
    try {
      if (navigator.share && matchMedia("(pointer: coarse)").matches) { await navigator.share({ title: "My hat design, The Organic Mechanic", url }); return; }
      await navigator.clipboard.writeText(url); announce("Design link copied."); flash("#hb-share", "Link copied ✓");
    } catch (e) { prompt("Copy your design link:", url); }
  });
  function flash(sel, text) { const b = $(sel), t = b.textContent; b.textContent = text; setTimeout(() => { b.textContent = t; }, 1800); }

  /* step nav */
  $$("[data-step-btn]").forEach((b) => b.addEventListener("click", () => goStep(+b.dataset.stepBtn)));
  $$("[data-next]").forEach((b) => b.addEventListener("click", () => {
    if (step === 1 && !state.size) { $("#hb-size").focus(); $("#hb-size").reportValidity && $("#hb-size").setCustomValidity("Choose a size first (or “Not sure yet”)."); $("#hb-size").reportValidity(); $("#hb-size").setCustomValidity(""); return; }
    goStep(step + 1);
  }));
  $$("[data-prev]").forEach((b) => b.addEventListener("click", () => goStep(step - 1)));
  root.addEventListener("input", (e) => {
    if (!e.target.matches("#hb-idea, #hb-name, #hb-email")) return;
    renderProgress();
    const st = $("#hb-status");
    if (!st.hidden && [1, 2, 3, 4].every(stepDone)) { st.hidden = true; st.textContent = ""; }
  });

  /* reference files: size check (FormSubmit emails up to 10 MB in total) */
  const files = $("#hb-files");
  const MAX = 9.5 * 1024 * 1024;
  files.addEventListener("change", () => {
    const list = Array.from(files.files || []);
    const total = list.reduce((a, f) => a + f.size, 0);
    const out = $("#hb-files-list");
    if (total > MAX) { files.value = ""; out.innerHTML = '<span class="hb-warn">Those photos add up to ' + (total / 1048576).toFixed(1) + " MB. Please keep the total under 9 MB, or paste a link to them below.</span>"; return; }
    out.innerHTML = list.map((f) => "<span>" + esc(f.name) + " · " + (f.size / 1048576).toFixed(1) + " MB</span>").join("");
  });

  /* ---------- snapshot PNG of the design ---------- */
  function snapshot() {
    return new Promise((resolve) => {
      try {
        const views = STYLES[state.style].bucket ? ["front", "left", "top", "under"] : ["front", "left", "back", "top"];
        const W = 1200, H = 960, c = document.createElement("canvas"); c.width = W; c.height = H;
        const ctx = c.getContext("2d"); ctx.fillStyle = "#0d0b14"; ctx.fillRect(0, 0, W, H);
        let done = 0;
        views.forEach((v, i) => {
          const img = new Image();
          img.onload = () => { ctx.drawImage(img, (i % 2) * 600, Math.floor(i / 2) * 460 + 40, 600, 480); if (++done === views.length) finish(); };
          img.onerror = () => { if (++done === views.length) finish(); };
          img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgFor(v, false).replace(/<svg /, '<svg width="800" height="640" '));
        });
        const finish = () => {
          ctx.fillStyle = "#c9a24a"; ctx.font = "28px Georgia, serif"; ctx.fillText("Hat design · " + STYLES[state.style].label + " · The Organic Mechanic", 30, 40);
          c.toBlob((b) => resolve(b), "image/png");
        };
      } catch (e) { resolve(null); }
    });
  }

  /* ---------- submit ---------- */
  const form = $("#hb-form");
  function summaryText() {
    const s = STYLES[state.style], blank = BLANKS.find((b) => b[0] === state.blank)[1];
    const lines = ["Hat style: " + s.label, "Hat: " + (state.source === "own" ? "Customer will mail their own hat (closest color " + blank + ")" : blank + " blank, William sources it"), "Size: " + (state.size || "(not chosen)"), "", "Painted panels:"];
    const ids = zonesFor(state.style).filter((id) => state.zones[id]);
    ids.forEach((id) => lines.push("- " + ZONE_LABEL[id] + ": " + colorLabel(state.zones[id].c) + ", " + THEME[state.zones[id].t][1]));
    if (!ids.length) lines.push("- (none chosen)");
    return lines.join("\n");
  }
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    for (let n = 1; n <= 4; n++) {
      if (!stepDone(n)) {
        goStep(n);
        const msg = { 1: "Pick a size for your hat first.", 2: "Paint at least one panel so I can see your vision (even one color is fine).", 3: "Tell me a little about your idea first.", 4: "Add your name and a valid email so I can send your quote." }[n];
        const st = $("#hb-status"); st.hidden = false; st.className = "hb-status is-warn"; st.textContent = msg;
        if (n === 3) $("#hb-idea").focus(); if (n === 4) (!$("#hb-name").value.trim() ? $("#hb-name") : $("#hb-email")).focus();
        if (n === 4 || n === 3) $('[data-step="4"]').prepend(st);
        announce(msg); return;
      }
    }
    if ((form.elements._honey.value || "") !== "") return;
    const btn = $("#hb-submit"); btn.disabled = true; btn.classList.add("is-sending");
    const name = $("#hb-name").value.trim();
    form.elements._subject.value = "Hat commission request: " + name + " (" + STYLES[state.style].label + ")";
    form.elements["Design summary"].value = summaryText();
    form.elements["Design link"].value = designLink();
    form.elements._next.value = location.origin + location.pathname + "?sent=1";
    form.elements._replyto.value = $("#hb-email").value.trim();
    save();
    try {
      const blob = await snapshot();
      if (blob && window.DataTransfer) {
        const dt = new DataTransfer(); dt.items.add(new File([blob], "hat-design.png", { type: "image/png" }));
        form.elements.design_preview.files = dt.files;
      }
    } catch (err) {}
    $$("[data-builder]", form).forEach((el) => { el.disabled = true; });
    if (!files.files || !files.files.length) files.disabled = true;
    HTMLFormElement.prototype.submit.call(form);
  });

  /* ---------- boot ---------- */
  const fromHash = location.hash.startsWith("#design=") ? decode(location.hash.slice(8)) : null;
  let fromStore = null; try { const s = localStorage.getItem(STORE_KEY); if (s) fromStore = decode(s); } catch (e) {}
  if (fromHash) state = fromHash; else if (fromStore) state = fromStore;
  const radio = $('input[name="x_style"][value="' + state.style + '"]'); if (radio) radio.checked = true;
  const bl = $('input[name="x_blank"][value="' + state.blank + '"]'); if (bl) bl.checked = true;
  const so = $('input[name="x_source"][value="' + state.source + '"]'); if (so) so.checked = true;
  renderSizes();
  const params = new URLSearchParams(location.search);
  const startStep = Math.max(1, Math.min(4, parseInt(params.get("step") || "", 10) || (fromHash ? 2 : 1)));
  if (params.get("view") && VIEWS_CAP.some((v) => v[0] === params.get("view"))) view = params.get("view");
  if (params.get("select")) params.get("select").split(",").forEach((id) => { if (zonesFor(state.style).includes(id)) selection.add(id); });
  renderAll();
  goStep(startStep, false);
  if (params.get("sent") === "1") {
    const ok = $("#hb-sent"); ok.hidden = false; root.classList.add("is-sent");
    ok.scrollIntoView({ block: "center" });
  }
  root.classList.add("is-ready");
})();
