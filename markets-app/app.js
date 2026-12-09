// Markets Brief: renders briefs/<id>.json produced by the scheduled cloud runs.
const $ = (id) => document.getElementById(id);
const GROUPS = ["Equities", "Rates", "FX", "Commodities", "Crypto"];
let current = null;
let activeGroup = "Equities";

// ---------- safe text helpers ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const safeUrl = (u) => (/^https?:\/\//i.test(String(u || "")) ? String(u) : null);
// Minimal markdown: **bold** and [text](https://url). Everything else is escaped.
function md(s) {
  let out = esc(s);
  out = out.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_, t, u) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`);
  return out;
}
const cls = (x) => (x == null ? "flat" : x > 0 ? "up" : x < 0 ? "down" : "flat");
const fmtPct = (x) => (x == null ? "" : `${x > 0 ? "+" : ""}${Number(x).toFixed(2)}%`);
function fmtLevel(m) {
  if (m.level == null) return null;
  const n = Number(m.level);
  const dp = m.decimals ?? (m.group === "FX" ? 4 : n >= 1000 ? 2 : 2);
  const s = n.toLocaleString("en-GB", { minimumFractionDigits: dp, maximumFractionDigits: dp });
  return (m.prefix || "") + s + (m.unit || "");
}

// ---------- rendering ----------
function renderHero(b) {
  $("hero").innerHTML = `
    <div class="kicker">Most important</div>
    <h1>${esc(b.lead?.title || b.headline)}</h1>
    <p>${md(b.lead?.body || "")}</p>`;
}

function renderTabs(b) {
  const present = GROUPS.filter((g) => b.markets?.some((m) => m.group === g));
  if (!present.includes(activeGroup)) activeGroup = present[0];
  $("groupTabs").innerHTML = present
    .map((g) => `<button class="tab ${g === activeGroup ? "active" : ""}" data-g="${g}">${g}</button>`)
    .join("");
  $("groupTabs").querySelectorAll(".tab").forEach((t) =>
    t.addEventListener("click", () => { activeGroup = t.dataset.g; renderTabs(b); renderTiles(b); }));
}

function renderTiles(b) {
  const items = (b.markets || []).filter((m) => m.group === activeGroup);
  $("tiles").innerHTML = items.map((m) => {
    const lvl = fmtLevel(m);
    const url = safeUrl(m.source_url);
    const chg = m.change_text || fmtPct(m.change_pct);
    const empty = !lvl && !chg;
    const inner = `
      <div class="n">${esc(m.name)}</div>
      <div class="v">${lvl ? esc(lvl) : empty ? "Not verified" : "—"}</div>
      <div class="c ${cls(m.change_pct)}">${esc(chg)}</div>`;
    return `<div class="tile ${empty ? "na" : ""}" title="${esc(m.as_of || "")}">${url ? `<a href="${url}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none">${inner}</a>` : inner}</div>`;
  }).join("");
}

function renderMoves(b) {
  const rows = (b.markets || []).filter((m) => typeof m.change_pct === "number");
  if (!rows.length) { $("moves").innerHTML = `<p class="flat">No verified % moves in this brief.</p>`; return; }
  rows.sort((a, c) => c.change_pct - a.change_pct);
  const max = Math.max(1, ...rows.map((r) => Math.abs(r.change_pct)));
  $("moves").innerHTML = `<div class="bars">${rows.map((r) => {
    const w = (Math.abs(r.change_pct) / max) * 50;
    const pos = r.change_pct >= 0;
    const style = pos ? `left:50%;width:${w}%;background:var(--up)` : `right:50%;width:${w}%;background:var(--down)`;
    return `<div class="bar"><span class="lbl">${esc(r.short || r.name)}</span><span class="track"><span class="fill" style="${style}"></span></span><span class="pct ${cls(r.change_pct)}">${fmtPct(r.change_pct)}</span></div>`;
  }).join("")}</div>`;
}

function renderStories(b) {
  const s = b.stories || [];
  if (!s.length) { $("stories").innerHTML = ""; return; }
  $("stories").innerHTML = `<h2>Top stories</h2><div class="stories">${s.map((x, i) => {
    const img = safeUrl(x.image);
    const url = safeUrl(x.url);
    return `<article class="story ${img ? "" : "noimg"}">
      ${img ? `<div class="img" style="background-image:url('${esc(img)}')"></div>` : ""}
      <div class="body">
        <div class="num">0${i + 1}</div>
        <h3>${url ? `<a href="${url}" target="_blank" rel="noopener" style="color:inherit">${esc(x.title)}</a>` : esc(x.title)}</h3>
        <p>${md(x.why)}</p>
      </div></article>`;
  }).join("")}</div>`;
}

function renderSections(b) {
  $("sections").innerHTML = (b.sections || []).map((s) => `
    <div class="card sec"><h2>${esc(s.title)}</h2>
      <ul>${(s.bullets || []).map((li) => `<li>${md(li)}</li>`).join("")}</ul></div>`).join("");
}

function renderWatch(b) {
  const w = b.watchlist || [];
  if (!w.length) { $("watchlist").innerHTML = ""; return; }
  $("watchlist").innerHTML = `<div class="card"><h2>Spirits &amp; luxury</h2><div class="watch">${w.map((x) => `
    <div class="wrow"><div><div>${esc(x.name)}</div><div class="note">${md(x.note || "")}</div></div>
    <div class="${cls(x.change_pct)}" style="font-weight:600">${esc(x.change_text || fmtPct(x.change_pct))}</div></div>`).join("")}</div></div>`;
}

function renderReading(b) {
  const r = b.reading || [];
  if (!r.length) { $("reading").innerHTML = ""; return; }
  $("reading").innerHTML = `<h2>Read &amp; listen</h2><div class="read">${r.map((x) => {
    const url = safeUrl(x.url);
    const pod = x.type === "podcast";
    return `<div class="ritem ${pod ? "podcast" : ""}"><div class="ic">${pod ? "🎧" : "📰"}</div><div>
      <div class="t">${url ? `<a href="${url}" target="_blank" rel="noopener" style="color:inherit">${esc(x.title)}</a>` : esc(x.title)}</div>
      <div class="w">${md(x.why || "")}</div></div></div>`;
  }).join("")}</div>`;
}

function renderSources(b) {
  $("sourceList").innerHTML = (b.sources || []).map((s) => {
    const u = safeUrl(s.url);
    return `<li>${u ? `<a href="${u}" target="_blank" rel="noopener">${esc(s.title || u)}</a>` : esc(s.title)}</li>`;
  }).join("");
}

function render(b) {
  current = b;
  $("mode").textContent = `${b.mode} BRIEF`;
  const d = new Date(b.generated_at);
  $("stamp").textContent = isNaN(d) ? "" : d.toLocaleString("en-GB", { weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Luxembourg" }) + " · Luxembourg";
  document.title = `${b.mode} · Markets Brief`;
  renderHero(b); renderTabs(b); renderTiles(b); renderMoves(b);
  renderStories(b); renderSections(b); renderWatch(b); renderReading(b); renderSources(b);
  window.scrollTo({ top: 0 });
}

// ---------- history + loading ----------
async function getJSON(path) {
  const r = await fetch(`${path}?v=${Date.now()}`, { cache: "no-store" });
  if (!r.ok) throw new Error(`${path}: ${r.status}`);
  return r.json();
}

async function load(id) {
  try {
    const b = await getJSON(`briefs/${encodeURIComponent(id)}.json`);
    render(b);
    document.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c.dataset.id === id));
    history.replaceState(null, "", `?b=${encodeURIComponent(id)}`);
  } catch (e) {
    $("app").innerHTML = `<p class="err">Couldn't load this brief (${esc(e.message)}).</p>`;
  }
}

