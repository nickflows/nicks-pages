const DATA_URL = "data/places.enc.json";
const SESSION_KEY = "nicks-pages-password";
const PICKS_KEY = "seattle-winter-picks";

const state = { data: null, category: null, area: null, picksOnly: false, picks: new Set() };

const $ = (id) => document.getElementById(id);

const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

function el(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

async function decrypt(payload, password) {
  const baseKey = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(password),
    "PBKDF2",
    false,
    ["deriveKey"]
  );
  const key = await crypto.subtle.deriveKey(
    { name: "PBKDF2", salt: fromB64(payload.salt), iterations: payload.iterations, hash: "SHA-256" },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv: fromB64(payload.iv) }, key, fromB64(payload.ciphertext));
  return JSON.parse(new TextDecoder().decode(plain));
}

const placeById = (id) => state.data.places.find((p) => p.id === id);

const placeLink = (p) => el("a", { href: p.url, textContent: p.name, target: "_blank", rel: "noopener" });

function savePicks() {
  localStorage.setItem(PICKS_KEY, JSON.stringify([...state.picks]));
}

function loadPicks() {
  const fromUrl = new URLSearchParams(location.search).get("picks");
  const ids = fromUrl ? fromUrl.split(",") : JSON.parse(localStorage.getItem(PICKS_KEY) ?? "[]");
  state.picks = new Set(ids.filter((id) => placeById(id)));
  if (fromUrl) {
    state.picksOnly = state.picks.size > 0;
    savePicks();
  }
}

function chipGroup(container, values, current, onSelect) {
  container.replaceChildren(
    ...[null, ...values].map((value) => {
      const chip = el("button", { className: "chip", textContent: value ?? "All" });
      chip.setAttribute("aria-pressed", String(value === current));
      chip.addEventListener("click", () => onSelect(value));
      return chip;
    })
  );
}

function renderFilters() {
  chipGroup($("category-filter"), state.data.categories, state.category, (v) => {
    state.category = v;
    render();
  });
  chipGroup($("area-filter"), state.data.areas, state.area, (v) => {
    state.area = v;
    render();
  });
  const toggle = $("picks-toggle");
  toggle.textContent = `★ My picks (${state.picks.size})`;
  toggle.setAttribute("aria-pressed", String(state.picksOnly));
  $("share-picks").hidden = state.picks.size === 0;
}

function card(place) {
  const picked = state.picks.has(place.id);
  const pick = el("button", {
    className: "pick",
    textContent: picked ? "★ Picked" : "☆ Pick",
    title: picked ? "Remove from my picks" : "Add to my picks",
  });
  pick.setAttribute("aria-pressed", String(picked));
  pick.addEventListener("click", () => {
    picked ? state.picks.delete(place.id) : state.picks.add(place.id);
    if (state.picks.size === 0) state.picksOnly = false;
    savePicks();
    render();
  });

  return el("article", { className: `card${picked ? " picked" : ""}`, id: place.id }, [
    el("div", { className: "card-head" }, [el("h4", {}, [placeLink(place)]), pick]),
    el("p", { className: "location muted small", textContent: place.location }),
    el("div", { className: "tags" }, place.categories.map((c) => el("span", { className: "tag", textContent: c }))),
    el("p", { textContent: place.why }),
    el("p", { className: "hours" }, [
      el("strong", { textContent: "Hours: " }),
      place.hours,
      ...(place.caveat ? [" ", el("span", { className: "caveat", textContent: `⚠ ${place.caveat}` })] : []),
    ]),
  ]);
}

function render() {
  renderFilters();
  const visible = state.data.places.filter(
    (p) =>
      (!state.category || p.categories.includes(state.category)) &&
      (!state.area || p.group === state.area) &&
      (!state.picksOnly || state.picks.has(p.id))
  );

  $("list").replaceChildren(
    ...state.data.areas
      .map((area) => [area, visible.filter((p) => p.group === area)])
      .filter(([, places]) => places.length)
      .map(([area, places]) =>
        el("section", { className: "area" }, [el("h3", { textContent: area }), el("div", { className: "grid" }, places.map(card))])
      )
  );

  $("count").textContent = `Showing ${visible.length} of ${state.data.places.length} places`;
  $("empty").hidden = visible.length > 0;
}

function renderStatic() {
  const d = state.data;
  $("title").textContent = d.title;
  $("subtitle").textContent = d.subtitle;
  $("meta").textContent = `Trip: ${d.trip} · Researched: ${d.researched} · Hours: ${d.hoursSummary}`;
  $("hours-note").replaceChildren(...d.hoursNote.map((t) => el("p", { textContent: t })));

  $("start-here").replaceChildren(
    ...d.startHere.map((s) =>
      el("li", {}, [el("span", { className: "label", textContent: s.label }), placeLink(placeById(s.place)), `. ${s.text}`])
    )
  );
  $("start-notes").replaceChildren(...d.startHereNotes.map((t) => el("p", { textContent: t })));

  $("calendars").replaceChildren(
    ...d.calendars.map((c) =>
      el("li", {}, [
        el("a", { href: placeById(c.place).url, textContent: c.label, target: "_blank", rel: "noopener" }),
        ` — ${c.source}`,
      ])
    )
  );
  $("left-off").textContent = d.leftOff;
  $("source-note").textContent = d.sourceNote;
}

function bindControls() {
  $("picks-toggle").addEventListener("click", () => {
    state.picksOnly = !state.picksOnly && state.picks.size > 0;
    render();
  });
  $("share-picks").addEventListener("click", async () => {
    const url = `${location.origin}${location.pathname}?picks=${[...state.picks].join(",")}`;
    try {
      await navigator.clipboard.writeText(url);
      $("share-status").textContent = "Link copied.";
    } catch {
      $("share-status").textContent = url;
    }
  });
  $("lock-btn").addEventListener("click", () => {
    sessionStorage.removeItem(SESSION_KEY);
    location.reload();
  });
}

async function unlock(payload, password) {
  try {
    state.data = await decrypt(payload, password);
  } catch {
    return false;
  }
  sessionStorage.setItem(SESSION_KEY, password);
  $("lock").hidden = true;
  $("app").hidden = false;
  loadPicks();
  renderStatic();
  bindControls();
  render();
  return true;
}

async function init() {
  let payload;
  try {
    const res = await fetch(DATA_URL);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    payload = await res.json();
  } catch (err) {
    $("lock-error").textContent = `Couldn't load ${DATA_URL} (${err.message}).`;
    return;
  }

  $("unlock-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const btn = $("unlock-btn");
    btn.disabled = true;
    $("lock-error").textContent = "";
    if (!(await unlock(payload, $("password").value))) {
      $("lock-error").textContent = "Incorrect password.";
      $("password").select();
    }
    btn.disabled = false;
  });

  const saved = sessionStorage.getItem(SESSION_KEY);
  if (saved && !(await unlock(payload, saved))) sessionStorage.removeItem(SESSION_KEY);
}

init();
