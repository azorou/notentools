const SUPABASE_URL = "https://bermpuavrkricfngfgjk.supabase.co/";
const SUPABASE_ANON_KEY = "sb_publishable_MDzS9aGj4E7QEFemXZZLDA_-7YkPC2z";

const sbClient = (typeof supabase !== "undefined" && SUPABASE_URL.startsWith("http"))
    ? supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
        auth: {
            persistSession: true,
            autoRefreshToken: true
        }
    })
    : null;

const STORAGE_KEYS = { theme: "notenapp_theme_v3" };
const SCOPED = { subjects: "notenapp_subjects_v3", archive: "notenapp_archive_v3", meta: "notenapp_meta_v3" };
let storageScope = "anon";
const skey = (k) => `${SCOPED[k]}:${storageScope}`;

function setStorageScope(userId) {
    storageScope = userId || "anon";
    // Einmalige Übernahme alter, ungetrennter Daten durch den ersten Login
    for (const k of Object.keys(SCOPED)) {
        const old = localStorage.getItem(SCOPED[k]);
        if (old !== null && localStorage.getItem(skey(k)) === null) localStorage.setItem(skey(k), old);
        localStorage.removeItem(SCOPED[k]);
    }
}

let uidSeq = 0;
function uid() { return Date.now() * 1000 + (uidSeq++ % 1000); }

// =====================================================================
// VORLAGEN – HIER KANNST DU SPÄTER ALLES ANPASSEN
// key:             eindeutige Kennung, NICHT ändern (verknüpft angelegte Fächer mit der Vorlage)
// type:            "haupt" (Schulaufgaben + kleine LN) oder "neben" (große LN + kleine LN)
// ratio:           nur Hauptfach: Verhältnis Schulaufgabe : kleine LN ("2:1" oder "1:1")
// notAdvancement:  true = "Kein Vorrückungsfach"
// single:          true = keine Unterteilung, nur eine Notenart (z. B. Sport)
// factors:         Standard-Faktor je Notenart (gilt für NEUE Noten in neu angelegten Fächern)
//   Hauptfach: sa = Schulaufgabe, schr = klein schriftlich, muend = klein mündlich
//   Nebenfach: gross = großer LN, schr = klein schriftlich, muend = klein mündlich
// color:           Farbe als Hex ("#ff5252") oder "auto" (schwarz im hellen, weiß im dunklen Design)
// icon:            Name eines Standard-Icons (siehe ICONS unten) ODER 1–3 Zeichen als Kürzel
// Bereits angelegte Fächer ändern sich nicht automatisch: im Fach auf "Fach aktualisieren" tippen.
// Farbe und Icon eines Fachs kannst du jederzeit in den Fach-Einstellungen ändern.
// =====================================================================
const F_HAUPT = { sa: 1, schr: 1, muend: 1 };
const F_NEBEN = { gross: 2, schr: 2, muend: 1 };          // schriftlich zählt wie groß
const F_NEBEN_GLEICH = { gross: 2, schr: 1, muend: 1 };   // schriftlich = mündlich, groß doppelt
const F_ALLE_EINS = { gross: 1, schr: 1, muend: 1 };
const F_SINGLE = { note: 1 };

const SUBJECT_PRESETS = [
    { key: "religion", name: "Religion", type: "neben", factors: F_NEBEN, color: "#a78ee1", icon: "cross" },
    { key: "ethik", name: "Ethik", type: "neben", factors: F_NEBEN, color: "#a78ee1", icon: "bulb" },
    { key: "deutsch", name: "Deutsch", type: "haupt", ratio: "2:1", factors: F_HAUPT, color: "#ff5252", icon: "book" },
    { key: "englisch", name: "Englisch", type: "haupt", ratio: "2:1", factors: F_HAUPT, color: "#8bc34a", icon: "bubble" },
    { key: "franzoesisch", name: "Französisch", type: "haupt", ratio: "2:1", factors: F_HAUPT, color: "#ffd740", icon: "tower" },
    { key: "mathe", name: "Mathe", type: "haupt", ratio: "2:1", factors: F_HAUPT, color: "#3f51b5", icon: "calc" },
    { key: "informatik", name: "Informatik", type: "neben", factors: F_NEBEN_GLEICH, color: "#616161", icon: "code" },
    { key: "physik", name: "Physik", type: "haupt", ratio: "1:1", factors: F_HAUPT, color: "#03a9f4", icon: "atom" },
    { key: "chemie", name: "Chemie", type: "haupt", ratio: "1:1", factors: F_HAUPT, color: "#ff4081", icon: "flask" },
    { key: "biologie", name: "Biologie", type: "neben", factors: F_NEBEN, color: "#2e7d32", icon: "leaf" },
    { key: "geschichte", name: "Geschichte", type: "neben", factors: F_NEBEN, color: "#ffab40", icon: "landmark" },
    { key: "geographie", name: "Geographie", type: "neben", factors: F_NEBEN, color: "#795548", icon: "mountain" },
    { key: "wr", name: "Wirtschaft und Recht", type: "neben", factors: F_NEBEN_GLEICH, color: "#1de9b6", icon: "scales" },
    { key: "pug", name: "Politik und Gesellschaft", type: "neben", factors: F_NEBEN, color: "#ffab40", icon: "people" },
    { key: "kunst", name: "Kunst", type: "neben", factors: F_ALLE_EINS, color: "#7c4dff", icon: "palette" },
    { key: "musik", name: "Musik", type: "neben", factors: F_NEBEN, color: "#9e9e9e", icon: "music" },
    { key: "sport", name: "Sport", type: "neben", single: true, notAdvancement: true, factors: F_SINGLE, color: "auto", icon: "ball" }
];

