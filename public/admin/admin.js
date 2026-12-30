/* Knoxville Express content editor. Talks to /api/admin/content and /api/admin/save.
   Vanilla JS, no build step. To add an editable field, add it to SECTIONS. */

const $ = (sel, root = document) => root.querySelector(sel);

const state = {
  mode: "mock",
  repo: "",
  branch: "main",
  photos: [],
  photoUrls: {},
  newImages: {}, // filename -> base64 (uploads queued this session)
  deletes: [],
  dirty: false,
};

// ---- What can be edited ----------------------------------------------------
// [key, label, type]. type: text (default) | textarea | photo | lines | list
const SECTIONS = [
  { id: "settings", label: "Site Settings", cards: [
    { title: "Contact & sign-up", fields: [
      ["email", "Email address"], ["phone", "Phone number"],
      ["tryoutForm", "Tryout sign-up form link"], ["formspreeId", "Contact form ID (the part after /f/ at Formspree)"],
    ] },
    { title: "Social media links", path: "social", fields: [
      ["facebook", "Facebook"], ["instagram", "Instagram"], ["twitter", "X"], ["tiktok", "TikTok"],
    ] },
  ] },
  { id: "home", label: "Homepage", cards: [
    { title: "Banner", path: "hero", fields: [
      ["headline", "Headline"], ["intro", "Intro", "textarea"], ["photo", "Background photo", "photo"], ["photoAlt", "Photo description"],
    ] },
    { title: "Latest news", fields: [["news", "News item", "list", [["title", "Title"], ["body", "Text", "textarea"]]]] },
    { title: "Sponsors", fields: [["sponsors", "Sponsor", "list", [["name", "Name"], ["url", "Website"]]]] },
  ] },
  { id: "about", label: "About", cards: [
    { title: "About page", fields: [
      ["photo", "Photo", "photo"], ["photoAlt", "Photo description"], ["story", "Our story", "textarea"],
      ["mission", "Our mission", "textarea"], ["ageGroups", "Age groups", "textarea"], ["costs", "Season costs", "textarea"],
    ] },
  ] },
  { id: "alumni", label: "Alumni", cards: [
    { title: "College alumni", note: "Get each player's OK before posting their photo or details.", fields: [
      ["players", "Player", "list", [["name", "Name"], ["college", "College"], ["details", "Bio", "textarea"], ["photo", "Photo", "photo"], ["logo", "School logo", "photo"]]],
    ] },
  ] },
  { id: "teams", label: "Teams", cards: [
    { title: "Teams", note: "Get a parent's OK before posting a child's name or photo. First name, last initial and number is a safe default.", fields: [
      ["teams", "Team", "list", [
        ["ageGroup", "Age group"], ["name", "Team name"], ["coaches", "Coaches"], ["record", "Season record"],
        ["roster", "Roster (one player per line)", "textarea"], ["photo", "Photo", "photo"], ["photoAlt", "Photo description"],
      ]],
    ] },
  ] },
  { id: "schedule", label: "Schedule", cards: [
    { title: "Tournaments", fields: [["tournaments", "Tournament", "list", [["date", "Date"], ["name", "Event"], ["location", "Location"], ["teams", "Teams"]]]] },
    { title: "Practices", fields: [["practices", "Practice", "list", [["day", "Day"], ["time", "Time"], ["field", "Field"], ["team", "Team"]]]] },
  ] },
  { id: "tryouts", label: "Tryouts", cards: [
    { title: "Next tryout", fields: [
      ["nextDate", "Date"], ["nextTime", "Time"], ["location", "Location"], ["locationNote", "Good to know"], ["ages", "Age groups"],
      ["flyer", "Flyer", "photo"], ["flyerAlt", "Flyer description"],
    ] },
    { title: "Details", fields: [["howItWorks", "How it works (one step per line)", "lines"], ["whatToBring", "What to bring (one item per line)", "lines"]] },
  ] },
];

// ---- Rendering -------------------------------------------------------------
function control(obj, [key, label, type = "text", sub]) {
  if (type === "photo") {
    const wrap = document.createElement("div");
    wrap.className = "field";
    wrap.innerHTML = `<label>${esc(label)}</label>`;
    wrap.appendChild(photoPicker({ current: obj[key], allowNone: true, onChange: (v) => (obj[key] = v || "") }));
    return wrap;
  }
  if (type === "lines") {
    return field({ label, type: "textarea" }, (obj[key] || []).join("\n"),
      (v) => (obj[key] = v.split("\n").map((l) => l.trim()).filter(Boolean)));
  }
  if (type === "list") return list((obj[key] = obj[key] || []), label, sub);
  return field({ label, type }, obj[key], (v) => (obj[key] = v));
}