async function init() {
  let list = [];
  try { list = (await getJSON("briefs/index.json")).briefs || []; }
  catch (e) { $("app").innerHTML = `<p class="err">No briefs yet.</p>`; return; }
  $("history").innerHTML = list.slice(0, 30).map((x) => {
    const d = new Date(x.generated_at);
    const label = `${x.mode[0]}${x.mode.slice(1).toLowerCase()} · ${isNaN(d) ? x.id : d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Europe/Luxembourg" })}`;
    return `<button class="chip" data-id="${esc(x.id)}">${esc(label)}</button>`;
  }).join("");
  $("history").querySelectorAll(".chip").forEach((c) => c.addEventListener("click", () => load(c.dataset.id)));
  const want = new URLSearchParams(location.search).get("b");
  const id = list.some((x) => x.id === want) ? want : list[0]?.id;
  if (id) load(id);
}

// ---------- "Jarvis" read-aloud ----------
function speechText(b) {
  if (b.speech) return b.speech;
  const strip = (s) => String(s || "").replace(/\*\*|\[|\]\([^)]*\)/g, "");
  return [b.lead?.title, strip(b.lead?.body), ...(b.stories || []).map((s) => `${s.title}. ${strip(s.why)}`)].filter(Boolean).join(". ");
}
$("speak").addEventListener("click", () => {
  const orb = $("speak");
  if (!("speechSynthesis" in window) || !current) return;
  if (speechSynthesis.speaking) { speechSynthesis.cancel(); orb.classList.remove("speaking"); return; }
  const u = new SpeechSynthesisUtterance(speechText(current));
  const voices = speechSynthesis.getVoices();
  u.voice = voices.find((v) => /en-GB/i.test(v.lang) && /Daniel|Arthur|Male/i.test(v.name)) || voices.find((v) => /en-GB/i.test(v.lang)) || null;
  u.rate = 1.03;
  u.onend = u.onerror = () => orb.classList.remove("speaking");
  orb.classList.add("speaking");
  speechSynthesis.speak(u);
});

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});
init();