// ===== Icons (einfache Linien-Icons, 24×24) =====
const ICONS = {
    book:     { label: "Buch", svg: '<path d="M12 6.5C10 5 7 4.5 4 5v13c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V5c-3-.5-6 0-8 1.5z"/><path d="M12 6.5v13"/>' },
    bubble:   { label: "Sprechblase", svg: '<path d="M4 5h16v11h-9l-5 4v-4H4z"/>' },
    tower:    { label: "Turm", svg: '<path d="M12 3v3"/><path d="M9.5 21L11 6h2l1.5 15"/><path d="M8.5 14h7"/><path d="M10.3 10h3.4"/><path d="M6.5 21h11"/>' },
    calc:     { label: "Rechnen", svg: '<path d="M4 7h6M7 4v6"/><path d="M14 7h6"/><path d="M4.5 15.5l5 5M9.5 15.5l-5 5"/><path d="M14 16h6M14 20h6"/>' },
    code:     { label: "Code", svg: '<path d="M8 8l-4 4 4 4"/><path d="M16 8l4 4-4 4"/><path d="M13.5 6l-3 12"/>' },
    atom:     { label: "Atom", svg: '<circle cx="12" cy="12" r="1.4"/><ellipse cx="12" cy="12" rx="9" ry="3.6"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="3.6" transform="rotate(120 12 12)"/>' },
    flask:    { label: "Kolben", svg: '<path d="M9 3h6"/><path d="M10 3v6L4.8 18.2A2 2 0 0 0 6.5 21h11a2 2 0 0 0 1.7-2.8L14 9V3"/><path d="M7.2 15h9.6"/>' },
    leaf:     { label: "Blatt", svg: '<path d="M5 19c0-8.5 5-14 14-14 0 9-5.5 14-14 14z"/><path d="M5 19l8-8"/>' },
    landmark: { label: "Gebäude", svg: '<path d="M3 9l9-5 9 5z"/><path d="M5.5 11v7M9.8 11v7M14.2 11v7M18.5 11v7"/><path d="M3 20.5h18"/>' },
    mountain: { label: "Berge", svg: '<path d="M2.5 19.5l6-11 4.2 6.5 2.3-3.5 6.5 8z"/>' },
    scales:   { label: "Waage", svg: '<path d="M12 4v16"/><path d="M8 20h8"/><path d="M5 7h14"/><path d="M5 7l-3 7h6z"/><path d="M19 7l-3 7h6z"/>' },
    people:   { label: "Personen", svg: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-3.6 2.7-6 6-6s6 2.4 6 6"/><circle cx="17" cy="9" r="2.4"/><path d="M16.5 14.2c2.8.3 4.5 2.4 4.5 5.3"/>' },
    palette:  { label: "Palette", svg: '<path d="M12 3a9 9 0 1 0 0 18c1.5 0 2-1 2-2 0-1.5-1-1.8-1-3 0-1.2 1-2 2.3-2H17a4 4 0 0 0 4-4c0-4-4-7-9-7z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10.5" cy="7" r="1"/><circle cx="15.5" cy="7.5" r="1"/>' },
    music:    { label: "Note", svg: '<path d="M9 18V5l11-2v13"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="17.5" cy="16" r="2.5"/>' },
    ball:     { label: "Ball", svg: '<circle cx="12" cy="12" r="9"/><path d="M12 8l3.5 2.6-1.3 4.1H9.8l-1.3-4.1z"/><path d="M12 3v5M15.5 10.6L20.3 9M14.2 14.7l2.8 3.9M9.8 14.7l-2.8 3.9M8.5 10.6L3.7 9"/>' },
    cross:    { label: "Kreuz", svg: '<path d="M12 3v18"/><path d="M7 8.5h10"/>' },
    globe:    { label: "Globus", svg: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c3.2 3 3.2 15 0 18M12 3c-3.2 3-3.2 15 0 18"/>' },
    pencil:   { label: "Stift", svg: '<path d="M4 20l1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z"/><path d="M14.5 6.5l3 3"/>' },
    star:     { label: "Stern", svg: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 17l-5.2 2.7 1-5.9L3.5 9.7l5.9-.8z"/>' },
    heart:    { label: "Herz", svg: '<path d="M12 20s-8-4.6-8-10.5A4.5 4.5 0 0 1 12 7a4.5 4.5 0 0 1 8 2.5C20 15.4 12 20 12 20z"/>' },
    bulb:     { label: "Glühbirne", svg: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.7.6 1 1.3 1 2.1h5c0-.8.3-1.5 1-2.1A6 6 0 0 0 12 3z"/>' }
};

// ===== Standard-Farben (aus deinem Stundenplan) =====
const COLOR_SWATCHES = [
    ["#ff5252", "Rot"], ["#ff4081", "Pink"], ["#ffab40", "Orange"], ["#ffd740", "Gelb"],
    ["#8bc34a", "Hellgrün"], ["#2e7d32", "Dunkelgrün"], ["#1de9b6", "Türkis"], ["#03a9f4", "Hellblau"],
    ["#3f51b5", "Indigo"], ["#7c4dff", "Violett"], ["#a78ee1", "Flieder"], ["#e040fb", "Magenta"], ["#795548", "Braun"],
    ["#9e9e9e", "Grau"], ["#616161", "Dunkelgrau"]
];
const DEFAULT_NEW_COLOR = "#03a9f4";

const hasIcon = (k) => Object.prototype.hasOwnProperty.call(ICONS, k);
const validColor = (c) => c === "auto" || (typeof c === "string" && /^#[0-9a-f]{6}$/i.test(c));
const normColor = (c) => (c === "auto" ? "auto" : String(c).toLowerCase());
const validIcon = (i) => typeof i === "string" && (hasIcon(i.trim()) || (i.trim().length > 0 && [...i.trim()].length <= 3));
const defaultIconFor = (name) => (String(name || "").trim().charAt(0).toUpperCase() || "?");

function colorFromName(name) {
    let h = 0;
    for (const ch of String(name)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return COLOR_SWATCHES[h % COLOR_SWATCHES.length][0];
}

function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Schwarz oder Weiß für Symbole auf farbigem Grund, je nachdem was besser lesbar ist
function onColor(hex) {
    const [r, g, b] = hexToRgb(hex).map(v => {
        v /= 255;
        return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    const L = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    return (1.05 / (L + 0.05)) >= ((L + 0.05) / 0.0533) ? "#ffffff" : "#0b0b0b";
}

function scClass(color) { return color === "auto" ? " sc-auto" : ""; }

function scStyle(color) {
    if (color === "auto") return "";
    const hex = displayColor(validColor(color) ? normColor(color) : DEFAULT_NEW_COLOR);
    const [r, g, b] = hexToRgb(hex);
    return `--sc:${hex};--sc-rgb:${r},${g},${b};--sc-on:${onColor(hex)}`;
}

function iconHtml(icon, name) {
    if (hasIcon(icon)) return `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[icon].svg}</svg>`;
    const t = String(icon || defaultIconFor(name));
    return `<span class="badge-text len${Math.min(3, [...t].length)}">${esc(t)}</span>`;
}

const APP_NAME = "NotenApp";
const LEGACY_COLORS = { religion: ["#e040fb", "#b39ddb"], ethik: ["#e040fb", "#b39ddb"] };

// ===== Farbintensität: "Lebhaft" (Originalfarben) oder "Dezent" (ruhiger, gleiche Grundfarben) =====
const VIBE_KEY = "notenapp_vibe_v1";
let vibe = ["soft", "mono"].includes(localStorage.getItem(VIBE_KEY)) ? localStorage.getItem(VIBE_KEY) : "vivid";

function rgbToHsl(r, g, b) {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b);
    const l = (max + min) / 2;
    if (max === min) return [0, 0, l];
    const d = max - min;
    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h;
    if (max === r) h = (g - b) / d + (g < b ? 6 : 0);
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    return [h * 60, s, l];
}

function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0, g = 0, b = 0;
    if (h < 60) [r, g, b] = [c, x, 0];
    else if (h < 120) [r, g, b] = [x, c, 0];
    else if (h < 180) [r, g, b] = [0, c, x];
    else if (h < 240) [r, g, b] = [0, x, c];
    else if (h < 300) [r, g, b] = [x, 0, c];
    else [r, g, b] = [c, 0, x];
    return [r, g, b].map(v => Math.round((v + m) * 255));
}

const rgbToHex = (r, g, b) => "#" + [r, g, b].map(v => v.toString(16).padStart(2, "0")).join("");

// Dezent: weniger Sättigung, Helligkeit leicht zur Mitte; Farbton (= Grundfarbe) bleibt
function displayColor(hex) {
    if (vibe !== "soft" || hex === "auto") return hex;
    let [h, s, l] = rgbToHsl(...hexToRgb(hex));
    s *= 0.58;
    l += (0.6 - l) * 0.2;
    return rgbToHex(...hslToRgb(h, s, l));
}

// Sortierschlüssel nach Farbe: bunte nach Farbton, dann Grautöne, zuletzt "Auto"
function colorSortKey(color) {
    if (color === "auto" || !validColor(color)) return [2, 0];
    const [h, s, l] = rgbToHsl(...hexToRgb(color));
    return s < 0.12 ? [1, l] : [0, h];
}

function setVibe(v) {
    vibe = ["soft", "mono"].includes(v) ? v : "vivid";
    localStorage.setItem(VIBE_KEY, vibe);
    document.documentElement.setAttribute("data-vibe", vibe);
    updateVibeBtn();
    renderSubjects();
    renderNewSubPickers();
}

function updateVibeBtn() {
    document.querySelectorAll("[data-vibe-opt]").forEach(b => {
        const on = b.dataset.vibeOpt === vibe;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
    });
}

// ===== Halbjahre =====
const HALF_KEY = "notenapp_half_v1";
let viewHalf = ["1", "2", "all"].includes(localStorage.getItem(HALF_KEY)) ? localStorage.getItem(HALF_KEY) : "1";
const halfLabel = () => (viewHalf === "all" ? "Ganzjahr" : `${viewHalf}. Halbjahr`);

function setHalf(v) {
    viewHalf = ["1", "2", "all"].includes(v) ? v : "1";
    localStorage.setItem(HALF_KEY, viewHalf);
    updateHalfBtns();
    renderSubjects();
}

function updateHalfBtns() {
    document.querySelectorAll("[data-half]").forEach(b => {
        const on = b.dataset.half === viewHalf;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
    });
}

// ===== Datum =====
const pad2 = (n) => String(n).padStart(2, "0");
const isoDate = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
const todayIso = () => isoDate(new Date());

function parseIso(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3]);
    return isNaN(d.getTime()) || d.getMonth() !== +m[2] - 1 ? null : d;
}

function fmtDate(iso, withYear = true) {
    if (!parseIso(iso)) return "ohne Datum";
    const [y, m, d] = iso.split("-");
    return withYear ? `${d}.${m}.${y}` : `${d}.${m}.`;
}

// Alte Noten haben kein Datum: aus der ID ableiten (= Zeitpunkt des Eintragens)
function dateFromId(id) {
    let ms = Number(id);
    if (!isFinite(ms)) return null;
    if (ms > 1e14) ms /= 1000;
    const d = new Date(Math.floor(ms));
    const y = d.getFullYear();
    return y >= 2020 && y <= 2100 ? isoDate(d) : null;
}

// ===== Halbjahr automatisch =====
function easterSunday(year) {
    const a = year % 19, b = Math.floor(year / 100), c = year % 100;
    const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3);
    const h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4;
    const l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
    const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(year, month - 1, day);
}

const HALFCFG_KEY = "notenapp_halfcfg_v1";
const HALFLAST_KEY = "notenapp_halflast_v1";

function loadHalfCfg() {
    try {
        const v = JSON.parse(localStorage.getItem(HALFCFG_KEY));
        return { auto: v.auto !== false, mode: v.mode === "fixed" ? "fixed" : "fasching", fixed: /^\d{2}-\d{2}$/.test(v.fixed) ? v.fixed : "02-15" };
    } catch { return { auto: true, mode: "fasching", fixed: "02-15" }; }
}
let halfCfg = loadHalfCfg();
const saveHalfCfg = () => localStorage.setItem(HALFCFG_KEY, JSON.stringify(halfCfg));

// Beginn des 2. Halbjahrs im Kalenderjahr `year`
function switchDateForYear(year) {
    if (halfCfg.mode === "fixed") {
        const [m, d] = halfCfg.fixed.split("-").map(Number);
        return new Date(year, m - 1, d);
    }
    const d = easterSunday(year);
    d.setDate(d.getDate() - 48 + 7);   // Rosenmontag + 7 Tage = Montag nach den Faschingsferien
    return d;
}

function halfForDate(iso) {
    const d = parseIso(iso) || new Date();
    if (d.getMonth() >= 7) return 1;                       // ab August: neues Schuljahr
    return d >= switchDateForYear(d.getFullYear()) ? 2 : 1;
}

// Wechselt die Ansicht automatisch, sobald die Grenze überschritten wurde
function syncAutoHalf() {
    if (!halfCfg.auto) return;
    const cur = String(halfForDate(todayIso()));
    if (localStorage.getItem(HALFLAST_KEY) !== cur) {
        localStorage.setItem(HALFLAST_KEY, cur);
        viewHalf = cur;
        localStorage.setItem(HALF_KEY, cur);
    }
}

function refreshHalfUi() {
    syncAutoHalf();
    updateHalfBtns();
    updateHalfSettingsUi();
    renderSubjects();
}

function setHalfAuto(on) {
    halfCfg.auto = !!on;
    saveHalfCfg();
    localStorage.removeItem(HALFLAST_KEY);
    refreshHalfUi();
}

function setHalfMode(m) {
    halfCfg.mode = m === "fixed" ? "fixed" : "fasching";
    saveHalfCfg();
    localStorage.removeItem(HALFLAST_KEY);
    refreshHalfUi();
}

function setHalfFixed(v) {
    const d = parseIso(v);
    if (!d) return;
    halfCfg.fixed = `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    saveHalfCfg();
    localStorage.removeItem(HALFLAST_KEY);
    refreshHalfUi();
}

function updateHalfSettingsUi() {
    const a = document.getElementById("halfAuto");
    if (a) a.checked = halfCfg.auto;
    const m = document.getElementById("halfMode");
    if (m) m.value = halfCfg.mode;
    const w = document.getElementById("halfFixedWrap");
    if (w) w.hidden = halfCfg.mode !== "fixed";
    const f = document.getElementById("halfFixed");
    if (f) f.value = `${new Date().getFullYear()}-${halfCfg.fixed}`;
    const info = document.getElementById("halfInfo");
    if (info) {
        const now = new Date();
        const y = now.getMonth() >= 7 ? now.getFullYear() + 1 : now.getFullYear();
        info.textContent = `2. Halbjahr ab ${fmtDate(isoDate(switchDateForYear(y)))} · aktuell: ${halfForDate(todayIso())}. Halbjahr.`;
    }
}

document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    const before = viewHalf;
    syncAutoHalf();
    if (viewHalf !== before) { updateHalfBtns(); renderSubjects(); }
});

// ===== Rundung bei x,5 =====
const ROUND_KEY = "notenapp_round_v1";
let roundMode = localStorage.getItem(ROUND_KEY) === "down" ? "down" : "up";

// Endnote aus Schnitt: "up" = x,5 wird zur schlechteren Note, "down" = zur besseren
function finalGrade(avg) {
    const r = roundMode === "down" ? Math.ceil(avg - 0.5 - 1e-9) : Math.floor(avg + 0.5 + 1e-9);
    return Math.min(6, Math.max(1, r));
}

function setRound(m) {
    roundMode = m === "down" ? "down" : "up";
    localStorage.setItem(ROUND_KEY, roundMode);
    updateRoundBtn();
    renderSubjects();
}

function updateRoundBtn() {
    document.querySelectorAll("[data-round-opt]").forEach(b => {
        const on = b.dataset.roundOpt === roundMode;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
    });
}

// ===== Spalten (nur auf breiten Bildschirmen wirksam) =====
const COLS_KEY = "notenapp_cols_v1";
let listCols = localStorage.getItem(COLS_KEY) === "1" ? "1" : "2";

function setCols(v) {
    listCols = v === "1" ? "1" : "2";
    localStorage.setItem(COLS_KEY, listCols);
    document.documentElement.setAttribute("data-cols", listCols);
    updateColsBtn();
}

function updateColsBtn() {
    document.querySelectorAll("[data-cols-opt]").forEach(b => {
        const on = b.dataset.colsOpt === listCols;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
    });
}

// ===== Dialog "Farbe & Icon" =====
let apTarget = null, apColor = DEFAULT_NEW_COLOR, apSymbol = "", apText = "", apName = "";
let apCustomOpen = false;
let newSubColor = DEFAULT_NEW_COLOR;
let newSubIcon = "";

function splitIcon(icon) {
    if (hasIcon(icon)) return { symbol: icon, text: "" };
    return { symbol: "", text: validIcon(icon) ? String(icon).trim() : "" };
}

// Ein eingegebenes Kürzel hat Vorrang vor dem gewählten Symbol
function apFinalIcon() {
    const t = apText.trim();
    if (t) return [...t].slice(0, 3).join("");
    return apSymbol || defaultIconFor(apName);
}

// Vorschau-Kachel im Dialog "Eigenes Fach"
function renderNewSubPickers() {
    const el = document.getElementById("newSubBadge");
    if (!el) return;
    const name = document.getElementById("newSubName").value;
    el.className = "subj-badge" + scClass(newSubColor);
    el.setAttribute("style", scStyle(newSubColor));
    el.innerHTML = iconHtml(newSubIcon || defaultIconFor(name), name);
}

function openAppearance(target) {
    apTarget = target;
    if (target === "new") {
        apColor = newSubColor;
        ({ symbol: apSymbol, text: apText } = splitIcon(newSubIcon));
        apName = document.getElementById("newSubName").value;
    } else {
        const sub = subjects.find(s => s.id === target);
        if (!sub) return;
        apColor = sub.color;
        ({ symbol: apSymbol, text: apText } = splitIcon(sub.icon));
        apName = sub.name;
    }
    renderAppearance();
    openDialog("appearanceDialog");
}

function apUpdatePreview() {
    const el = document.getElementById("apPreview");
    if (!el) return;
    el.className = "subj-badge subj-badge-lg" + scClass(apColor);
    el.setAttribute("style", scStyle(apColor));
    el.innerHTML = iconHtml(apFinalIcon(), apName);
    const grid = document.getElementById("apIcons");
    if (grid) grid.classList.toggle("is-overridden", apText.trim() !== "");
    document.querySelectorAll("#appearanceBody .swatch").forEach(b => {
        b.setAttribute("aria-pressed", b.dataset.hex === apColor ? "true" : "false");
    });
}

function apTracks() {
    const H = document.getElementById("apH"), S = document.getElementById("apS"), L = document.getElementById("apL");
    if (!H) return;
    const h = +H.value, s = +S.value, l = +L.value;
    H.style.setProperty("--track", "linear-gradient(90deg,hsl(0,80%,55%),hsl(60,80%,55%),hsl(120,80%,55%),hsl(180,80%,55%),hsl(240,80%,55%),hsl(300,80%,55%),hsl(360,80%,55%))");
    S.style.setProperty("--track", `linear-gradient(90deg,hsl(${h},0%,${l}%),hsl(${h},100%,${l}%))`);
    L.style.setProperty("--track", `linear-gradient(90deg,hsl(${h},${s}%,15%),hsl(${h},${s}%,50%),hsl(${h},${s}%,85%))`);
}

function apSliders() {
    const h = +document.getElementById("apH").value;
    const s = +document.getElementById("apS").value / 100;
    const l = +document.getElementById("apL").value / 100;
    apColor = rgbToHex(...hslToRgb(h, s, l));
    const hex = document.getElementById("apHex");
    if (hex) hex.value = apColor;
    apTracks();
    apUpdatePreview();
}

function apHexChange(v) {
    let t = String(v).trim();
    if (!t.startsWith("#")) t = "#" + t;
    if (/^#[0-9a-f]{6}$/i.test(t)) apColor = t.toLowerCase();
    renderAppearance();
}

function apPickColor(c) {
    apColor = c;
    renderAppearance();
}

function apPickSymbol(key) {
    apSymbol = key;
    apText = "";            // ein gewähltes Symbol ersetzt ein zuvor getipptes Kürzel
    renderAppearance();
}

function apSetText(v) {
    apText = v;
    apUpdatePreview();
}

function renderAppearance() {
    const body = document.getElementById("appearanceBody");
    if (!body) return;
    const isAuto = apColor === "auto";
    const [h, s, l] = isAuto ? [210, 0.5, 0.5] : rgbToHsl(...hexToRgb(apColor));
    const swatches = COLOR_SWATCHES.map(([hex, label]) =>
        `<button type="button" class="swatch" data-hex="${hex}" style="--sw:${displayColor(hex)}" aria-pressed="${apColor === hex}" aria-label="${label}" onclick="apPickColor('${hex}')"></button>`
    ).join("");
    const iconBtns = Object.entries(ICONS).map(([key, v]) =>
        `<button type="button" class="icon-opt" aria-pressed="${apSymbol === key}" aria-label="${v.label}" onclick="apPickSymbol('${key}')"><svg viewBox="0 0 24 24" aria-hidden="true">${v.svg}</svg></button>`
    ).join("");

    body.innerHTML = `
        <div class="ap-top">
            <span id="apPreview" class="subj-badge subj-badge-lg" aria-hidden="true"></span>
            <div class="ap-top-text"><strong>${esc(apName || "Neues Fach")}</strong><span class="hint">Vorschau</span></div>
        </div>

        <h3 class="sheet-sub">Farbe</h3>
        <div class="swatches" role="group" aria-label="Farbe wählen">
            ${swatches}
            <button type="button" class="swatch swatch-auto" data-hex="auto" aria-pressed="${isAuto}" aria-label="Automatisch: schwarz im hellen, weiß im dunklen Design" onclick="apPickColor('auto')"></button>
        </div>

        <details class="panel ap-custom" ${apCustomOpen ? "open" : ""} ontoggle="apCustomOpen = this.open">
            <summary>Eigene Farbe mischen</summary>
            <div class="panel-body">
                <div class="hsl-row"><label for="apH">Farbton</label><input type="range" class="track" id="apH" min="0" max="360" value="${Math.round(h)}" oninput="apSliders()"></div>
                <div class="hsl-row"><label for="apS">Sättigung</label><input type="range" class="track" id="apS" min="0" max="100" value="${Math.round(s * 100)}" oninput="apSliders()"></div>
                <div class="hsl-row"><label for="apL">Helligkeit</label><input type="range" class="track" id="apL" min="15" max="85" value="${Math.round(Math.min(0.85, Math.max(0.15, l)) * 100)}" oninput="apSliders()"></div>
                <div class="field hex-field">
                    <label for="apHex">Hex-Wert</label>
                    <input type="text" id="apHex" maxlength="7" autocomplete="off" spellcheck="false" value="${isAuto ? "" : apColor}" onchange="apHexChange(this.value)">
                </div>
            </div>
        </details>

        <h3 class="sheet-sub">Symbol</h3>
        <div class="icon-grid" id="apIcons" role="group" aria-label="Symbol wählen">${iconBtns}</div>
        <div class="field ap-text-field">
            <label for="apText">Oder eigenes Kürzel (bis 3 Zeichen)</label>
            <input type="text" id="apText" maxlength="3" autocomplete="off" value="${esc(apText)}" oninput="apSetText(this.value)">
            <p class="hint">Ein Kürzel ersetzt das Symbol. Zum Zurückwechseln Kürzel löschen oder ein Symbol antippen.</p>
        </div>`;
    apTracks();
    apUpdatePreview();
}

function apApply() {
    const color = apColor;
    if (apTarget === "new") {
        newSubColor = color;
        newSubIcon = apText.trim() ? [...apText.trim()].slice(0, 3).join("") : apSymbol;
        renderNewSubPickers();
    } else {
        const sub = subjects.find(s => s.id === apTarget);
        if (sub) {
            sub.color = color;
            sub.icon = apFinalIcon();
            saveSubjects();
            renderSubjects();
        }
    }
    closeDialog("appearanceDialog");
}

// ===== App-Icon-Designs (Stil × Farbe × hell/dunkel) =====
const ICON_KEY = "notenapp_icon_v2";
const ICON_COLORS = [
    { id: "bunt", name: "Bunt", accent: ["#4fc3f7", "#0288d1"], multi: ["#ff5252", "#ffd740", "#03a9f4", "#8bc34a", "#3f51b5", "#e040fb", "#ffab40", "#ff4081", "#7c4dff"] },
    { id: "blau", name: "Blau", accent: ["#03a9f4", "#0288d1"] },
    { id: "tuerkis", name: "Türkis", accent: ["#1de9b6", "#00a884"] },
    { id: "gruen", name: "Grün", accent: ["#8bc34a", "#558b2f"] },
    { id: "orange", name: "Orange", accent: ["#ffab40", "#f57c00"] },
    { id: "pink", name: "Pink", accent: ["#ff4081", "#d81b60"] },
    { id: "violett", name: "Violett", accent: ["#7c4dff", "#5e35b1"] }
];
const ICON_STYLES = [
    { id: "plan", name: "Stundenplan" }, { id: "haken", name: "Häkchen" }, { id: "balken", name: "Balken" },
    { id: "ring", name: "Ring" }, { id: "zeugnis", name: "Zeugnis" }, { id: "heft", name: "Heft" },
    { id: "stern", name: "Stern" }, { id: "eins", name: "Eins" }
];
const ICON_BAR_W = [0.42, 0.30, 0.50, 0.36, 0, 0.28, 0.46, 0.34, 0.40];
const DEFAULT_ICON = { s: "plan", c: "bunt", m: "dark" };
let manifestBlobUrl = null;
const iconCache = new Map();

function loadIconChoice() {
    try {
        const v = JSON.parse(localStorage.getItem(ICON_KEY));
        if (v && ICON_STYLES.some(x => x.id === v.s) && ICON_COLORS.some(x => x.id === v.c) && (v.m === "light" || v.m === "dark")) return { s: v.s, c: v.c, m: v.m };
    } catch { /* Standard */ }
    return { ...DEFAULT_ICON };
}
let appIcon = loadIconChoice();
const isDefaultIcon = (c) => c.s === DEFAULT_ICON.s && c.c === DEFAULT_ICON.c && c.m === DEFAULT_ICON.m;

function mixHex(bg, fg, a) {
    const A = hexToRgb(bg), B = hexToRgb(fg);
    return rgbToHex(...A.map((v, i) => Math.round(v * (1 - a) + B[i] * a)));
}

// Raster aus 3×3 Kacheln (Stundenplan); mit Häkchen in der Mitte = "Häkchen"
function drawIconGrid(env, withCheck) {
    const { ctx, S, rr, col, bg, dark, accent, maskable } = env;
    const pad = S * (maskable ? 0.22 : 0.15), gap = S * 0.035;
    const c = (S - 2 * pad - 2 * gap) / 3;
    for (let i = 0; i < 9; i++) {
        const x = pad + (i % 3) * (c + gap), y = pad + Math.floor(i / 3) * (c + gap);
        if (withCheck && i === 4) {
            rr(x, y, c, c, c * 0.2);
            ctx.fillStyle = accent;
            ctx.fill();
            ctx.strokeStyle = onColor(accent);
            ctx.lineWidth = c * 0.11;
            ctx.lineCap = "round";
            ctx.lineJoin = "round";
            ctx.beginPath();
            ctx.moveTo(x + c * 0.26, y + c * 0.54);
            ctx.lineTo(x + c * 0.43, y + c * 0.70);
            ctx.lineTo(x + c * 0.76, y + c * 0.32);
            ctx.stroke();
            continue;
        }
        rr(x, y, c, c, c * 0.2);
        ctx.fillStyle = mixHex(bg, col(i), dark ? 0.30 : 0.24);
        ctx.fill();
        rr(x + c * 0.16, y + c * 0.18, c * (withCheck ? ICON_BAR_W[i] : 0.42), c * 0.12, c * 0.06);
        ctx.fillStyle = col(i);
        ctx.fill();
    }
}

function strokeCheck(ctx, cx, cy, s, color, width) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(cx - s * 0.5, cy + s * 0.04);
    ctx.lineTo(cx - s * 0.12, cy + s * 0.40);
    ctx.lineTo(cx + s * 0.52, cy - s * 0.34);
    ctx.stroke();
}

const ICON_DRAW = {
    plan: (env) => drawIconGrid(env, false),
    haken: (env) => drawIconGrid(env, true),

    // Notenverteilung als Balken
    balken({ ctx, S, rr, col, bg, dark, accent, multi }) {
        const n = 5, pad = S * 0.2, gap = S * 0.04;
        const w = (S - 2 * pad - gap * (n - 1)) / n;
        const hs = [0.34, 0.56, 0.78, 0.60, 0.44];
        const base = S - pad - S * 0.03, maxH = S - 2 * pad - S * 0.03;
        hs.forEach((hh, i) => {
            const h = maxH * (hh / 0.78);
            rr(pad + i * (w + gap), base - h, w, h, w * 0.32);
            ctx.fillStyle = multi ? col(i) : mixHex(bg, accent, 0.45 + 0.55 * (hh / 0.78));
            ctx.fill();
        });
        rr(pad - S * 0.02, base + S * 0.035, S - 2 * pad + S * 0.04, S * 0.028, S * 0.014);
        ctx.fillStyle = dark ? "#52525b" : "#a1a1aa";
        ctx.fill();
    },

    // Durchschnitts-Ring mit Häkchen
    ring({ ctx, S, tint, accent, multi }) {
        const cx = S / 2, cy = S / 2, r = S * 0.30;
        ctx.lineCap = "round";
        ctx.lineWidth = S * 0.11;
        if (multi) {
            const colors = [multi[0], multi[1], multi[3], multi[2]];
            const seg = Math.PI / 2, gapA = 0.30;
            colors.forEach((c, i) => {
                ctx.strokeStyle = c;
                ctx.beginPath();
                ctx.arc(cx, cy, r, -Math.PI / 2 + i * seg + gapA / 2, -Math.PI / 2 + (i + 1) * seg - gapA / 2);
                ctx.stroke();
            });
        } else {
            ctx.strokeStyle = tint(accent, 0.22);
            ctx.beginPath();
            ctx.arc(cx, cy, r, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = accent;
            ctx.beginPath();
            ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * 0.72);
            ctx.stroke();
        }
        strokeCheck(ctx, cx, cy, r * 0.95, accent, S * 0.085);
    },

    // Zeugnisblatt mit Siegel
    zeugnis({ ctx, S, rr, col, accent, multi, dark }) {
        const pw = S * 0.52, ph = S * 0.66, px = (S - pw) / 2, py = (S - ph) / 2;
        const paper = dark ? "#ececec" : "#ffffff";
        rr(px, py, pw, ph, S * 0.06);
        ctx.fillStyle = paper;
        ctx.fill();
        if (!dark) { ctx.strokeStyle = "#d4d4d8"; ctx.lineWidth = S * 0.012; ctx.stroke(); }
        const widths = [0.62, 0.50, 0.58, 0.36];
        const lineH = S * 0.035;
        widths.forEach((wd, i) => {
            rr(px + pw * 0.14, py + ph * 0.15 + i * ph * 0.115, pw * wd, lineH, lineH / 2);
            ctx.fillStyle = multi ? col(i) : mixHex(paper, accent, i === 0 ? 0.9 : 0.38);
            ctx.fill();
        });
        const sx = px + pw * 0.70, sy = py + ph * 0.79, sr = S * 0.10;
        ctx.beginPath();
        ctx.arc(sx, sy, sr, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.fill();
        strokeCheck(ctx, sx, sy, sr * 0.95, onColor(accent), S * 0.03);
    },

    // Heft mit Spiralbindung
    heft({ ctx, S, rr, col, dark, accent }) {
        const w = S * 0.50, h = S * 0.66, x = (S - w) / 2 + S * 0.03, y = (S - h) / 2;
        const cover = col(0);
        rr(x, y, w, h, S * 0.06);
        ctx.fillStyle = cover;
        ctx.fill();
        rr(x + w * 0.18, y + h * 0.13, w * 0.64, h * 0.22, S * 0.03);
        ctx.fillStyle = mixHex(cover, "#ffffff", 0.82);
        ctx.fill();
        rr(x + w * 0.27, y + h * 0.215, w * 0.40, S * 0.032, S * 0.016);
        ctx.fillStyle = cover;
        ctx.fill();
        for (let i = 0; i < 6; i++) {
            rr(x - S * 0.04, y + h * 0.10 + i * h * 0.15, S * 0.10, S * 0.04, S * 0.02);
            ctx.fillStyle = dark ? "#e4e4e7" : "#52525b";
            ctx.fill();
        }
    },

    // Stern (Bestnote)
    stern({ ctx, S, tint, accent, multi }) {
        const c = multi ? "#ffd740" : accent;
        const cx = S / 2, cy = S * 0.53, R = S * 0.30, r = R * 0.47;
        ctx.beginPath();
        ctx.arc(cx, S / 2, S * 0.34, 0, Math.PI * 2);
        ctx.fillStyle = tint(c, 0.16);
        ctx.fill();
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
            const rad = i % 2 === 0 ? R : r;
            const a = -Math.PI / 2 + (i * Math.PI) / 5;
            const x = cx + rad * Math.cos(a), y = cy + rad * Math.sin(a);
            if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
        }
        ctx.closePath();
        ctx.fillStyle = c;
        ctx.fill();
        ctx.lineJoin = "round";
        ctx.lineWidth = S * 0.045;
        ctx.strokeStyle = c;
        ctx.stroke();
    },

    // Eine große "1"
    eins({ ctx, S, rr, tint, accent }) {
        rr(S * 0.2, S * 0.2, S * 0.6, S * 0.6, S * 0.14);
        ctx.fillStyle = tint(accent, 0.20);
        ctx.fill();
        ctx.strokeStyle = accent;
        ctx.lineWidth = S * 0.085;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.beginPath();
        ctx.moveTo(S * 0.41, S * 0.40);
        ctx.lineTo(S * 0.54, S * 0.30);
        ctx.lineTo(S * 0.54, S * 0.70);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(S * 0.40, S * 0.70);
        ctx.lineTo(S * 0.68, S * 0.70);
        ctx.stroke();
    }
};

function drawAppIcon(size, choice, maskable) {
    const cdef = ICON_COLORS.find(d => d.id === choice.c) || ICON_COLORS[0];
    const dark = choice.m !== "light";
    const bg = dark ? "#121212" : "#f4f4f5";
    const accent = dark ? cdef.accent[0] : cdef.accent[1];
    const multi = cdef.multi || null;
    const style = ICON_DRAW[choice.s] ? choice.s : "plan";
    const cv = document.createElement("canvas");
    cv.width = cv.height = size;
    const ctx = cv.getContext("2d");
    const S = size;
    const rr = (x, y, w, h, r) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    };
    ctx.fillStyle = bg;
    if (maskable) ctx.fillRect(0, 0, S, S); else { rr(0, 0, S, S, S * 0.19); ctx.fill(); }

    const env = { ctx, S, rr, bg, dark, accent, multi, maskable, col: (i) => (multi ? multi[i % multi.length] : accent), tint: (c, a) => mixHex(bg, c, a) };
    const grid = style === "plan" || style === "haken";
    if (!grid && maskable) { ctx.save(); ctx.translate(S / 2, S / 2); ctx.scale(0.8, 0.8); ctx.translate(-S / 2, -S / 2); }
    ICON_DRAW[style](env);
    if (!grid && maskable) ctx.restore();
    return cv;
}

function iconDataUrl(choice, size, maskable) {
    const key = `${choice.s}|${choice.c}|${choice.m}|${size}|${maskable ? 1 : 0}`;
    if (!iconCache.has(key)) iconCache.set(key, drawAppIcon(size, choice, maskable).toDataURL("image/png"));
    return iconCache.get(key);
}

// Manifest wird bei Nicht-Standard-Icon direkt aus der Seite erzeugt. Chrome/Edge/Android
// erkennen die Änderung beim nächsten Öffnen und aktualisieren das Icon der installierten App.
function updateManifestLink(isDefault) {
    const link = document.querySelector('link[rel="manifest"]');
    if (!link) return;
    if (manifestBlobUrl) { URL.revokeObjectURL(manifestBlobUrl); manifestBlobUrl = null; }
    if (isDefault) { link.setAttribute("href", "manifest.json"); return; }
    const abs = (p) => new URL(p, location.href).href;
    const manifest = {
        id: "notenapp", name: APP_NAME, short_name: APP_NAME, lang: "de",
        start_url: abs("./index.html"), scope: abs("./"), display: "standalone",
        background_color: "#121212", theme_color: "#1a1a1a",
        icons: [
            { src: iconDataUrl(appIcon, 192, false), sizes: "192x192", type: "image/png", purpose: "any" },
            { src: iconDataUrl(appIcon, 512, false), sizes: "512x512", type: "image/png", purpose: "any" },
            { src: iconDataUrl(appIcon, 512, true), sizes: "512x512", type: "image/png", purpose: "maskable" }
        ]
    };
    manifestBlobUrl = URL.createObjectURL(new Blob([JSON.stringify(manifest)], { type: "application/manifest+json" }));
    link.setAttribute("href", manifestBlobUrl);
}

function applyAppIcon() {
    const isDefault = isDefaultIcon(appIcon);
    const logo = isDefault ? "icons/icon-192.png" : iconDataUrl(appIcon, 128, false);
    ["brandIcon", "authIcon", "menuIconPreview"].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.setAttribute("src", logo);
    });
    const fav = document.querySelector('link[rel="icon"]');
    if (fav) fav.setAttribute("href", isDefault ? "icons/icon-192.png" : iconDataUrl(appIcon, 192, false));
    const apple = document.querySelector('link[rel="apple-touch-icon"]');
    if (apple) apple.setAttribute("href", isDefault ? "icons/apple-touch-icon.png" : iconDataUrl(appIcon, 180, true));
    updateManifestLink(isDefault);
}

function chooseAppIcon(kind, value) {
    appIcon = { ...appIcon, [kind]: value };
    localStorage.setItem(ICON_KEY, JSON.stringify(appIcon));
    applyAppIcon();
    renderIconDialog();
}

function openIconDialog() {
    renderIconDialog();
    openDialog("iconDialog");
}

function renderIconDialog() {
    const body = document.getElementById("iconBody");
    if (!body) return;
    body.innerHTML = `
        <div class="seg seg-full" role="group" aria-label="Hintergrund">
            <button type="button" class="seg-btn${appIcon.m === "dark" ? " active" : ""}" aria-pressed="${appIcon.m === "dark"}" onclick="chooseAppIcon('m', 'dark')">Dunkel</button>
            <button type="button" class="seg-btn${appIcon.m === "light" ? " active" : ""}" aria-pressed="${appIcon.m === "light"}" onclick="chooseAppIcon('m', 'light')">Hell</button>
        </div>
        <h3 class="sheet-sub">Stil</h3>
        <div class="icon-design-grid" role="group" aria-label="Stil wählen">
            ${ICON_STYLES.map(st => `
                <button type="button" class="icon-design" aria-pressed="${appIcon.s === st.id}" onclick="chooseAppIcon('s', '${st.id}')">
                    <img src="${iconDataUrl({ s: st.id, c: appIcon.c, m: appIcon.m }, 128, false)}" alt="" width="56" height="56">
                    <span>${st.name}</span>
                </button>`).join("")}
        </div>
        <h3 class="sheet-sub">Farbe</h3>
        <div class="swatches" role="group" aria-label="Farbe wählen">
            ${ICON_COLORS.map(cc => `<button type="button" class="swatch${cc.id === "bunt" ? " swatch-rainbow" : ""}" style="--sw:${cc.accent[0]}" aria-pressed="${appIcon.c === cc.id}" aria-label="${cc.name}" onclick="chooseAppIcon('c', '${cc.id}')"></button>`).join("")}
        </div>`;
}

// ===== Vorrückungs-Ampel =====
const AMPEL_ICONS = {
    ok: '<circle cx="12" cy="12" r="9"/><path d="M8 12.5l2.8 2.8L16.5 9"/>',
    warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4M12 17.2v.1"/>',
    fail: '<circle cx="12" cy="12" r="9"/><path d="M9 9l6 6M15 9l-6 6"/>'
};

// Regel: nicht bestanden bei einer 6 oder bei zwei 5ern (Endnote, nur Vorrückungsfächer)
function computeAmpel() {
    const rows = [];
    subjects.forEach(s => {
        if (s.notAdvancement) return;
        const avg = calcSubjectAverage(s);
        if (avg === null) return;
        rows.push({ s, avg, fin: finalGrade(avg) });
    });
    const sixes = rows.filter(r => r.fin === 6);
    const fives = rows.filter(r => r.fin === 5);
    const near = rows.filter(r => r.fin <= 4 && r.avg >= 4.3);
    let status = "ok";
    if (!rows.length) status = "none";
    else if (sixes.length >= 1 || fives.length >= 2) status = "fail";
    else if (fives.length === 1 || near.length >= 1) status = "warn";
    return { status, rows, sixes, fives, near };
}

function renderAmpel() {
    const el = document.getElementById("ampelCard");
    if (!el) return;
    const a = computeAmpel();
    if (a.status === "none") { el.innerHTML = ""; return; }
    const names = (arr) => arr.map(r => `${esc(r.s.name)} (Ø ${fmt(r.avg, 2)})`).join(", ");
    let title, text;
    if (a.status === "fail") {
        title = "Nicht bestanden, wenn es so bleibt";
        const parts = [];
        if (a.sixes.length) parts.push(`Eine 6 in ${names(a.sixes)}.`);
        if (a.fives.length >= 2) parts.push(`${a.fives.length} Fächer mit einer 5: ${names(a.fives)}.`);
        text = parts.join(" ");
    } else if (a.status === "warn") {
        title = "Aufpassen";
        const parts = [];
        if (a.fives.length === 1) parts.push(`Eine 5 in ${names(a.fives)}. Eine zweite 5 oder eine 6 würde das Vorrücken gefährden.`);
        if (a.near.length) parts.push(`Knapp vor einer 5: ${names(a.near)}.`);
        text = parts.join(" ");
    } else {
        title = "Alles im grünen Bereich";
        text = "Keine 5 und keine 6 in den Vorrückungsfächern.";
    }
    el.innerHTML = `
        <section class="ampel ampel-${a.status}" aria-label="Vorrückungs-Ampel">
            <span class="ampel-icon" aria-hidden="true"><svg viewBox="0 0 24 24">${AMPEL_ICONS[a.status]}</svg></span>
            <div class="ampel-text">
                <strong>${title}</strong> <span class="ampel-period">· ${halfLabel()}</span>
                <p>${text}</p>
                <p class="hint">Regel: eine 6 oder zwei 5er in Vorrückungsfächern, jeweils als Endnote (gerundet).</p>
            </div>
        </section>`;
}

// ===== Zielnote-Rechner =====
const openGoalPanels = new Set();
const goalState = new Map();
function rememberGoal(subId, el) { if (el.open) openGoalPanels.add(subId); else openGoalPanels.delete(subId); }

function goalParams(sub) {
    const kinds = kindsFor(sub);
    const st = goalState.get(sub.id) || {};
    const avg = calcSubjectAverage(sub);
    const t = st.t || (avg !== null ? String(Math.min(5, finalGrade(avg))) : "3");
    const lk = lastKind.get(sub.id);
    const kind = kinds.includes(st.kind) ? st.kind : (kinds.includes(lk) ? lk : kinds[0]);
    const w = Number.isFinite(st.w) && st.w > 0 ? st.w : defaultWeight(sub, kind);
    return { t, c: st.c || "", kind, w, kinds };
}

function goalResultHtml(sub) {
    const p = goalParams(sub);
    let limit, label;
    if (p.t === "custom") {
        const v = parseFloat(String(p.c).replace(",", "."));
        if (!(v >= 1 && v <= 6)) return `<p class="hint">Gib einen Ziel-Schnitt zwischen 1 und 6 ein.</p>`;
        limit = v;
        label = `Ø ${fmt(v, 2)}`;
    } else {
        const n = Number(p.t);
        limit = roundMode === "down" ? n + 0.5 : n + 0.5 - 1e-6;
        label = `Endnote ${n} (Ø ${roundMode === "down" ? "bis" : "unter"} ${fmt(n + 0.5, 2)})`;
    }
    const base = gradesOfPeriod(sub);
    const f = (g) => averageOfGrades(sub, base.concat([{ id: -1, base: g, sign: "", label: "", kind: p.kind, weight: p.w, hj: 1 }]));
    const a1 = f(1), a6 = f(6);
    if (a1 > limit + 1e-9) {
        return `<p>Ziel ${label}: Mit einer einzelnen Note nicht mehr erreichbar. Selbst mit einer 1 läge dein Schnitt bei Ø ${fmt(a1, 2)}.</p><p class="hint">Mehrere gute Noten oder ein höherer Faktor helfen.</p>`;
    }
    if (a6 <= limit + 1e-9) {
        return `<p>Ziel ${label}: Schon sicher. Selbst mit einer 6 läge dein Schnitt bei Ø ${fmt(a6, 2)}.</p>`;
    }
    let lo = 1, hi = 6;
    for (let i = 0; i < 50; i++) {
        const mid = (lo + hi) / 2;
        if (f(mid) <= limit) lo = mid; else hi = mid;
    }
    const gi = Math.max(1, Math.min(5, Math.floor(lo + 1e-9)));
    return `<p>Ziel ${label}: Die nächste Note darf höchstens eine <strong>${gi}</strong> sein (rechnerisch bis ${fmt(Math.floor(lo * 100 + 1e-6) / 100, 2)}).</p><p class="hint">Mit einer ${gi} läge dein Schnitt bei Ø ${fmt(f(gi), 2)}.</p>`;
}

function goalPanelHtml(sub) {
    const p = goalParams(sub);
    const opts = [1, 2, 3, 4, 5].map(n => `<option value="${n}" ${p.t === String(n) ? "selected" : ""}>Endnote ${n}</option>`).join("")
        + `<option value="custom" ${p.t === "custom" ? "selected" : ""}>Eigener Schnitt …</option>`;
    const kindOpts = p.kinds.map(k => `<option value="${k}" ${k === p.kind ? "selected" : ""}>${KIND_LABELS[k]}</option>`).join("");
    return `
        <details class="panel" ${openGoalPanels.has(sub.id) ? "open" : ""} ontoggle="rememberGoal(${sub.id}, this)">
            <summary>Zielnote-Rechner</summary>
            <div class="panel-body">
                <p class="hint">Welche Note brauchst du noch? Gerechnet mit den Noten im ${halfLabel()}.</p>
                <div class="form-grid-2">
                    <div class="field">
                        <label for="goalT-${sub.id}">Ziel</label>
                        <select id="goalT-${sub.id}" onchange="calcGoal(${sub.id})">${opts}</select>
                    </div>
                    <div class="field" id="goalCustomWrap-${sub.id}" ${p.t === "custom" ? "" : "hidden"}>
                        <label for="goalC-${sub.id}">Ziel-Schnitt</label>
                        <input type="text" id="goalC-${sub.id}" inputmode="decimal" autocomplete="off" value="${esc(p.c)}" oninput="calcGoal(${sub.id})">
                    </div>
                </div>
                <div class="form-grid-2">
                    ${sub.single ? "" : `<div class="field">
                        <label for="goalK-${sub.id}">Art der nächsten Note</label>
                        <select id="goalK-${sub.id}" onchange="calcGoal(${sub.id}, true)">${kindOpts}</select>
                    </div>`}
                    <div class="field">
                        <label for="goalW-${sub.id}">Faktor</label>
                        <input type="text" id="goalW-${sub.id}" inputmode="decimal" autocomplete="off" value="${factorInputValue(p.w)}" oninput="calcGoal(${sub.id})">
                    </div>
                </div>
                <div class="goal-out" id="goalOut-${sub.id}" aria-live="polite">${goalResultHtml(sub)}</div>
            </div>
        </details>`;
}

function calcGoal(subId, kindChanged) {
    const sub = subjects.find(s => s.id === subId);
    const T = document.getElementById(`goalT-${subId}`);
    if (!sub || !T) return;
    const C = document.getElementById(`goalC-${subId}`);
    const K = document.getElementById(`goalK-${subId}`);
    const W = document.getElementById(`goalW-${subId}`);
    if (kindChanged && K && W) W.value = factorInputValue(defaultWeight(sub, K.value));
    goalState.set(subId, { t: T.value, c: C ? C.value : "", kind: K ? K.value : undefined, w: W ? parseFactor(W.value) : undefined });
    const wrap = document.getElementById(`goalCustomWrap-${subId}`);
    if (wrap) wrap.hidden = T.value !== "custom";
    const out = document.getElementById(`goalOut-${subId}`);
    if (out) out.innerHTML = goalResultHtml(sub);
}

// ===== Notenverlauf (Grafik) =====
const openChartPanels = new Set();
function rememberChart(subId, el) { if (el.open) openChartPanels.add(subId); else openChartPanels.delete(subId); }

function chartPanelHtml(sub, grades) {
    let inner;
    if (grades.length === 0) {
        inner = `<p class="hint">Noch keine Noten im ${halfLabel()}.</p>`;
    } else {
        const arr = grades.slice().sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")) || (a.id - b.id));
        const W = 360, H = 170, L = 24, R = 12, T = 12, B = 26;
        const n = arr.length;
        const x = (i) => (n === 1 ? L + (W - L - R) / 2 : L + i * ((W - L - R) / (n - 1)));
        const y = (v) => T + ((v - 1) / 5) * (H - T - B);
        const avgs = arr.map((_, i) => averageOfGrades(sub, arr.slice(0, i + 1)));
        const lines = [1, 2, 3, 4, 5, 6].map(v =>
            `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" class="gc-grid"/><text x="${L - 6}" y="${y(v) + 3}" class="gc-label" text-anchor="end">${v}</text>`
        ).join("");
        const avgLine = n > 1 ? `<polyline class="gc-avg" points="${avgs.map((a, i) => `${x(i).toFixed(1)},${y(a).toFixed(1)}`).join(" ")}"/>` : "";
        const dots = arr.map((g, i) => {
            const tip = `${g.label} · ${KIND_LABELS[g.kind] || ""} · ${fmtDate(g.date)}${g.note ? " · " + g.note : ""}`;
            return `<circle class="gc-dot" cx="${x(i).toFixed(1)}" cy="${y(g.base).toFixed(1)}" r="5"><title>${esc(tip)}</title></circle>`;
        }).join("");
        const d0 = fmtDate(arr[0].date, false), d1 = fmtDate(arr[n - 1].date, false);
        const axis = n > 1
            ? `<text x="${L}" y="${H - 8}" class="gc-label">${d0}</text><text x="${W - R}" y="${H - 8}" class="gc-label" text-anchor="end">${d1}</text>`
            : `<text x="${x(0)}" y="${H - 8}" class="gc-label" text-anchor="middle">${d0}</text>`;
        inner = `
            <svg class="grade-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Notenverlauf mit ${n} Noten, aktueller Schnitt ${fmt(avgs[n - 1], 2)}">${lines}${avgLine}${dots}${axis}</svg>
            <p class="hint chart-legend"><span class="lg-dot"></span> Note &nbsp; <span class="lg-line"></span> Schnitt nach der jeweiligen Note · 1 oben, 6 unten</p>`;
    }
    return `<details class="panel subject-chart" ${openChartPanels.has(sub.id) ? "open" : ""} ontoggle="rememberChart(${sub.id}, this)"><summary>Notenverlauf</summary><div class="panel-body">${inner}</div></details>`;
}

// ===== Note bearbeiten (Datum, Notiz, Art, Faktor, Halbjahr) =====
let gdSub = null, gdGrade = null;

function openGrade(subId, gradeId) {
    gdSub = subId;
    gdGrade = gradeId;
    renderGradeDialog();
    openDialog("gradeDialog");
}

function renderGradeDialog() {
    const sub = subjects.find(s => s.id === gdSub);
    const g = sub && sub.grades.find(x => x.id === gdGrade);
    const body = document.getElementById("gradeBody");
    if (!g || !body) return;
    const kindOpts = kindsFor(sub).map(k => `<option value="${k}" ${k === g.kind ? "selected" : ""}>${KIND_LABELS[k]}</option>`).join("");
    document.getElementById("gradeTitle").textContent = `Note in ${sub.name}`;
    body.innerHTML = `
        <div class="form-grid-2">
            <div class="field">
                <label for="gdLabel">Note</label>
                <input type="text" id="gdLabel" autocomplete="off" value="${esc(g.label)}">
            </div>
            <div class="field">
                <label for="gdDate">Datum</label>
                <input type="date" id="gdDate" value="${g.date || ""}" onchange="gdDateChanged(this.value)">
            </div>
        </div>
        <div class="field">
            <label for="gdNote">Notiz</label>
            <input type="text" id="gdNote" maxlength="200" autocomplete="off" value="${esc(g.note || "")}">
        </div>
        <div class="form-grid-auto">
            ${sub.single ? "" : `<div class="field"><label for="gdKind">Art</label><select id="gdKind">${kindOpts}</select></div>`}
            <div class="field">
                <label for="gdWeight">Faktor</label>
                <input type="text" id="gdWeight" inputmode="decimal" autocomplete="off" value="${factorInputValue(g.weight)}">
            </div>
            <div class="field">
                <label for="gdHalf">Halbjahr</label>
                <select id="gdHalf"><option value="1" ${g.hj !== 2 ? "selected" : ""}>1. Halbjahr</option><option value="2" ${g.hj === 2 ? "selected" : ""}>2. Halbjahr</option></select>
            </div>
        </div>`;
}

// Bei geändertem Datum das passende Halbjahr vorschlagen (bleibt änderbar)
function gdDateChanged(v) {
    if (halfCfg.auto && parseIso(v)) document.getElementById("gdHalf").value = String(halfForDate(v));
}

function saveGrade() {
    const sub = subjects.find(s => s.id === gdSub);
    const g = sub && sub.grades.find(x => x.id === gdGrade);
    if (!g) return;
    const labelEl = document.getElementById("gdLabel");
    const parsed = parseGradeToken(labelEl.value);
    if (!parsed) { labelEl.setAttribute("aria-invalid", "true"); labelEl.focus(); return; }
    g.base = parsed.base;
    g.sign = parsed.sign;
    g.label = parsed.label;
    const dv = document.getElementById("gdDate").value;
    g.date = parseIso(dv) ? dv : null;
    g.note = document.getElementById("gdNote").value.trim().slice(0, 200);
    const kEl = document.getElementById("gdKind");
    if (kEl && kindsFor(sub).includes(kEl.value)) g.kind = kEl.value;
    const w = parseFactor(document.getElementById("gdWeight").value);
    if (w > 0) g.weight = w;
    g.hj = document.getElementById("gdHalf").value === "2" ? 2 : 1;
    saveSubjects();
    closeDialog("gradeDialog");
    renderSubjects();
    toast("Note gespeichert");
}

function deleteGradeFromDialog() {
    const sub = subjects.find(s => s.id === gdSub);
    if (!sub || !confirm("Diese Note löschen?")) return;
    sub.grades = sub.grades.filter(x => x.id !== gdGrade);
    saveSubjects();
    closeDialog("gradeDialog");
    renderSubjects();
}

// ===== Reihenfolge per Drag & Drop (nur bei "Eigene Reihenfolge") =====
let dragState = null;

function startDrag(e, subId) {
    if (subjectSort !== "manual" || dragState || (e.button !== undefined && e.button !== 0)) return;
    const card = document.getElementById(`subj-${subId}`);
    const container = document.getElementById("subjectsContainer");
    if (!card || !container) return;
    e.preventDefault();
    const handle = e.currentTarget;
    const rect = card.getBoundingClientRect();

    const ghost = card.cloneNode(true);
    ghost.removeAttribute("id");
    ghost.querySelectorAll("[id]").forEach(n => n.removeAttribute("id"));
    ghost.classList.add("drag-ghost");
    ghost.style.width = rect.width + "px";
    ghost.style.left = rect.left + "px";
    ghost.style.top = rect.top + "px";
    document.body.appendChild(ghost);

    const slot = document.createElement("div");
    slot.className = "drag-slot";
    slot.style.height = rect.height + "px";
    card.after(slot);
    card.classList.add("drag-origin");
    document.body.classList.add("is-dragging");

    dragState = { subId, card, container, ghost, slot, handle, pointerId: e.pointerId, dx: e.clientX - rect.left, dy: e.clientY - rect.top, x: e.clientX, y: e.clientY, raf: 0 };
    try { handle.setPointerCapture(e.pointerId); } catch { /* ältere Browser */ }
    handle.addEventListener("pointermove", onDragMove);
    handle.addEventListener("pointerup", onDragEnd);
    handle.addEventListener("pointercancel", onDragCancel);
    document.addEventListener("keydown", onDragKey);
    dragState.raf = requestAnimationFrame(dragTick);
}

function onDragMove(e) {
    if (!dragState) return;
    dragState.x = e.clientX;
    dragState.y = e.clientY;
    updateDrag();
}

function updateDrag() {
    const s = dragState;
    if (!s) return;
    s.ghost.style.left = (s.x - s.dx) + "px";
    s.ghost.style.top = (s.y - s.dy) + "px";
    const over = document.elementsFromPoint(s.x, s.y)
        .find(el => el.classList && el.classList.contains("subject-card") && el !== s.card && el.parentElement === s.container);
    if (!over) return;
    // Liegt der Platzhalter hinter dem Ziel, wandert er davor (nach oben), sonst dahinter
    if (over.compareDocumentPosition(s.slot) & Node.DOCUMENT_POSITION_FOLLOWING) over.before(s.slot);
    else over.after(s.slot);
}

// Automatisches Scrollen am Bildschirmrand, solange gezogen wird
function dragTick() {
    const s = dragState;
    if (!s) return;
    const edge = 70;
    if (s.y < edge) window.scrollBy(0, -14);
    else if (s.y > window.innerHeight - edge) window.scrollBy(0, 14);
    updateDrag();
    s.raf = requestAnimationFrame(dragTick);
}

function onDragEnd() { finishDrag(true); }
function onDragCancel() { finishDrag(false); }
function onDragKey(e) { if (e.key === "Escape") finishDrag(false); }

function finishDrag(commit) {
    const s = dragState;
    if (!s) return;
    dragState = null;
    cancelAnimationFrame(s.raf);
    s.handle.removeEventListener("pointermove", onDragMove);
    s.handle.removeEventListener("pointerup", onDragEnd);
    s.handle.removeEventListener("pointercancel", onDragCancel);
    document.removeEventListener("keydown", onDragKey);
    try { s.handle.releasePointerCapture(s.pointerId); } catch { /* egal */ }

    const order = [];
    [...s.container.children].forEach(ch => {
        if (ch === s.slot) order.push(s.subId);
        else if (ch !== s.card && ch.dataset && ch.dataset.id) order.push(Number(ch.dataset.id));
    });
    s.ghost.remove();
    s.slot.remove();
    s.card.classList.remove("drag-origin");
    document.body.classList.remove("is-dragging");

    if (commit && applyOrder(order)) saveSubjects();
    renderSubjects();
}

// Ordnet die Fächer nach einer Liste von IDs; false, wenn die Liste nicht passt
function applyOrder(order) {
    const map = new Map(subjects.map(s => [s.id, s]));
    const next = order.map(id => map.get(id)).filter(Boolean);
    if (next.length !== subjects.length || new Set(next).size !== subjects.length) return false;
    const changed = next.some((s, i) => s !== subjects[i]);
    subjects = next;
    return changed;
}

// Tastatur: Pfeiltasten am Griff verschieben das Fach
function dragKey(e, subId) {
    const dir = e.key === "ArrowUp" || e.key === "ArrowLeft" ? -1 : (e.key === "ArrowDown" || e.key === "ArrowRight" ? 1 : 0);
    if (!dir) return;
    e.preventDefault();
    moveSubject(subId, dir, true);
}

function presetLabel(p) {
    return (p.type === "haupt" ? `Hauptfach · ${p.ratio}` : "Nebenfach") + (p.notAdvancement ? " · Kein Vorrückungsfach" : "");
}

// ===== Notenarten =====
const KIND_LABELS = { sa: "Schulaufgabe", gross: "Großer LN", schr: "Klein · schriftlich", muend: "Klein · mündlich", note: "Note" };
const KIND_SHORT = { sa: "SA", gross: "Groß", schr: "Schriftl.", muend: "Mündl.", note: "" };

function kindsFor(sub) {
    if (sub.single) return ["note"];
    return sub.type === "haupt" ? ["sa", "schr", "muend"] : ["gross", "schr", "muend"];
}

function fallbackFactors(type, single) {
    if (single) return { note: 1 };
    return type === "haupt" ? { sa: 1, schr: 1, muend: 1 } : { gross: 2, schr: 2, muend: 1 };
}


// ===== Faktoren (auch ⅓ und ⅔) =====
function fmtFactor(w) {
    if (Math.abs(w - 1 / 3) < 1e-6) return "⅓";
    if (Math.abs(w - 2 / 3) < 1e-6) return "⅔";
    return String(Math.round(w * 100) / 100).replace(".", ",");
}

function factorInputValue(w) {
    if (Math.abs(w - 1 / 3) < 1e-6) return "1/3";
    if (Math.abs(w - 2 / 3) < 1e-6) return "2/3";
    return String(Math.round(w * 100) / 100).replace(".", ",");
}

// Akzeptiert 2, 1,5, 0,33 (= ⅓), 0,66 / 0,67 (= ⅔), 1/3, 2/3, ⅓, ⅔
function parseFactor(raw) {
    const s = String(raw ?? "").trim().replace(/\s+/g, "").replace(",", ".");
    if (s === "⅓") return 1 / 3;
    if (s === "⅔") return 2 / 3;
    const m = s.match(/^(\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
    if (m) {
        const v = parseFloat(m[1]) / parseFloat(m[2]);
        return isFinite(v) && v > 0 ? v : NaN;
    }
    if (!/^\d+(\.\d+)?$/.test(s)) return NaN;
    const v = parseFloat(s);
    if (!(v > 0)) return NaN;
    const whole = Math.floor(v), frac = v - whole;
    if (Math.abs(frac - 0.33) < 0.006) return whole + 1 / 3;
    if (Math.abs(frac - 0.66) < 0.006 || Math.abs(frac - 0.67) < 0.006) return whole + 2 / 3;
    return v;
}

let subjects = [];
let currentUser = null;
let deferredInstallPrompt = null;

const SORT_KEY = "notenapp_sort_v1";
const SORT_MODES = ["manual", "name", "best", "worst", "haupt", "color"];
let subjectSort = localStorage.getItem(SORT_KEY);
if (!SORT_MODES.includes(subjectSort)) subjectSort = "manual";
const openSubjects = new Set();   // aufgeklappte Fächer
const lastKind = new Map();       // zuletzt gewählte Art je Fach

function toTechnicalEmail(username) {
    const clean = String(username || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9._-]/g, "_");
    return `${clean || "nutzer"}@notenapp.local`;
}

function extractUsernameFromEmail(email) {
    if (!email) return "Konto";
    return email.split("@")[0];
}

function showApp(userLabel) {
    document.getElementById("authScreen").style.display = "none";
    document.getElementById("appShell").style.display = "flex";
    document.getElementById("userBadge").textContent = `Konto: ${userLabel}`;
    const mu = document.getElementById("menuUser");
    if (mu) mu.textContent = userLabel;
    switchTab("subjects");
}

function showAuth() {
    document.getElementById("appShell").style.display = "none";
    document.getElementById("authScreen").style.display = "flex";
}

let authMode = "login";
let syncTimer = null;

function setAuthStatus(t) { document.getElementById("authStatus").textContent = t; }

function setAuthMode(mode) {
    authMode = mode;
    const reg = mode === "register";
    document.getElementById("authSubmitBtn").textContent = reg ? "Konto erstellen" : "Anmelden";
    document.getElementById("authPassword").autocomplete = reg ? "new-password" : "current-password";
    document.getElementById("authHint").hidden = !reg;
    ["login", "register"].forEach(m => {
        const b = document.getElementById("authTab-" + m);
        b.classList.toggle("active", m === mode);
        b.setAttribute("aria-pressed", m === mode ? "true" : "false");
    });
    setAuthStatus("");
}

function authErrorText(err) {
    const m = (err.message || "").toLowerCase();
    if (m.includes("invalid login")) return "Benutzername oder Passwort falsch.";
    if (m.includes("already registered")) return "Dieser Benutzername ist schon vergeben.";
    if (m.includes("at least")) return "Passwort zu kurz (mind. 6 Zeichen).";
    if (m.includes("rate limit")) return "Zu viele Versuche. Bitte kurz warten.";
    return "Fehlgeschlagen: " + err.message;
}

async function initAuthAndData() {
    if (!sbClient) {
        showAuth();
        setAuthStatus("Server nicht erreichbar. Bitte Verbindung prüfen und neu laden.");
        return;
    }
    // Einmalig registrieren; feuert auch INITIAL_SESSION. Kein await im Callback (Deadlock-Gefahr).
    sbClient.auth.onAuthStateChange((_event, session) => {
        setTimeout(() => handleSession(session), 0);
    });
}

async function handleSession(session) {
    if (session && session.user) {
        if (currentUser && currentUser.id === session.user.id) return; // Token-Refresh
        currentUser = session.user;
        setStorageScope(currentUser.id);
        showApp(extractUsernameFromEmail(currentUser.email));
        await pullCloudState();
    } else {
        currentUser = null;
        setStorageScope(null);
        subjects = [];
        openSubjects.clear();
        lastKind.clear();
        renderSubjects();
        renderArchive();
        showAuth();
    }
}

async function handleAuthSubmit(event) {
    event.preventDefault();
    if (!sbClient) return setAuthStatus("Server nicht erreichbar.");
    const username = document.getElementById("authUsername").value.trim();
    const password = document.getElementById("authPassword").value;
    const btn = document.getElementById("authSubmitBtn");
    if (!username || password.length < 6) return setAuthStatus("Benutzername und mind. 6 Zeichen Passwort nötig.");

    btn.disabled = true;
    setAuthStatus("Bitte warten …");
    const email = toTechnicalEmail(username);
    try {
        const res = authMode === "register"
            ? await sbClient.auth.signUp({ email, password })
            : await sbClient.auth.signInWithPassword({ email, password });
        if (res.error) setAuthStatus(authErrorText(res.error));
        else if (!res.data.session) setAuthStatus("Konto angelegt, aber Supabase verlangt noch eine E-Mail-Bestätigung (dort deaktivieren).");
        else { setAuthStatus(""); document.getElementById("authPassword").value = ""; }
    } catch (_) {
        setAuthStatus("Netzwerkfehler. Bitte erneut versuchen.");
    } finally {
        btn.disabled = false;
    }
}

async function handleLogout() {
    closeDialog("menuDialog");
    await flushCloudState();
    if (sbClient) await sbClient.auth.signOut();
}

// Lokal sofort speichern, Cloud entprellt
function pushCloudState() {
    localStorage.setItem(skey("subjects"), JSON.stringify(subjects));
    localStorage.setItem(skey("meta"), JSON.stringify({ modified: Date.now() }));
    clearTimeout(syncTimer);
    syncTimer = setTimeout(flushCloudState, 800);
}

let syncErrorShown = false;
function notifySyncError() {
    if (syncErrorShown) return;
    syncErrorShown = true;
    toast("Synchronisierung fehlgeschlagen");
}

async function flushCloudState() {
    clearTimeout(syncTimer);
    if (!sbClient || !currentUser || !currentUser.id) return;
    try {
        const { error } = await sbClient.from("user_noten_daten").upsert({
            user_id: currentUser.id,
            subjects,
            archive: getArchive(),
            updated_at: new Date().toISOString()
        }, { onConflict: "user_id" });
        if (error) { console.warn("Cloud-Sync fehlgeschlagen:", error.message); notifySyncError(); }
        else syncErrorShown = false;
    } catch (e) { console.warn("Cloud-Sync offline:", e); }
}

function getLocalModified() {
    try { return JSON.parse(localStorage.getItem(skey("meta")) || "{}").modified || 0; }
    catch { return 0; }
}

async function pullCloudState() {
    loadSubjects();
    renderSubjects();
    renderArchive();
    if (!sbClient || !currentUser || !currentUser.id) return;
    try {
        const { data, error } = await sbClient.from("user_noten_daten")
            .select("subjects, archive, updated_at")
            .eq("user_id", currentUser.id)
            .maybeSingle();
        if (error) throw error;

        if (!data) { await flushCloudState(); return; }                       // neues Konto
        if (getLocalModified() > (Date.parse(data.updated_at) || 0)) {        // offline bearbeitet
            await flushCloudState();
            return;
        }
        if (Array.isArray(data.subjects)) {
            subjects = normalizeSubjects(data.subjects);
            localStorage.setItem(skey("subjects"), JSON.stringify(subjects));
        }
        if (Array.isArray(data.archive)) localStorage.setItem(skey("archive"), JSON.stringify(data.archive));
        renderSubjects();
        renderArchive();
    } catch (e) { console.warn("Cloud-Laden fehlgeschlagen:", e.message || e); }
}

document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") flushCloudState(); });
window.addEventListener("online", flushCloudState);

// --- THEME ---
function initTheme() {
    setTheme(localStorage.getItem(STORAGE_KEYS.theme) || "auto");
}

function setTheme(mode) {
    localStorage.setItem(STORAGE_KEYS.theme, mode);
    document.documentElement.setAttribute("data-theme", mode);
    updateThemeBtn(mode);
}

function updateThemeBtn(mode) {
    document.querySelectorAll("[data-theme-opt]").forEach(b => {
        const on = b.dataset.themeOpt === mode;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
    });
    const dark = mode === "dark" || (mode === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", dark ? "#1a1a1a" : "#ffffff");
}

window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
    updateThemeBtn(localStorage.getItem(STORAGE_KEYS.theme) || "auto");
});

// --- PWA INSTALL ---
window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredInstallPrompt = e;
    const btn = document.getElementById("installBtn");
    if (btn) btn.style.display = "inline-block";
});