// Add, remove and reorder a list of items.
function list(arr, noun, fields) {
  const wrap = document.createElement("div");
  const draw = () => {
    wrap.innerHTML = "";
    arr.forEach((item, i) => {
      const el = document.createElement("div");
      el.className = "team open";
      el.innerHTML =
        `<div class="team-head"><span class="title">${esc(noun)} ${i + 1}</span>` +
        `<button type="button" class="icon-btn" title="Move up">↑</button>` +
        `<button type="button" class="icon-btn" title="Move down">↓</button>` +
        `<button type="button" class="icon-btn danger" title="Remove">✕</button></div>`;
      const [up, down, remove] = el.querySelectorAll("button");
      const changed = () => { markDirty(); draw(); };
      const move = (j) => {
        if (j < 0 || j >= arr.length) return;
        [arr[i], arr[j]] = [arr[j], arr[i]];
        changed();
      };
      up.addEventListener("click", () => move(i - 1));
      down.addEventListener("click", () => move(i + 1));
      remove.addEventListener("click", () => {
        if (confirm(`Remove this ${noun.toLowerCase()}?`)) { arr.splice(i, 1); changed(); }
      });
      const body = document.createElement("div");
      body.className = "team-body";
      fields.forEach((f) => body.appendChild(control(item, f)));
      el.appendChild(body);
      wrap.appendChild(el);
    });
    const add = document.createElement("button");
    add.type = "button";
    add.className = "add-team";
    add.textContent = `+ Add ${noun.toLowerCase()}`;
    add.addEventListener("click", () => { arr.push({}); markDirty(); draw(); });
    wrap.appendChild(add);
  };
  draw();
  return wrap;
}

function render() {
  const app = $("#app");
  const tabs = $("#tabs");
  app.innerHTML = "";
  SECTIONS.forEach((section, i) => {
    const panel = document.createElement("section");
    panel.className = "tab-panel" + (i ? "" : " active");
    for (const c of section.cards) {
      const data = c.path ? (state[section.id][c.path] ||= {}) : state[section.id];
      const card = document.createElement("div");
      card.className = "card";
      card.innerHTML = `<h2>${esc(c.title)}</h2>` + (c.note ? `<p class="desc">${esc(c.note)}</p>` : "");
      c.fields.forEach((f) => card.appendChild(control(data, f)));
      panel.appendChild(card);
    }
    app.appendChild(panel);

    const btn = document.createElement("button");
    btn.textContent = section.label;
    if (!i) btn.className = "active";
    btn.addEventListener("click", () => {
      tabs.querySelectorAll("button").forEach((b) => b.classList.toggle("active", b === btn));
      app.querySelectorAll(".tab-panel").forEach((p) => p.classList.toggle("active", p === panel));
      window.scrollTo(0, 0);
    });
    tabs.appendChild(btn);
  });
  tabs.hidden = false;
}

// ---- Helpers ---------------------------------------------------------------
function markDirty() {
  state.dirty = true;
  $("#save-btn").disabled = false;
}

function esc(s) {
  return String(s ?? "").replace(/[&<>"]/g, (c) =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c],
  );
}

function showStatus(msg, kind) {
  const el = $("#status");
  el.textContent = msg;
  el.className = "status " + (kind || "");
  el.hidden = false;
}

function field({ key, label, hint, type = "text" }, value, onInput) {
  const wrap = document.createElement("div");
  wrap.className = "field";
  const id = "f_" + Math.random().toString(36).slice(2);
  wrap.innerHTML =
    `<label for="${id}">${esc(label)}` +
    (hint ? ` <span class="hint">${esc(hint)}</span>` : "") +
    `</label>`;
  const input = document.createElement(type === "textarea" ? "textarea" : "input");
  if (type !== "textarea") input.type = type;
  input.id = id;
  input.value = value ?? "";
  input.addEventListener("input", () => {
    onInput(input.value);
    markDirty();
  });
  wrap.appendChild(input);
  return wrap;
}

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(r.result);
    r.onerror = reject;
    r.readAsDataURL(file);
  });
}

// Downscale + re-encode an uploaded image before committing it, so the repo
// doesn't fill up with huge phone photos. Caps the longest side and outputs
// JPEG. Returns { base64, name } (name gets a .jpg extension).
async function processUpload(file, maxDim = 1600, quality = 0.85) {
  const dataUrl = await readAsDataURL(file);
  const img = new Image();
  await new Promise((res, rej) => {
    img.onload = res;
    img.onerror = rej;
    img.src = dataUrl;
  });
  const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  canvas.getContext("2d").drawImage(img, 0, 0, w, h);
  const png = file.type === "image/png";
  const base64 = canvas.toDataURL(png ? "image/png" : "image/jpeg", quality).split(",")[1];
  const baseName = file.name.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9._-]/g, "_");
  return { base64, name: `${baseName}.${png ? "png" : "jpg"}` };
}

function rawUrl(name) {
  return `https://raw.githubusercontent.com/${state.repo}/${state.branch}/src/assets/media/${name}`;
}

function setPreview(img, name) {
  if (!name) {
    img.removeAttribute("src");
    img.style.visibility = "hidden";
    return;
  }
  img.style.visibility = "visible";
  if (state.newImages[name]) {
    img.src = "data:image/*;base64," + state.newImages[name];
  } else {
    img.src = state.photoUrls[name] || rawUrl(name);
  }
}

