const DATA_URL = "data/options.enc.json";
const SESSION_KEY = "nicks-pages-password";

const state = { data: null, category: "all", query: "" };

const $ = (id) => document.getElementById(id);

const fromB64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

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

function el(tag, props = {}, children = []) {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

function renderCategories() {
  const all = [{ id: "all", label: "Everything", icon: "✨" }, ...state.data.categories];
  $("categories").replaceChildren(
    ...all.map((c) => {
      const btn = el("button", { className: "chip", textContent: `${c.icon ?? ""} ${c.label}`.trim() });
      btn.setAttribute("aria-pressed", String(c.id === state.category));
      btn.addEventListener("click", () => {
        state.category = c.id;
        renderCategories();
        renderOptions();
      });
      return btn;
    })
  );
}

function matches(option) {
  if (state.category !== "all" && option.category !== state.category) return false;
  if (!state.query) return true;
  const haystack = [option.title, option.summary, option.details, ...(option.tags ?? [])]
    .join(" ")
    .toLowerCase();
  return haystack.includes(state.query);
}

function tagList(tags = []) {
  return el("div", { className: "tags" }, tags.map((t) => el("span", { className: "tag", textContent: t })));
}

function renderOptions() {
  const visible = state.data.options.filter(matches);
  $("options").replaceChildren(
    ...visible.map((o) => {
      const card = el("button", { className: "card" }, [
        el("h3", { textContent: o.title }),
        el("p", { textContent: o.summary }),
        tagList(o.tags),
      ]);
      card.addEventListener("click", () => openDetail(o));
      return card;
    })
  );
  $("empty").hidden = visible.length > 0;
}

function openDetail(option) {
  $("detail-title").textContent = option.title;
  $("detail-tags").replaceWith(Object.assign(tagList(option.tags), { id: "detail-tags" }));
  $("detail-body").textContent = option.details ?? option.summary;
  $("detail-links").replaceChildren(
    ...(option.links ?? []).map((l) =>
      el("li", {}, [el("a", { href: l.url, textContent: `${l.label} ↗`, target: "_blank", rel: "noopener" })])
    )
  );
  history.replaceState(null, "", `#${option.id}`);
  $("detail").showModal();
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
  showApp();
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

  $("lock-btn").addEventListener("click", () => {
    sessionStorage.removeItem(SESSION_KEY);
    location.reload();
  });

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

function showApp() {
  $("title").textContent = state.data.title ?? "Options";
  $("subtitle").textContent = state.data.subtitle ?? "";
  document.title = state.data.title ?? document.title;

  $("search").addEventListener("input", (e) => {
    state.query = e.target.value.trim().toLowerCase();
    renderOptions();
  });
  $("detail").addEventListener("close", () => history.replaceState(null, "", location.pathname));

  renderCategories();
  renderOptions();

  const linked = state.data.options.find((o) => o.id === location.hash.slice(1));
  if (linked) openDetail(linked);
}

init();