document.addEventListener("DOMContentLoaded", () => {
    const btn = document.getElementById("installBtn");
    if (btn) {
        btn.addEventListener("click", async () => {
            if (!deferredInstallPrompt) return;
            deferredInstallPrompt.prompt();
            await deferredInstallPrompt.userChoice;
            deferredInstallPrompt = null;
            btn.style.display = "none";
        });
    }
});

// --- NAVIGATION ---
function switchTab(tabName) {
    document.querySelectorAll(".tab-view").forEach(sec => sec.classList.remove("active"));
    document.querySelectorAll(".nav-btn").forEach(b => { b.classList.remove("active"); b.removeAttribute("aria-current"); });
    document.getElementById("view-" + tabName)?.classList.add("active");
    const btn = document.querySelector(`.nav-btn[data-tab="${tabName}"]`);
    btn?.classList.add("active");
    btn?.setAttribute("aria-current", "page");
    window.scrollTo(0, 0);
}

function switchTool(name) {
    document.querySelectorAll(".tool-panel").forEach(p => { p.hidden = p.dataset.tool !== name; });
    document.querySelectorAll(".seg-btn[data-tool]").forEach(b => {
        const on = b.dataset.tool === name;
        b.classList.toggle("active", on);
        b.setAttribute("aria-pressed", on ? "true" : "false");
    });
}