// Avoid overwriting an existing media file: add -2, -3, … before the extension.
function uniqueName(name) {
  const taken = new Set([...(state.photos || []), ...Object.keys(state.newImages)]);
  if (!taken.has(name)) return name;
  const dot = name.lastIndexOf(".");
  const base = dot === -1 ? name : name.slice(0, dot);
  const ext = dot === -1 ? "" : name.slice(dot);
  let n = 2;
  while (taken.has(`${base}-${n}${ext}`)) n++;
  return `${base}-${n}${ext}`;
}

/* Reusable photo picker: preview + dropdown of the shared media library + upload.
   opts: { current, allowNone, onChange } */
function photoPicker({ current, allowNone, onChange }) {
  const wrap = document.createElement("div");
  wrap.className = "photo-row";

  const img = document.createElement("img");
  img.className = "photo-preview";
  img.alt = "";
  setPreview(img, current);

  const controls = document.createElement("div");
  controls.className = "photo-controls";

  const sel = document.createElement("select");
  if (allowNone) {
    const o = document.createElement("option");
    o.value = "";
    o.textContent = "— no photo —";
    sel.appendChild(o);
  }
  const names = new Set([...(state.photos || []), ...Object.keys(state.newImages)]);
  if (current) names.add(current);
  [...names].sort().forEach((n) => {
    const o = document.createElement("option");
    o.value = n;
    o.textContent = n;
    if (n === current) o.selected = true;
    sel.appendChild(o);
  });
  sel.addEventListener("change", () => {
    onChange(sel.value || undefined);
    setPreview(img, sel.value);
    markDirty();
  });
  controls.appendChild(sel);

  const up = document.createElement("input");
  up.type = "file";
  up.accept = "image/jpeg,image/png";
  up.style.marginTop = "0.5rem";
  up.addEventListener("change", async () => {
    const file = up.files && up.files[0];
    if (!file) return;
    const processed = await processUpload(file);
    const safe = uniqueName(processed.name);
    state.newImages[safe] = processed.base64;
    onChange(safe);
    const o = document.createElement("option");
    o.value = safe;
    o.textContent = safe;
    sel.appendChild(o);
    sel.value = safe;
    img.src = "data:image/*;base64," + processed.base64;
    img.style.visibility = "visible";
    markDirty();
  });
  controls.appendChild(up);

  wrap.append(img, controls);
  return wrap;
}

// ---- Load / Save -----------------------------------------------------------
async function load() {
  const res = await fetch("/api/admin/content", { headers: { accept: "application/json" } });
  if (!res.ok) throw new Error(`content ${res.status}`);
  Object.assign(state, await res.json());

  const badge = $("#mode-badge");
  badge.textContent = state.mode === "live" ? "LIVE" : "LOCAL MOCK";
  badge.classList.add(state.mode === "live" ? "live" : "mock");
  render();

  if (state.mode === "mock") {
    showStatus("Local mock mode: you can edit and click Save to test, but nothing is committed.", "warn");
  }
}

async function save() {
  const btn = $("#save-btn");
  btn.disabled = true;
  btn.textContent = "Saving…";
  const images = Object.entries(state.newImages).map(([name, dataBase64]) => ({ name, dataBase64 }));
  try {
    const res = await fetch("/api/admin/save", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        settings: state.settings,
        tryouts: state.tryouts,
        teams: state.teams,
        alumni: state.alumni,
        schedule: state.schedule,
        home: state.home,
        about: state.about,
        images,
        deletes: state.deletes,
      }),
    });
    const out = await res.json();
    if (!res.ok || !out.ok) {
      showStatus("Save failed: " + (out.error || res.status) + (out.detail ? ` — ${out.detail}` : ""), "err");
      btn.disabled = false;
    } else if (out.mode === "mock") {
      showStatus(`✓ Mock save OK. Would commit: ${out.changed.length ? out.changed.join(", ") : "nothing (no changes)"}. (Nothing was sent to the live site.)`, "warn");
      state.newImages = {};
      state.deletes = [];
      state.dirty = false;
    } else {
      showStatus(`✓ Saved! Committed ${out.changed.length} file(s). The site will update in a minute or two. (commit ${String(out.commit).slice(0, 7)})`, "ok");
      state.newImages = {};
      state.deletes = [];
      state.dirty = false;
    }
  } catch (e) {
    showStatus("Network error: " + e.message, "err");
    btn.disabled = false;
  } finally {
    btn.textContent = "Save changes";
  }
}

$("#save-btn").addEventListener("click", save);
window.addEventListener("beforeunload", (e) => {
  if (state.dirty) {
    e.preventDefault();
    e.returnValue = "";
  }
});

load().catch((err) => {
  $("#app").innerHTML = `<div class="card"><h2>Couldn't load the editor</h2><p class="desc">${esc(err.message)}</p></div>`;
});