// --- DIALOGE & TOAST ---
function openDialog(id) {
    const d = document.getElementById(id);
    if (d && !d.open) d.showModal();
}

function closeDialog(id) {
    const d = document.getElementById(id);
    if (d && d.open) d.close();
}

// Klick auf den Hintergrund schließt das Dialogfenster
document.addEventListener("click", (e) => {
    if (e.target instanceof HTMLDialogElement) e.target.close();
});

let toastTimer = null;
function toast(msg) {
    const el = document.getElementById("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
}

window.addEventListener("offline", () => toast("Offline – Änderungen werden lokal gespeichert"));
window.addEventListener("online", () => toast("Wieder online"));

// --- HILFSFUNKTIONEN ---
function esc(s) {
    return String(s ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;");
}

function fmt(num, dec = 2) {
    if (typeof num !== "number" || isNaN(num)) return "–";
    return num.toFixed(dec).replace(".", ",");
}

function roundHalf(v) {
    return Math.round(v * 2) / 2;
}

function parseHalf(raw) {
    const s = String(raw ?? "").trim().replace(",", ".");
    if (!s) return NaN;
    const n = parseFloat(s);
    return isNaN(n) ? NaN : roundHalf(n);
}

function parseGradeToken(rawToken) {
    const t = String(rawToken ?? "").trim().replace(/[−–—]/g, "-"); // iOS-Sonderstriche
    const m = t.match(/^([1-6])([+-])?$/);
    if (!m) return null;
    return { base: parseInt(m[1], 10), sign: m[2] || "", label: `${m[1]}${m[2] || ""}` };
}

function parseStrictDigits1to6(raw) {
    const res = [];
    for (const ch of String(raw || "")) {
        if (ch >= "1" && ch <= "6") res.push(parseInt(ch, 10));
    }
    return res;
}

function saveSubjects() {
    pushCloudState();
}

const SCHEMA = 3;

// Alte Daten: früher "großer LN" -> jetzt "klein schriftlich", früher "kleiner LN" -> jetzt "klein mündlich"
function shiftOldKind(k) {
    if (k === "gross") return "schr";
    if (k === "klein" || k === "schr") return "muend";
    return k;
}

// Schützt die App vor kaputten oder fremden Daten (Cloud, Verlauf, localStorage)
function normalizeSubjects(list) {
    if (!Array.isArray(list)) return [];
    return list.filter(s => s && typeof s === "object").map(s => {
        const type = s.type === "neben" ? "neben" : "haupt";
        const single = !!s.single;
        const kinds = kindsFor({ type, single });
        const fb = fallbackFactors(type, single);
        const defW = {};
        kinds.forEach(k => { const v = Number(s.defW && s.defW[k]); defW[k] = v > 0 ? v : fb[k]; });
        const migrate = s.schema !== SCHEMA;

        const nameKey = String(s.name ?? "").trim().toLowerCase();
        const byName = SUBJECT_PRESETS.find(p => p.name.toLowerCase() === nameKey);
        const preset = (typeof s.preset === "string" && s.preset) ? s.preset : (byName ? byName.key : undefined);

        const presetObj = preset ? SUBJECT_PRESETS.find(p => p.key === preset) : null;
        const nm = String(s.name ?? "Fach");
        let color = validColor(s.color) ? normColor(s.color) : (presetObj ? presetObj.color : colorFromName(nm));
        if (presetObj && (LEGACY_COLORS[presetObj.key] || []).includes(color)) color = presetObj.color;
        const icon = validIcon(s.icon) ? String(s.icon).trim() : (presetObj ? presetObj.icon : defaultIconFor(nm));

        const out = {
            id: s.id ?? uid(),
            name: nm,
            color,
            icon,
            type,
            single,
            ratio: s.ratio === "2:1" ? "2:1" : "1:1",
            notAdvancement: !!s.notAdvancement,
            defW,
            schema: SCHEMA,
            grades: (Array.isArray(s.grades) ? s.grades : [])
                .filter(g => g && Number.isInteger(g.base) && g.base >= 1 && g.base <= 6)
                .map(g => {
                    const k = migrate ? shiftOldKind(g.kind) : g.kind;
                    return {
                        id: g.id ?? uid(),
                        base: g.base,
                        sign: g.sign === "+" || g.sign === "-" ? g.sign : "",
                        label: String(g.label ?? g.base),
                        kind: kinds.includes(k) ? k : kinds[0],
                        weight: Number(g.weight) > 0 ? Number(g.weight) : 1,
                        hj: g.hj === 2 ? 2 : 1,
                        date: parseIso(g.date) ? g.date : dateFromId(g.id),
                        note: String(g.note ?? "").slice(0, 200)
                    };
                })
        };
        if (preset) out.preset = preset;
        return out;
    });
}

function loadSubjects() {
    try { subjects = normalizeSubjects(JSON.parse(localStorage.getItem(skey("subjects")))); }
    catch { subjects = []; }
}

// --- VORLAGEN & FÄCHER ---
function renderPresets() {
    const grid = document.getElementById("presetSubjectsGrid");
    if (!grid) return;
    const have = new Set(subjects.map(s => s.name.toLowerCase()));
    grid.innerHTML = SUBJECT_PRESETS.map((p, idx) => {
        const added = have.has(p.name.toLowerCase());
        return `
            <button type="button" class="preset-card${added ? " is-added" : ""}" ${added ? "disabled" : ""} onclick="addFromPreset(${idx})">
                <span class="subj-badge${scClass(p.color)}" style="${scStyle(p.color)}" aria-hidden="true">${iconHtml(p.icon, p.name)}</span>
                <span class="preset-text">
                    <span class="preset-title">${esc(p.name)}</span>
                    <span class="preset-ratio">${esc(presetLabel(p))}</span>
                </span>
                <span class="preset-add" aria-hidden="true">${added ? "✓" : "+"}</span>
                <span class="sr-only">${added ? "bereits angelegt" : "hinzufügen"}</span>
            </button>`;
    }).join("");
}

function addFromPreset(idx) {
    const p = SUBJECT_PRESETS[idx];
    if (!p) return;
    subjects.push({
        id: uid(),
        name: p.name,
        preset: p.key,
        schema: SCHEMA,
        color: p.color,
        icon: p.icon,
        type: p.type,
        single: !!p.single,
        ratio: p.type === "haupt" ? (p.ratio || "2:1") : "1:1",
        notAdvancement: !!p.notAdvancement,
        defW: { ...p.factors },
        grades: []
    });
    saveSubjects();
    renderSubjects();
    toast(`${p.name} hinzugefügt`);
}

function toggleNewSubDefaults() {
    const type = document.getElementById("newSubType").value;
    document.getElementById("newSubRatio").disabled = (type !== "haupt");
}

function addSubject() {
    const nameInput = document.getElementById("newSubName");
    const name = nameInput.value.trim();
    if (!name) { nameInput.setAttribute("aria-invalid", "true"); nameInput.focus(); return; }
    nameInput.removeAttribute("aria-invalid");

    const type = document.getElementById("newSubType").value;
    const ratio = document.getElementById("newSubRatio").value;
    const notAdv = document.getElementById("newSubNotAdv").checked;
    const single = document.getElementById("newSubSingle").checked;

    const newSub = {
        id: uid(),
        schema: SCHEMA,
        color: newSubColor,
        icon: newSubIcon || defaultIconFor(name),
        name,
        type,
        ratio: type === "haupt" ? ratio : "1:1",
        notAdvancement: notAdv,
        single,
        defW: fallbackFactors(type, single),
        grades: []
    };
    subjects.push(newSub);
    openSubjects.add(newSub.id);

    nameInput.value = "";
    document.getElementById("newSubNotAdv").checked = false;
    document.getElementById("newSubSingle").checked = false;
    newSubIcon = "";
    newSubColor = DEFAULT_NEW_COLOR;
    renderNewSubPickers();
    saveSubjects();
    renderSubjects();
    closeDialog("addSubjectDialog");
    toast(`${name} hinzugefügt`);
}

function deleteSubject(subId) {
    if (!confirm("Fach samt allen Noten löschen?")) return;
    openSubjects.delete(subId);
    lastKind.delete(subId);
    subjects = subjects.filter(s => s.id !== subId);
    saveSubjects();
    renderSubjects();
}

function toggleSubjectNotAdv(subId) {
    const sub = subjects.find(s => s.id === subId);
    if (!sub) return;
    sub.notAdvancement = !sub.notAdvancement;
    saveSubjects();
    renderSubjects();
}

function updateSubjectRatio(subId, newRatio) {
    const sub = subjects.find(s => s.id === subId);
    if (!sub) return;
    sub.ratio = newRatio;
    saveSubjects();
    renderSubjects();
}

function defaultWeight(sub, kind) {
    const v = Number(sub.defW && sub.defW[kind]);
    return v > 0 ? v : fallbackFactors(sub.type, sub.single)[kind] || 1;
}

function onKindChange(subId) {
    const sub = subjects.find(s => s.id === subId);
    if (!sub) return;
    const kind = document.getElementById(`kindSel-${subId}`).value;
    lastKind.set(subId, kind);
    document.getElementById(`weightInp-${subId}`).value = factorInputValue(defaultWeight(sub, kind));
}

function addGradeToSubject(subId) {
    const sub = subjects.find(s => s.id === subId);
    if (!sub) return;

    const gInput = document.getElementById(`gradeInp-${subId}`);
    const kindSel = document.getElementById(`kindSel-${subId}`);
    const wInput = document.getElementById(`weightInp-${subId}`);

    const parsed = parseGradeToken(gInput.value);
    if (!parsed) { gInput.setAttribute("aria-invalid", "true"); gInput.focus(); return; }
    gInput.removeAttribute("aria-invalid");

    const allowed = kindsFor(sub);
    const kind = kindSel && allowed.includes(kindSel.value) ? kindSel.value : allowed[0];
    let w = parseFactor(wInput.value);
    if (isNaN(w) || w <= 0) w = defaultWeight(sub, kind);

    const dateEl = document.getElementById(`gradeDate-${subId}`);
    const noteEl = document.getElementById(`gradeNote-${subId}`);
    const date = dateEl && parseIso(dateEl.value) ? dateEl.value : todayIso();
    const grade = {
        id: uid(),
        base: parsed.base,
        sign: parsed.sign,
        label: parsed.label,
        kind,
        weight: w,
        hj: halfCfg.auto ? halfForDate(date) : (viewHalf === "2" ? 2 : 1),
        date,
        note: noteEl ? noteEl.value.trim().slice(0, 200) : ""
    };
    sub.grades.push(grade);

    gInput.value = "";
    lastKind.set(subId, kind);
    openSubjects.add(subId);
    saveSubjects();
    renderSubjects();
    document.getElementById(`gradeInp-${subId}`)?.focus();   // direkt die nächste Note eintippen
    if (viewHalf !== "all" && String(grade.hj) !== viewHalf) toast(`Note im ${grade.hj}. Halbjahr gespeichert`);
}

function updateGradeWeight(subId, gradeId, rawW) {
    const sub = subjects.find(s => s.id === subId);
    if (!sub) return;
    const g = sub.grades.find(x => x.id === gradeId);
    if (!g) return;
    const w = parseFactor(rawW);
    if (!isNaN(w) && w > 0) {
        g.weight = w;
        saveSubjects();
        renderSubjects();
    }
}

function updateGradeKind(subId, gradeId, kind) {
    const sub = subjects.find(s => s.id === subId);
    const g = sub && sub.grades.find(x => x.id === gradeId);
    if (!g || !kindsFor(sub).includes(kind)) return;
    g.kind = kind;
    saveSubjects();
    renderSubjects();
}

function updateDefaultWeight(subId, kind, rawW) {
    const sub = subjects.find(s => s.id === subId);
    if (!sub || !kindsFor(sub).includes(kind)) return;
    const w = parseFactor(rawW);
    if (isNaN(w) || w <= 0) { renderSubjects(); return; }
    sub.defW = { ...(sub.defW || {}), [kind]: w };
    saveSubjects();
    renderSubjects();
    toast("Standard-Faktor gespeichert");
}

function applyDefaultsToAll(subId) {
    const sub = subjects.find(s => s.id === subId);
    if (!sub || !sub.grades.length) return;
    if (!confirm("Alle vorhandenen Noten dieses Fachs auf die Standard-Faktoren setzen?")) return;
    sub.grades.forEach(g => { g.weight = defaultWeight(sub, g.kind); });
    saveSubjects();
    renderSubjects();
    toast("Faktoren übertragen");
}

// ===== Fach mit Vorlage abgleichen =====
function findPreset(sub) {
    return sub.preset ? (SUBJECT_PRESETS.find(p => p.key === sub.preset) || null) : null;
}

function mapKind(kind, type, single) {
    if (single) return "note";
    const toKinds = kindsFor({ type, single: false });
    if (toKinds.includes(kind)) return kind;
    if (kind === "sa" && type === "neben") return "gross";
    if (kind === "gross" && type === "haupt") return "sa";
    return toKinds[0];
}

// Berechnet, was sich beim Aktualisieren ändern würde (ändert selbst nichts)
function buildPresetPlan(sub, overrideAll) {
    const p = findPreset(sub);
    if (!p) return null;
    const type = p.type;
    const single = !!p.single;
    const ratio = type === "haupt" ? (p.ratio || "2:1") : "1:1";
    const notAdvancement = !!p.notAdvancement;
    const tKinds = kindsFor({ type, single });
    const fb = fallbackFactors(type, single);
    const defW = {};
    tKinds.forEach(k => { const v = Number(p.factors && p.factors[k]); defW[k] = v > 0 ? v : fb[k]; });

    const yn = (b) => (b ? "ja" : "nein");
    const typeLabel = (t) => (t === "haupt" ? "Hauptfach" : "Nebenfach");
    const settings = [];
    if (sub.type !== type) settings.push({ label: "Fachart", from: typeLabel(sub.type), to: typeLabel(type) });
    if (!!sub.single !== single) settings.push({ label: "Nur eine Notenart", from: yn(!!sub.single), to: yn(single) });
    if (type === "haupt" && (sub.type !== "haupt" || sub.ratio !== ratio)) {
        settings.push({ label: "Verhältnis SA : kleine LN", from: sub.type === "haupt" ? sub.ratio.replace(":", " : ") : "–", to: ratio.replace(":", " : ") });
    }
    if (!!sub.notAdvancement !== notAdvancement) settings.push({ label: "Kein Vorrückungsfach", from: yn(!!sub.notAdvancement), to: yn(notAdvancement) });

    const oldKinds = kindsFor(sub);
    const factors = [];
    new Set([...oldKinds, ...tKinds]).forEach(k => {
        const from = oldKinds.includes(k) ? defaultWeight(sub, k) : null;
        const to = tKinds.includes(k) ? defW[k] : null;
        if (from !== null && to !== null && Math.abs(from - to) < 1e-9) return;
        factors.push({ label: KIND_LABELS[k], from, to });
    });

    const grades = sub.grades.map(g => {
        const newKind = mapKind(g.kind, type, single);
        const isDefault = Math.abs(g.weight - defaultWeight(sub, g.kind)) < 1e-9;
        const newWeight = (isDefault || overrideAll) ? defW[newKind] : g.weight;
        return {
            g, newKind, newWeight, isDefault,
            kindChanged: newKind !== g.kind,
            weightChanged: Math.abs(newWeight - g.weight) > 1e-9
        };
    });
    const changedGrades = grades.filter(x => x.kindChanged || x.weightChanged);
    const customDiff = grades.filter(x => !x.isDefault && Math.abs(defW[x.newKind] - x.g.weight) > 1e-9);

    return {
        preset: p, type, single, ratio, notAdvancement, defW,
        settings, factors, grades, changedGrades, customDiff,
        hasChanges: settings.length + factors.length + changedGrades.length > 0
    };
}

let updateSubId = null;
let updateOverrideAll = false;

function openPresetUpdate(subId) {
    updateSubId = subId;
    updateOverrideAll = false;
    renderPresetUpdate();
    openDialog("updateDialog");
}

function toggleUpdateOverride(on) {
    updateOverrideAll = !!on;
    renderPresetUpdate();
    document.getElementById("updOverride")?.focus();
}

function renderPresetUpdate() {
    const sub = subjects.find(s => s.id === updateSubId);
    const body = document.getElementById("updateBody");
    const btn = document.getElementById("updateConfirmBtn");
    if (!sub || !body) return;
    const plan = buildPresetPlan(sub, updateOverrideAll);
    document.getElementById("updateTitle").textContent = `Fach aktualisieren: ${sub.name}`;
    if (!plan) {
        body.innerHTML = `<div class="info-box">Zu diesem Fach gibt es keine Vorlage mehr.</div>`;
        btn.hidden = true;
        return;
    }
    btn.hidden = !plan.hasChanges;

    const f = (v) => (v === null ? "–" : fmtFactor(v));
    const row = (label, from, to) => `<li><span>${esc(label)}</span><span class="upd-change">${esc(from)} <b aria-label="wird zu">→</b> ${esc(to)}</span></li>`;

    let html = `<p class="hint">Vorlage: <strong>${esc(plan.preset.name)}</strong> · Deine Notenwerte bleiben unverändert, es ändern sich nur Einstellungen, Notenarten und Faktoren.</p>`;
    if (!plan.hasChanges) html += `<div class="info-box">Dieses Fach entspricht bereits der Vorlage.</div>`;

    if (plan.settings.length) {
        html += `<h3 class="sheet-sub">Einstellungen</h3><ul class="update-list">${plan.settings.map(s => row(s.label, s.from, s.to)).join("")}</ul>`;
    }
    if (plan.factors.length) {
        html += `<h3 class="sheet-sub">Standard-Faktoren (für neue Noten)</h3><ul class="update-list">${plan.factors.map(x => row(x.label, f(x.from), f(x.to))).join("")}</ul>`;
    }
    if (sub.grades.length) {
        html += `<h3 class="sheet-sub">Eingetragene Noten</h3>`;
        if (plan.changedGrades.length) {
            const shown = plan.changedGrades.slice(0, 10);
            html += `<p class="hint">${plan.changedGrades.length} von ${sub.grades.length} Noten ändern sich:</p><ul class="update-list">`;
            html += shown.map(x => {
                const parts = [];
                if (x.kindChanged) parts.push(`${KIND_LABELS[x.g.kind]} → ${KIND_LABELS[x.newKind]}`);
                if (x.weightChanged) parts.push(`Faktor ${fmtFactor(x.g.weight)} → ${fmtFactor(x.newWeight)}`);
                return `<li><strong>${esc(x.g.label)}</strong><span class="upd-change">${esc(parts.join(" · "))}</span></li>`;
            }).join("");
            if (plan.changedGrades.length > shown.length) html += `<li class="hint">… und ${plan.changedGrades.length - shown.length} weitere</li>`;
            html += `</ul>`;
        } else {
            html += `<p class="hint">Keine eingetragene Note muss geändert werden.</p>`;
        }
        if (plan.customDiff.length) {
            html += `<label class="checkbox-row"><input type="checkbox" id="updOverride" ${updateOverrideAll ? "checked" : ""} onchange="toggleUpdateOverride(this.checked)"><span>Auch ${plan.customDiff.length} Noten mit eigenem Faktor überschreiben</span></label>`;
            if (!updateOverrideAll) html += `<p class="hint">Noten mit selbst geändertem Faktor bleiben sonst unverändert.</p>`;
        }
    }
    body.innerHTML = html;
}

function applyPresetUpdate() {
    const sub = subjects.find(s => s.id === updateSubId);
    const plan = sub && buildPresetPlan(sub, updateOverrideAll);
    if (!plan || !plan.hasChanges) { closeDialog("updateDialog"); return; }
    sub.type = plan.type;
    sub.single = plan.single;
    sub.ratio = plan.ratio;
    sub.notAdvancement = plan.notAdvancement;
    sub.defW = { ...plan.defW };
    plan.grades.forEach(x => { x.g.kind = x.newKind; x.g.weight = x.newWeight; });
    lastKind.delete(sub.id);
    saveSubjects();
    closeDialog("updateDialog");
    renderSubjects();
    toast(`${sub.name} aktualisiert`);
}

function removeGradeFromSubject(subId, gradeId) {
    const sub = subjects.find(s => s.id === subId);
    if (!sub) return;
    sub.grades = sub.grades.filter(x => x.id !== gradeId);
    saveSubjects();
    renderSubjects();
}

function averageOfGrades(sub, grades) {
    if (!grades || grades.length === 0) return null;

    const weightedMean = (arr) => {
        let num = 0, den = 0;
        for (const x of arr) {
            num += x.base * x.weight;
            den += x.weight;
        }
        return den > 0 ? num / den : null;
    };

    if (sub.type === "haupt") {
        const saAvg = weightedMean(grades.filter(g => g.kind === "sa"));
        const smAvg = weightedMean(grades.filter(g => g.kind !== "sa"));
        if (saAvg !== null && smAvg !== null) {
            const [fSa, fSm] = sub.ratio === "2:1" ? [2, 1] : [1, 1];
            return (saAvg * fSa + smAvg * fSm) / (fSa + fSm);
        }
        return saAvg !== null ? saAvg : smAvg;
    }

    return weightedMean(grades);
}

function gradesOfPeriod(sub, half = viewHalf) {
    return (sub.grades || []).filter(g => half === "all" || g.hj === Number(half));
}

function calcSubjectAverage(sub, half = viewHalf) {
    return averageOfGrades(sub, gradesOfPeriod(sub, half));
}

function updateGradeHalf(subId, gradeId, hj) {
    const sub = subjects.find(s => s.id === subId);
    const g = sub && sub.grades.find(x => x.id === gradeId);
    if (!g) return;
    g.hj = Number(hj) === 2 ? 2 : 1;
    saveSubjects();
    renderSubjects();
}

const openWeightPanels = new Set();
function rememberPanel(subId, el) { el.open ? openWeightPanels.add(subId) : openWeightPanels.delete(subId); }

function setSubjectSort(value) {
    subjectSort = SORT_MODES.includes(value) ? value : "manual";
    localStorage.setItem(SORT_KEY, subjectSort);
    renderSubjects();
}

function getSortedSubjects() {
    const list = subjects.map((s, i) => ({ s, i, avg: calcSubjectAverage(s), ck: colorSortKey(s.color) }));
    const byColor = (a, b) => (a.ck[0] - b.ck[0]) || (a.ck[1] - b.ck[1]);
    const tie = (a, b) => byColor(a, b) || a.i - b.i;          // gleiche Werte: nach Farbe, dann Reihenfolge
    const same = (x, y) => Math.abs(x - y) < 1e-6;
    const byAvg = (dir) => (a, b) => {
        if (a.avg === null && b.avg === null) return tie(a, b);
        if (a.avg === null) return 1;
        if (b.avg === null) return -1;
        return same(a.avg, b.avg) ? tie(a, b) : dir * (a.avg - b.avg);
    };
    if (subjectSort === "name") list.sort((a, b) => a.s.name.localeCompare(b.s.name, "de") || tie(a, b));
    else if (subjectSort === "best") list.sort(byAvg(1));
    else if (subjectSort === "worst") list.sort(byAvg(-1));
    else if (subjectSort === "haupt") list.sort((a, b) => (a.s.type === "haupt" ? 0 : 1) - (b.s.type === "haupt" ? 0 : 1) || tie(a, b));
    else if (subjectSort === "color") list.sort(tie);
    return list;
}

function moveSubject(subId, dir, focusHandle) {
    const i = subjects.findIndex(s => s.id === subId);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= subjects.length) return;
    [subjects[i], subjects[j]] = [subjects[j], subjects[i]];
    saveSubjects();
    renderSubjects();
    document.getElementById(`subj-${subId}`)?.scrollIntoView({ block: "nearest" });
    if (focusHandle) document.querySelector(`#subj-${subId} .drag-handle`)?.focus();
}

function toggleSubject(subId) {
    const card = document.getElementById(`subj-${subId}`);
    if (!card) return;
    const open = !openSubjects.has(subId);
    if (open) openSubjects.add(subId); else openSubjects.delete(subId);
    card.classList.toggle("is-open", open);
    card.querySelector(".subject-toggle").setAttribute("aria-expanded", open ? "true" : "false");
    card.querySelector(".subject-body").hidden = !open;
    updateToggleAllBtn();
}

function toggleAllSubjects() {
    const allOpen = subjects.length > 0 && subjects.every(s => openSubjects.has(s.id));
    openSubjects.clear();
    if (!allOpen) subjects.forEach(s => openSubjects.add(s.id));
    renderSubjects();
}

function updateToggleAllBtn() {
    const btn = document.getElementById("toggleAllBtn");
    if (!btn) return;
    const allOpen = subjects.length > 0 && subjects.every(s => openSubjects.has(s.id));
    btn.textContent = allOpen ? "Alle zuklappen" : "Alle aufklappen";
}

function renderSubjects() {
    const container = document.getElementById("subjectsContainer");
    const allAvgs = [];
    const advAvgs = [];

    const toolbar = document.getElementById("subjectToolbar");
    if (toolbar) toolbar.hidden = subjects.length === 0;
    const sortSel = document.getElementById("subjectSort");
    if (sortSel) sortSel.value = subjectSort;

    if (!subjects.length) {
        container.innerHTML = `
            <div class="empty-state">
                <p><strong>Noch keine Fächer</strong></p>
                <p class="hint">Wähle Vorlagen oder lege ein eigenes Fach an.</p>
                <button type="button" class="btn btn-primary" onclick="openDialog('addSubjectDialog')">Fach hinzufügen</button>
            </div>`;
    } else {
        container.innerHTML = getSortedSubjects().map(({ s: sub, i: pos, avg }) => {
            if (avg !== null) {
                allAvgs.push(avg);
                if (!sub.notAdvancement) advAvgs.push(avg);
            }

            const isOpen = openSubjects.has(sub.id);
            const canDrag = subjectSort === "manual" && subjects.length > 1;
            const gradesView = sub.grades.filter(g => viewHalf === "all" || g.hj === Number(viewHalf));
            const n = gradesView.length;
            const total = sub.grades.length;
            const kindKeys = kindsFor(sub);
            const wanted = lastKind.get(sub.id);
            const curKind = kindKeys.includes(wanted) ? wanted : kindKeys[0];
            const kindOptions = kindKeys.map(k => `<option value="${k}" ${k === curKind ? "selected" : ""}>${KIND_LABELS[k]}</option>`).join("");
            const defW = defaultWeight(sub, curKind);
            const preset = findPreset(sub);
            const updPlan = preset ? buildPresetPlan(sub, false) : null;
            const hasUpd = !!(updPlan && updPlan.hasChanges);

            const pillsHtml = gradesView.map(g => {
                const kTxt = KIND_SHORT[g.kind] || "";
                return `
                    <span class="grade-pill">
                        <button type="button" class="pill-main" aria-label="Note ${esc(g.label)} bearbeiten" onclick="openGrade(${sub.id}, ${g.id})">
                            <strong>${esc(g.label)}</strong>
                            <span class="cat-mini">${kTxt ? kTxt + " · " : ""}×${fmtFactor(g.weight)}</span>
                            ${g.note ? `<span class="note-dot" aria-hidden="true"></span><span class="sr-only">mit Notiz</span>` : ""}
                        </button>
                        <button type="button" class="del-x" aria-label="Note ${esc(g.label)} löschen" onclick="removeGradeFromSubject(${sub.id}, ${g.id})">×</button>
                    </span>`;
            }).join("");

            const weightRows = gradesView.map(g => `
                <tr>
                    <td><strong>${esc(g.label)}</strong></td>
                    ${sub.single ? "" : `<td><select class="inline-sel" aria-label="Art der Note ${esc(g.label)}" onchange="updateGradeKind(${sub.id}, ${g.id}, this.value)">${
                        kindKeys.map(k => `<option value="${k}" ${k === g.kind ? "selected" : ""}>${KIND_LABELS[k]}</option>`).join("")
                    }</select></td>`}
                    <td><input type="text" inputmode="decimal" autocomplete="off" class="inline-num" aria-label="Faktor für Note ${esc(g.label)}" value="${factorInputValue(g.weight)}" onchange="updateGradeWeight(${sub.id}, ${g.id}, this.value)"></td>
                    <td><select class="inline-sel" aria-label="Halbjahr der Note ${esc(g.label)}" onchange="updateGradeHalf(${sub.id}, ${g.id}, this.value)"><option value="1" ${g.hj !== 2 ? "selected" : ""}>1</option><option value="2" ${g.hj === 2 ? "selected" : ""}>2</option></select></td>
                </tr>`).join("");

            const subLine = [
                sub.type === "haupt" ? `Hauptfach ${sub.ratio}` : "Nebenfach",
                `${n} ${n === 1 ? "Note" : "Noten"}`,
                sub.notAdvancement ? "nicht vorrückungsrelevant" : ""
            ].filter(Boolean).join(" · ");

            return `
                <article class="subject-card${isOpen ? " is-open" : ""}${scClass(sub.color)}" id="subj-${sub.id}" data-id="${sub.id}" style="${scStyle(sub.color)}">
                    <h3 class="subject-head">
                        ${canDrag ? `<button type="button" class="drag-handle" aria-label="${esc(sub.name)} verschieben: ziehen oder Pfeiltasten benutzen" onpointerdown="startDrag(event, ${sub.id})" onkeydown="dragKey(event, ${sub.id})"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="6" r="1.7"/><circle cx="15" cy="6" r="1.7"/><circle cx="9" cy="12" r="1.7"/><circle cx="15" cy="12" r="1.7"/><circle cx="9" cy="18" r="1.7"/><circle cx="15" cy="18" r="1.7"/></svg></button>` : ""}
                        <button type="button" class="subject-toggle" aria-expanded="${isOpen}" aria-controls="subj-body-${sub.id}" onclick="toggleSubject(${sub.id})">
                            <span class="subj-badge" aria-hidden="true">${iconHtml(sub.icon, sub.name)}</span>
                            <span class="subject-info">
                                <span class="subject-name">${esc(sub.name)}</span>
                                <span class="subject-sub">${esc(subLine)}${hasUpd ? ` <span class="update-badge">Update</span>` : ""}</span>
                            </span>
                            <span class="subject-avg-num"><span class="sr-only">Schnitt </span>${avg !== null ? fmt(avg, 2) : "–"}</span>
                            <span class="chevron" aria-hidden="true"></span>
                        </button>
                    </h3>

                    <div class="subject-body" id="subj-body-${sub.id}" ${isOpen ? "" : "hidden"}>
                        ${n ? `<div class="grade-chips">${pillsHtml}</div>` : `<p class="hint empty-hint">${viewHalf === "all" ? "Noch keine Noten eingetragen." : `Noch keine Noten im ${halfLabel()}.`}</p>`}

                        ${viewHalf === "all" && !halfCfg.auto ? `<p class="hint">Zum Eintragen oben ein Halbjahr wählen.</p>` : `
                        <div class="add-grade-row${sub.single ? " single" : ""}">
                            <div class="field">
                                <label for="gradeInp-${sub.id}">Note</label>
                                <input type="text" id="gradeInp-${sub.id}" inputmode="text" autocomplete="off" autocapitalize="off" enterkeyhint="done" onkeydown="if(event.key==='Enter')addGradeToSubject(${sub.id})">
                            </div>
                            ${sub.single ? "" : `
                            <div class="field">
                                <label for="kindSel-${sub.id}">Art</label>
                                <select id="kindSel-${sub.id}" onchange="onKindChange(${sub.id})">${kindOptions}</select>
                            </div>`}
                            <div class="field">
                                <label for="weightInp-${sub.id}">Faktor</label>
                                <input type="text" id="weightInp-${sub.id}" inputmode="decimal" autocomplete="off" value="${factorInputValue(defW)}">
                            </div>
                            <button type="button" class="btn btn-primary add-btn" onclick="addGradeToSubject(${sub.id})" aria-label="Note zu ${esc(sub.name)} eintragen">Eintragen</button>
                        </div>
                        <details class="panel add-more">
                            <summary>Datum &amp; Notiz (optional)</summary>
                            <div class="panel-body">
                                <div class="form-grid-2">
                                    <div class="field"><label for="gradeDate-${sub.id}">Datum</label><input type="date" id="gradeDate-${sub.id}" value="${todayIso()}"></div>
                                    <div class="field"><label for="gradeNote-${sub.id}">Notiz</label><input type="text" id="gradeNote-${sub.id}" maxlength="200" autocomplete="off"></div>
                                </div>
                                <p class="hint">${halfCfg.auto ? "Das Halbjahr ergibt sich aus dem Datum." : "Die Note kommt ins gewählte Halbjahr."}</p>
                            </div>
                        </details>`}

                        <p class="hint tend-hint">Faktoren wie 0,33 und 0,66 zählen als ⅓ und ⅔.</p>

                        ${chartPanelHtml(sub, gradesView)}
                        ${goalPanelHtml(sub)}

                        <details class="panel subject-settings" ${openWeightPanels.has(sub.id) ? "open" : ""} ontoggle="rememberPanel(${sub.id}, this)">
                            <summary>Einstellungen</summary>
                            <div class="panel-body">
                                <div class="setting-row">
                                    <span class="setting-label">Aussehen</span>
                                    <div class="appearance-row">
                                        <span class="subj-badge${scClass(sub.color)}" style="${scStyle(sub.color)}" aria-hidden="true">${iconHtml(sub.icon, sub.name)}</span>
                                        <button type="button" class="btn btn-sm" onclick="openAppearance(${sub.id})">Farbe &amp; Icon ändern</button>
                                    </div>
                                </div>
                                ${preset ? `
                                    <div class="setting-row">
                                        <span class="setting-label">Vorlage</span>
                                        <div class="preset-link">
                                            <span class="hint">Aus Vorlage „${esc(preset.name)}“${hasUpd ? " · Änderungen verfügbar" : ""}</span>
                                            <button type="button" class="btn btn-sm${hasUpd ? " btn-primary" : ""}" onclick="openPresetUpdate(${sub.id})">Fach aktualisieren</button>
                                        </div>
                                    </div>` : ""}
                                <div class="setting-row">
                                    <label class="checkbox-row">
                                        <input type="checkbox" ${sub.notAdvancement ? "checked" : ""} onchange="toggleSubjectNotAdv(${sub.id})">
                                        <span>Kein Vorrückungsfach</span>
                                    </label>
                                </div>
                                ${sub.type === "haupt" ? `
                                    <div class="setting-row">
                                        <label for="ratio-${sub.id}">Verhältnis Schulaufgabe : kleiner LN</label>
                                        <select id="ratio-${sub.id}" onchange="updateSubjectRatio(${sub.id}, this.value)">
                                            <option value="2:1" ${sub.ratio === "2:1" ? "selected" : ""}>2 : 1</option>
                                            <option value="1:1" ${sub.ratio === "1:1" ? "selected" : ""}>1 : 1</option>
                                        </select>
                                    </div>` : ""}
                                <div class="setting-row">
                                    <span class="setting-label">Standard-Faktor für neue Noten</span>
                                    <div class="factor-grid">
                                        ${kindKeys.map(k => `
                                            <div class="field">
                                                <label for="defW-${sub.id}-${k}">${sub.single ? "Faktor" : KIND_LABELS[k]}</label>
                                                <input type="text" inputmode="decimal" autocomplete="off" id="defW-${sub.id}-${k}" value="${factorInputValue(defaultWeight(sub, k))}" onchange="updateDefaultWeight(${sub.id}, '${k}', this.value)">
                                            </div>`).join("")}
                                    </div>
                                    ${total ? `<button type="button" class="btn btn-sm" onclick="applyDefaultsToAll(${sub.id})">Auf vorhandene Noten übertragen</button>` : ""}
                                </div>
                                ${n ? `
                                    <div class="setting-row">
                                        <span class="setting-label">Faktoren der Noten</span>
                                        <div class="table-wrap">
                                            <table>
                                                <thead><tr><th>Note</th>${sub.single ? "" : "<th>Art</th>"}<th>Faktor</th><th>HJ</th></tr></thead>
                                                <tbody>${weightRows}</tbody>
                                            </table>
                                        </div>
                                    </div>` : ""}
                                ${subjectSort === "manual" && subjects.length > 1 ? `
                                    <div class="setting-row">
                                        <span class="setting-label">Reihenfolge</span>
                                        <div class="toolbar" style="margin-bottom:0;">
                                            <button type="button" class="btn btn-sm" ${pos > 0 ? "" : "disabled"} onclick="moveSubject(${sub.id}, -1)">↑ Nach oben</button>
                                            <button type="button" class="btn btn-sm" ${pos < subjects.length - 1 ? "" : "disabled"} onclick="moveSubject(${sub.id}, 1)">↓ Nach unten</button>
                                        </div>
                                    </div>` : ""}
                                <button type="button" class="btn btn-danger btn-block" onclick="deleteSubject(${sub.id})">Fach löschen</button>
                            </div>
                        </details>
                    </div>
                </article>`;
        }).join("");
    }

    const allEl = document.getElementById("overallAvgAll");
    const allMeta = document.getElementById("overallMetaAll");
    const advEl = document.getElementById("overallAvgAdv");
    const advMeta = document.getElementById("overallMetaAdv");

    if (allAvgs.length > 0) {
        allEl.textContent = fmt(allAvgs.reduce((a, b) => a + b, 0) / allAvgs.length, 2);
        allMeta.textContent = `${allAvgs.length} Fächer · ${halfLabel()}`;
    } else {
        allEl.textContent = "–";
        allMeta.textContent = "Keine Noten";
    }

    if (advAvgs.length > 0) {
        advEl.textContent = fmt(advAvgs.reduce((a, b) => a + b, 0) / advAvgs.length, 2);
        advMeta.textContent = `${advAvgs.length} Fächer · ${halfLabel()}`;
    } else {
        advEl.textContent = "–";
        advMeta.textContent = "Keine Fächer";
    }

    renderPresets();
    updateToggleAllBtn();
    renderAmpel();
}

// --- VERTEILUNG ---
const distCats = ["open", "open", "open", "open", "open", "open"];
const distExact = [null, null, null, null, null, null];

function renderDistFilters() {
    const catG = document.getElementById("distCatGrid");
    const exG = document.getElementById("distExactGrid");
    if (!catG || !exG) return;

    catG.innerHTML = distCats.map((st, i) => {
        const lbl = st === "must" ? "≥1×" : (st === "none" ? "0×" : "?");
        const txt = st === "must" ? "mindestens einmal" : (st === "none" ? "ausgeschlossen" : "offen");
        const cls = st === "must" ? "cat-pill state-must" : (st === "none" ? "cat-pill state-none" : "cat-pill");
        return `<button type="button" class="${cls}" onclick="cycleDistCat(${i})" aria-label="Note ${i + 1}: ${txt}">${i + 1}: ${lbl}</button>`;
    }).join("");

    exG.innerHTML = distExact.map((v, i) => `
        <div class="mini-exact">
            <label for="dex-${i}">${i + 1} genau</label>
            <input type="number" id="dex-${i}" min="0" max="60" step="1" value="${v ?? ""}" oninput="setDistExact(${i}, this.value)">
        </div>
    `).join("");
}

function cycleDistCat(i) {
    const order = ["open", "must", "none"];
    distCats[i] = order[(order.indexOf(distCats[i]) + 1) % 3];
    if (distCats[i] !== "none" && distExact[i] === 0) distExact[i] = null;   // sonst Widerspruch "≥1×" vs. "genau 0"
    if (distCats[i] === "none" && distExact[i] > 0) distExact[i] = 0;
    renderDistFilters();
    runDistribution();
}

function setDistExact(i, raw) {
    const t = raw.trim();
    if (!t) distExact[i] = null;
    else {
        const n = parseInt(t, 10);
        distExact[i] = (!isNaN(n) && n >= 0) ? Math.floor(n) : null;
    }
    if (distExact[i] > 0 && distCats[i] === "none") {
        distCats[i] = "open";
        renderDistFilters();
    }
    runDistribution();
}

function applyDistPreset(p) {
    if (p === "all") {
        for (let i = 0; i < 6; i++) {
            if (distExact[i] === 0) distExact[i] = null;
            distCats[i] = "must";
        }
    } else if (p === "no6") {
        distCats[5] = "none"; distExact[5] = 0;
    } else if (p === "no56") {
        distCats[4] = "none"; distExact[4] = 0;
        distCats[5] = "none"; distExact[5] = 0;
    } else {
        for (let i = 0; i < 6; i++) { distCats[i] = "open"; distExact[i] = null; }
    }
    renderDistFilters();
    runDistribution();
}

const logFact = [0];
for (let i = 1; i <= 150; i++) logFact[i] = logFact[i - 1] + Math.log(i);

function normCDF(x) {
    const s = x < 0 ? -1 : 1;
    const ax = Math.abs(x) / Math.SQRT2;
    const t = 1 / (1 + 0.3275911 * ax);
    const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-ax * ax);
    return 0.5 * (1 + s * erf);
}

function calibratedPrior(mean, sigma, mask) {
    const bounds = [-Infinity, 1.5, 2.5, 3.5, 4.5, 5.5, Infinity];
    const empW = [0.96, 1.04, 1.08, 1.02, 0.88, 0.58];
    const pForMu = (mu) => {
        const raw = [];
        let sum = 0;
        for (let g = 0; g < 6; g++) {
            if (!mask[g]) { raw.push(0); continue; }
            const pLow = bounds[g] === -Infinity ? 0 : normCDF((bounds[g] - mu) / sigma);
            const pHigh = bounds[g + 1] === Infinity ? 1 : normCDF((bounds[g + 1] - mu) / sigma);
            const p = Math.max(1e-7, (pHigh - pLow) * empW[g]);
            raw.push(p);
            sum += p;
        }
        return sum > 0 ? raw.map(x => x / sum) : mask.map(m => (m ? 1 : 0));
    };
    let lo = -1, hi = 8;
    for (let k = 0; k < 30; k++) {
        const mid = 0.5 * (lo + hi);
        let expM = 0;
        pForMu(mid).forEach((p, idx) => expM += (idx + 1) * p);
        if (expM < mean) lo = mid; else hi = mid;
    }
    return pForMu(0.5 * (lo + hi));
}

let distTimer = null;
function scheduleDist() {
    clearTimeout(distTimer);
    distTimer = setTimeout(runDistribution, 150);
}

function runDistribution() {
    const out = document.getElementById("distOutput");
    const sigma = parseFloat(document.getElementById("distSigma").value);
    document.getElementById("distSigmaVal").textContent = fmt(sigma);

    const N = parseInt(document.getElementById("distN").value, 10);
    const avgRaw = document.getElementById("distAvg").value.trim().replace(",", ".");
    const known = parseStrictDigits1to6(document.getElementById("distKnown").value);

    if (isNaN(N) || !avgRaw || isNaN(Number(avgRaw))) {
        out.innerHTML = `<div class="info-box">Anzahl der Arbeiten und Schnitt eingeben.</div>`;
        return;
    }
    if (N < 1 || N > 60) {
        out.innerHTML = `<div class="info-box err-box">1 bis 60 Arbeiten möglich.</div>`;
        return;
    }
    const targetAvg = parseFloat(avgRaw);
    if (targetAvg < 1 || targetAvg > 6) {
        out.innerHTML = `<div class="info-box err-box">Schnitt zwischen 1,0 und 6,0.</div>`;
        return;
    }
    if (known.length > N) {
        out.innerHTML = `<div class="info-box err-box">Mehr bekannte Noten als Arbeiten.</div>`;
        return;
    }

    const knownCounts = [0, 0, 0, 0, 0, 0];
    known.forEach(g => knownCounts[g - 1]++);

    const minCounts = [0, 0, 0, 0, 0, 0];
    const maxCounts = [N, N, N, N, N, N];
    const mask = [true, true, true, true, true, true];
    let fixedN = 0, fixedSum = 0;

    for (let g = 0; g < 6; g++) {
        if (distExact[g] !== null) {
            if (knownCounts[g] > distExact[g]) {
                out.innerHTML = `<div class="info-box err-box">Widerspruch bei Note ${g + 1}.</div>`;
                return;
            }
            minCounts[g] = distExact[g];
            maxCounts[g] = distExact[g];
            if (distExact[g] === 0) mask[g] = false;
        } else if (distCats[g] === "none") {
            if (knownCounts[g] > 0) {
                out.innerHTML = `<div class="info-box err-box">Widerspruch bei Note ${g + 1}.</div>`;
                return;
            }
            minCounts[g] = 0; maxCounts[g] = 0; mask[g] = false;
        } else {
            minCounts[g] = Math.max(knownCounts[g], distCats[g] === "must" ? 1 : 0);
            maxCounts[g] = N;
        }
        fixedN += minCounts[g];
        fixedSum += minCounts[g] * (g + 1);
    }

    if (fixedN > N) {
        out.innerHTML = `<div class="info-box err-box">Vorgaben überschreiten N.</div>`;
        return;
    }

    const dec = avgRaw.includes(".") ? Math.min(4, avgRaw.split(".")[1].length) : 0;
    let minSum, maxSum;
    if (dec === 0) {
        const ex = Math.round(targetAvg * N);
        if (Math.abs(ex / N - targetAvg) > 1e-6) {
            out.innerHTML = `<div class="info-box err-box">Schnitt nicht erreichbar.</div>`;
            return;
        }
        minSum = ex; maxSum = ex;
    } else {
        const tol = 0.5 * Math.pow(10, -dec);
        minSum = Math.ceil((targetAvg - tol) * N - 1e-9);
        maxSum = Math.floor((targetAvg + tol - 1e-9) * N);
    }

    const remN = N - fixedN;
    const remMinS = minSum - fixedSum;
    const remMaxS = maxSum - fixedSum;
    const flex = [];
    for (let g = 0; g < 6; g++) if (maxCounts[g] > minCounts[g]) flex.push(g + 1);

    if (remN === 0) {
        if (fixedSum < minSum || fixedSum > maxSum) {
            out.innerHTML = `<div class="info-box err-box">Schnitt passt nicht.</div>`;
            return;
        }
    } else if (flex.length === 0 || remMaxS < remN * flex[0] || remMinS > remN * flex[flex.length - 1]) {
        out.innerHTML = `<div class="info-box err-box">Keine Verteilung möglich.</div>`;
        return;
    }

    const probs = calibratedPrior(targetAvg, sigma, mask);
    const logP = probs.map(p => (p > 0 ? Math.log(p) : -Infinity));
    const targetVar = sigma * sigma;
    let truncated = false;
    const candidates = [];
    const remC = [0, 0, 0, 0, 0, 0];

    const evalTotal = (tot) => {
        let sum = 0;
        for (let g = 0; g < 6; g++) sum += tot[g] * (g + 1);
        const avg = sum / N;
        let logM = logFact[N], vSum = 0, sSum = 0;
        for (let g = 0; g < 6; g++) {
            const c = tot[g];
            if (c > 0) {
                const d = (g + 1) - avg;
                vSum += c * d * d;
                sSum += c * d * d * d;
                logM -= logFact[c];
                if (isFinite(logP[g])) logM += c * logP[g];
            }
        }
        const v = vSum / N;
        const std = Math.sqrt(v);
        const skew = std > 1e-6 ? (sSum / N) / Math.pow(std, 3) : 0;
        const score = logM - Math.abs(v - targetVar) * N * 0.45 - Math.abs(avg - targetAvg) * N * 0.4;
        candidates.push({ counts: tot, avg, std, skew, score });
    };

    if (remN === 0) evalTotal([...minCounts]);
    else {
        const dfs = (pos, left, sMin, sMax) => {
            if (candidates.length >= 120000) { truncated = true; return; }
            const gr = flex[pos], idx = gr - 1, cap = maxCounts[idx] - minCounts[idx];
            if (pos === flex.length - 1) {
                if (left <= cap && left * gr >= sMin && left * gr <= sMax) {
                    remC[idx] = left;
                    evalTotal([
                        minCounts[0] + remC[0], minCounts[1] + remC[1], minCounts[2] + remC[2],
                        minCounts[3] + remC[3], minCounts[4] + remC[4], minCounts[5] + remC[5]
                    ]);
                }
                return;
            }
            const nextMin = flex[pos + 1], hiRem = flex[flex.length - 1];
            const minC = Math.max(0, Math.ceil((left * nextMin - sMax) / (nextMin - gr)));
            const maxC = Math.min(left, cap, Math.floor((left * hiRem - sMin) / (hiRem - gr)));
            for (let c = minC; c <= maxC; c++) {
                remC[idx] = c;
                dfs(pos + 1, left - c, sMin - c * gr, sMax - c * gr);
            }
        };
        dfs(0, remN, remMinS, remMaxS);
    }

    if (!candidates.length) {
        out.innerHTML = `<div class="info-box err-box">Keine Verteilung gefunden.</div>`;
        return;
    }

    candidates.sort((a, b) => b.score - a.score);
    const maxSc = candidates[0].score;
    let sumExp = 0;
    const wArr = new Float64Array(candidates.length);
    for (let i = 0; i < candidates.length; i++) {
        wArr[i] = Math.exp(candidates[i].score - maxSc);
        sumExp += wArr[i];
    }

    const skewF = document.getElementById("distSkewFilter").value;
    const spreadF = document.getElementById("distSpreadFilter").value;
    const filtered = [];
    for (let i = 0; i < candidates.length; i++) {
        const it = candidates[i];
        if (skewF === "light" && !(it.skew > 0.15)) continue;
        if (skewF === "heavy" && !(it.skew < -0.15)) continue;
        if (skewF === "balanced" && !(Math.abs(it.skew) <= 0.55)) continue;
        if (spreadF === "tight" && !(it.std <= 0.95)) continue;
        if (spreadF === "medium" && !(it.std >= 0.90 && it.std <= 1.35)) continue;
        if (spreadF === "wide" && !(it.std >= 1.25)) continue;
        filtered.push({ it, idx: i });
    }

    if (!filtered.length) {
        out.innerHTML = `<div class="info-box err-box">Keine Treffer für den Filter.</div>`;
        return;
    }

    const topP = (wArr[filtered[0].idx] / sumExp) * 100;
    const cardsHtml = filtered.slice(0, 10).map(({ it, idx }, r) => {
        const p = (wArr[idx] / sumExp) * 100;
        const seq = [];
        for (let g = 0; g < 6; g++) {
            const kC = knownCounts[g];
            const eC = it.counts[g] - kC;
            for (let k = 0; k < kC; k++) seq.push(`<span class="g-known">${g + 1}</span>`);
            for (let e = 0; e < eC; e++) seq.push(`<span class="g-est">${g + 1}</span>`);
        }
        const maxC = Math.max(...it.counts, 1);
        return `
            <li class="dist-card">
                <div class="dist-head">
                    <span class="dist-rank">${r + 1}</span>
                    <div class="dist-meta">
                        <strong>${fmt(p, 1)} %</strong>
                        <span>Ø ${fmt(it.avg)} · Streuung ±${fmt(it.std)}</span>
                    </div>
                </div>
                <div class="dist-bar" aria-hidden="true"><span style="width:${Math.max(2, Math.min(100, (p / topP) * 100)).toFixed(1)}%"></span></div>
                <div class="dist-counts">
                    ${it.counts.map((c, g) => `
                        <div class="dist-count${c === 0 ? " zero" : ""}">
                            <span class="dist-note"><span class="sr-only">Note </span>${g + 1}</span>
                            <strong>${c}×</strong>
                            <i style="width:${Math.round((c / maxC) * 100)}%"></i>
                        </div>`).join("")}
                </div>
                <div class="seq-line">${seq.join("")}</div>
            </li>`;
    }).join("");

    out.innerHTML = `
        <p class="result-summary">
            ${filtered.length.toLocaleString("de-DE")} Treffer${truncated ? " (Suche bei 120.000 Kandidaten abgebrochen, Ergebnis unvollständig)" : ""} · die 10 wahrscheinlichsten
            <span class="legend"><span class="g-known">1</span> = bekannte Note</span>
        </p>
        <ol class="dist-list">${cardsHtml}</ol>
    `;
}

// --- PUNKTE-SCHLÜSSEL ---
const DEF_PCT = [92, 81, 67, 50, 30, 0];
let keyRows = [
    { grade: "1", pct: 92, pts: 0, locked: false },
    { grade: "2", pct: 81, pts: 0, locked: false },
    { grade: "3", pct: 67, pts: 0, locked: false },
    { grade: "4", pct: 50, pts: 0, locked: false },
    { grade: "5", pct: 30, pts: 0, locked: false },
    { grade: "6", pct: 0,  pts: 0, locked: true }
];

function syncKeyFromMax() {
    const maxP = parseHalf(document.getElementById("keyMaxPts").value);
    if (!isNaN(maxP) && maxP >= 0.5) {
        for (let i = 0; i < 6; i++) {
            keyRows[i].pts = Math.min(maxP, Math.max(0, roundHalf((keyRows[i].pct / 100) * maxP)));
        }
        for (let i = 1; i < 6; i++) {
            if (keyRows[i].pts > keyRows[i - 1].pts) keyRows[i].pts = keyRows[i - 1].pts;
        }
    }
    renderKeyTable();
}

function resetKeyTable() {
    for (let i = 0; i < 6; i++) {
        keyRows[i].pct = DEF_PCT[i];
        keyRows[i].locked = (i === 5);
    }
    syncKeyFromMax();
}

function editKeyPts(idx, raw) {
    const maxP = parseHalf(document.getElementById("keyMaxPts").value);
    const val = parseHalf(raw);
    if (isNaN(maxP) || maxP < 0.5 || isNaN(val)) return;

    const clamped = Math.min(maxP, Math.max(0, val));
    const delta = clamped - keyRows[idx].pts;
    keyRows[idx].pts = clamped;
    keyRows[idx].pct = (clamped / maxP) * 100;

    if (delta !== 0) {
        const free = [];
        for (let i = 0; i < 5; i++) if (i !== idx && !keyRows[i].locked) free.push(i);
        if (free.length) {
            const step = roundHalf(delta / free.length);
            free.forEach(u => {
                const nPts = Math.min(maxP, Math.max(0, roundHalf(keyRows[u].pts + step)));
                keyRows[u].pts = nPts;
                keyRows[u].pct = (nPts / maxP) * 100;
            });
        }
    }
    for (let i = 1; i < 6; i++) {
        if (keyRows[i].pts > keyRows[i - 1].pts) {
            keyRows[i].pts = keyRows[i - 1].pts;
            keyRows[i].pct = (keyRows[i].pts / maxP) * 100;
        }
    }
    keyRows[5].pts = 0; keyRows[5].pct = 0;
    renderKeyTable();
}

function editKeyPct(idx, raw) {
    const maxP = parseHalf(document.getElementById("keyMaxPts").value);
    const p = parseFloat(String(raw).replace(",", "."));
    if (isNaN(maxP) || maxP < 0.5 || isNaN(p)) return;
    editKeyPts(idx, roundHalf((Math.min(100, Math.max(0, p)) / 100) * maxP));
}

function toggleKeyLock(idx) {
    keyRows[idx].locked = !keyRows[idx].locked;
    renderKeyTable();
}

function renderKeyTable() {
    const maxP = parseHalf(document.getElementById("keyMaxPts").value);
    const gotP = parseHalf(document.getElementById("keyGotPts").value);
    const sumEl = document.getElementById("keySummary");
    const bodyEl = document.getElementById("keyTableBody");

    if (isNaN(maxP) || maxP < 0.5) {
        sumEl.innerHTML = "";
        bodyEl.innerHTML = "";
        return;
    }

    let hitIdx = -1;
    if (!isNaN(gotP) && gotP >= 0 && gotP <= maxP) {
        hitIdx = keyRows.findIndex(r => gotP >= r.pts - 1e-9);
        if (hitIdx === -1) hitIdx = 5;
        const pct = (gotP / maxP) * 100;
        const nextLine = hitIdx > 0
            ? `Noch ${fmt(Math.max(0, roundHalf(keyRows[hitIdx - 1].pts - gotP)), 1)} Pkt. bis Note ${keyRows[hitIdx - 1].grade}`
            : "Beste Note erreicht";
        sumEl.innerHTML = `
            <div class="key-result">
                <div class="key-grade" aria-hidden="true">${keyRows[hitIdx].grade}</div>
                <div>
                    <strong>Note ${keyRows[hitIdx].grade}</strong>
                    <div class="hint">${fmt(gotP, 1)} / ${fmt(maxP, 1)} Pkt. (${fmt(pct, 1)} %)</div>
                    <div class="hint">${nextLine}</div>
                </div>
            </div>`;
    } else {
        sumEl.innerHTML = "";
    }

    bodyEl.innerHTML = keyRows.map((r, i) => `
        <tr style="${i === hitIdx ? "background:var(--primary-soft);" : ""}">
            <td><strong>Note ${r.grade}</strong></td>
            <td><input type="number" class="inline-num" aria-label="Prozent ab Note ${r.grade}" step="0.5" min="0" max="100" value="${r.pct.toFixed(1)}" onchange="editKeyPct(${i}, this.value)"> %</td>
            <td><input type="number" class="inline-num" aria-label="Punkte ab Note ${r.grade}" step="0.5" min="0" max="${maxP}" value="${r.pts.toFixed(1)}" onchange="editKeyPts(${i}, this.value)"> Pkt.</td>
            <td><button type="button" class="btn btn-sm" aria-pressed="${r.locked}" aria-label="Grenze für Note ${r.grade} fixieren" onclick="toggleKeyLock(${i})">${r.locked ? "Fix" : "Auto"}</button></td>
        </tr>
    `).join("");
}

// --- VERGLEICH ---
function calcSeriesStats(arr) {
    if (!arr.length) return null;
    const mean = arr.reduce((a, b) => a + b, 0) / arr.length;
    let v = 0, s = 0;
    arr.forEach(x => {
        const d = x - mean;
        v += d * d;
        s += d * d * d;
    });
    const std = Math.sqrt(v / arr.length);
    const skew = std > 1e-6 ? (s / arr.length) / Math.pow(std, 3) : 0;
    return { n: arr.length, mean, std, skew };
}

function updateComparison() {
    const a = calcSeriesStats(parseStrictDigits1to6(document.getElementById("cmpA").value));
    const b = calcSeriesStats(parseStrictDigits1to6(document.getElementById("cmpB").value));
    const out = document.getElementById("cmpOutput");
    if (!a && !b) { out.innerHTML = ""; return; }

    const diff = (a && b) ? `${b.mean - a.mean >= 0 ? "+" : ""}${fmt(b.mean - a.mean)}` : "–";
    out.innerHTML = `
        <div class="table-wrap">
            <table>
                <thead><tr><th>Wert</th><th>A</th><th>B</th><th>B−A</th></tr></thead>
                <tbody>
                    <tr><td>Anzahl</td><td>${a ? a.n : "–"}</td><td>${b ? b.n : "–"}</td><td>${(a && b) ? (b.n - a.n) : "–"}</td></tr>
                    <tr><td>Schnitt</td><td><strong>${a ? fmt(a.mean) : "–"}</strong></td><td><strong>${b ? fmt(b.mean) : "–"}</strong></td><td><strong>${diff}</strong></td></tr>
                    <tr><td>Streuung</td><td>${a ? "±" + fmt(a.std) : "–"}</td><td>${b ? "±" + fmt(b.std) : "–"}</td><td>${(a && b) ? fmt(b.std - a.std) : "–"}</td></tr>
                    <tr><td>Schiefe</td><td>${a ? fmt(a.skew) : "–"}</td><td>${b ? fmt(b.skew) : "–"}</td><td>${(a && b) ? fmt(b.skew - a.skew) : "–"}</td></tr>
                </tbody>
            </table>
        </div>
    `;
}

// --- VERLAUF ---
function getArchive() {
    try { return JSON.parse(localStorage.getItem(skey("archive"))) || []; }
    catch { return []; }
}

function setArchive(list) {
    localStorage.setItem(skey("archive"), JSON.stringify(list));
    pushCloudState();
}

function saveFullSnapshot() {
    const inp = document.getElementById("archiveName");
    const title = inp.value.trim() || new Date().toLocaleDateString("de-DE");
    const snap = {
        id: Date.now(),
        title,
        subjects: JSON.parse(JSON.stringify(subjects)),
        dist: {
            n: document.getElementById("distN").value,
            avg: document.getElementById("distAvg").value,
            sigma: document.getElementById("distSigma").value,
            known: document.getElementById("distKnown").value
        },
        key: {
            maxPts: document.getElementById("keyMaxPts").value,
            gotPts: document.getElementById("keyGotPts").value,
            rows: JSON.parse(JSON.stringify(keyRows))
        }
    };
    const list = getArchive();
    list.unshift(snap);
    inp.value = "";
    setArchive(list.slice(0, 25));
    renderArchive();
    toast("Stand gespeichert");
}

function loadSnapshot(id) {
    const snap = getArchive().find(x => x.id === id);
    if (!snap) return;
    if (!confirm("Aktuelle Fächer werden durch diesen Stand ersetzt. Fortfahren?")) return;

    if (Array.isArray(snap.subjects)) {
        subjects = normalizeSubjects(JSON.parse(JSON.stringify(snap.subjects)));
        openSubjects.clear();
        saveSubjects();
        renderSubjects();
    }
    if (snap.dist) {
        document.getElementById("distN").value = snap.dist.n || "";
        document.getElementById("distAvg").value = snap.dist.avg || "";
        document.getElementById("distSigma").value = snap.dist.sigma || "1.00";
        document.getElementById("distKnown").value = snap.dist.known || "";
        runDistribution();
    }
    if (snap.key) {
        document.getElementById("keyMaxPts").value = snap.key.maxPts || "";
        document.getElementById("keyGotPts").value = snap.key.gotPts || "";
        if (Array.isArray(snap.key.rows) && snap.key.rows.length === 6) {
            keyRows = JSON.parse(JSON.stringify(snap.key.rows));
        }
        renderKeyTable();
    }
    switchTab("subjects");
    toast("Stand geladen");
}

function deleteSnapshot(id) {
    if (!confirm("Gespeicherten Stand löschen?")) return;
    setArchive(getArchive().filter(x => x.id !== id));
    renderArchive();
}

function renderArchive() {
    const list = getArchive();
    const el = document.getElementById("archiveList");
    if (!list.length) {
        el.innerHTML = `<div class="empty-state"><p><strong>Noch nichts gespeichert</strong></p><p class="hint">Speichere oben den aktuellen Stand deiner Fächer.</p></div>`;
        return;
    }
    el.innerHTML = list.map(item => {
        const avgs = (item.subjects || []).map(s => calcSubjectAverage(s, "all")).filter(a => a !== null);
        const avg = avgs.length ? avgs.reduce((a, b) => a + b, 0) / avgs.length : null;
        const date = new Date(item.id).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "numeric" });
        return `
            <div class="archive-card">
                <div class="archive-info">
                    <strong>${esc(item.title)}</strong>
                    <div class="hint">${date} · ${(item.subjects || []).length} Fächer${avg !== null ? " · Ø " + fmt(avg) : ""}</div>
                </div>
                <div class="archive-actions">
                    <button type="button" class="btn btn-primary btn-sm" onclick="loadSnapshot(${item.id})">Laden</button>
                    <button type="button" class="btn btn-sm btn-danger" onclick="deleteSnapshot(${item.id})">Löschen</button>
                </div>
            </div>`;
    }).join("");
}

// --- START ---
initTheme();
document.documentElement.setAttribute("data-vibe", vibe);
updateVibeBtn();
syncAutoHalf();
updateHalfBtns();
updateHalfSettingsUi();
updateRoundBtn();
document.documentElement.setAttribute("data-cols", listCols);
updateColsBtn();
applyAppIcon();
toggleNewSubDefaults();
renderNewSubPickers();
renderPresets();
loadSubjects();
renderSubjects();
renderDistFilters();
runDistribution();
renderKeyTable();
updateComparison();
renderArchive();
initAuthAndData();
