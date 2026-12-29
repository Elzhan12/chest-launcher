const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => Array.from(root.querySelectorAll(s));

/* year */
const y = $("#year");
if (y) y.textContent = new Date().getFullYear();

/* progress + header */
const progress = $("#progress");
const header = $("#header");
const onScroll = () => {
  const h = document.documentElement;
  const max = h.scrollHeight - h.clientHeight;
  if (progress)
    progress.style.width = (max > 0 ? (h.scrollTop / max) * 100 : 0) + "%";
  if (header) header.classList.toggle("header--scrolled", window.scrollY > 20);
};
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

/* burger */
const burger = $("#burger");
const nav = $("#nav");
function setMenu(open) {
  burger.classList.toggle("open", open);
  nav.classList.toggle("open", open);
  burger.setAttribute("aria-expanded", String(open));
  burger.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
}
if (burger && nav) {
  burger.addEventListener("click", () =>
    setMenu(!nav.classList.contains("open")),
  );
  nav.addEventListener("click", (e) => {
    if (e.target.closest("a, button")) setMenu(false);
  });
  document.addEventListener("click", (e) => {
    if (!header.contains(e.target)) setMenu(false);
  });
  matchMedia("(min-width: 801px)").addEventListener("change", (e) => {
    if (e.matches) setMenu(false);
  });
}

/* Dialog focus and scroll management */
const dialogOrigins = new WeakMap();
function enterDialog(overlay, focusTarget) {
  dialogOrigins.set(overlay, document.activeElement);
  overlay.classList.add("is-open");
  overlay.setAttribute("aria-hidden", "false");
  document.body.classList.add("modal-open");
  focusTarget?.focus();
}
function leaveDialog(overlay) {
  if (!overlay?.classList.contains("is-open")) return;
  overlay.classList.remove("is-open");
  overlay.setAttribute("aria-hidden", "true");
  if (!document.querySelector(".acc-overlay.is-open, .lightbox.is-open"))
    document.body.classList.remove("modal-open");
  dialogOrigins.get(overlay)?.focus();
}
document.addEventListener("keydown", (e) => {
  if (e.key !== "Tab") return;
  const overlay = document.querySelector(
    ".lightbox.is-open, .acc-overlay.is-open",
  );
  if (!overlay) return;
  const items = $$(
    'button, input, textarea, a[href], [tabindex="0"]',
    overlay,
  ).filter((el) => !el.disabled && el.getClientRects().length);
  const first = items[0],
    last = items.at(-1);
  if (!first) return;
  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
});

/* toast */
const toastEl = $("#toast");
let tt;
function showToast(t) {
  if (!toastEl) return;
  toastEl.textContent = t;
  toastEl.classList.add("show");
  clearTimeout(tt);
  tt = setTimeout(() => toastEl.classList.remove("show"), 2000);
}

/* lightbox */
const lb = $("#lightbox");
const lbImg = $("#lightboxImg");
const lbCap = $("#lightboxCap");
function openLightbox(src, cap) {
  if (!lb) return;
  lbImg.src = src;
  lbImg.alt = cap || "";
  lbCap.textContent = cap || "";
  enterDialog(lb, $("#lightboxClose"));
}
function closeLightbox() {
  if (!lb) return;
  leaveDialog(lb);
}
$$(".shot[data-img]").forEach((b) =>
  b.addEventListener("click", () => openLightbox(b.dataset.img, b.dataset.cap)),
);
if ($("#lightboxClose"))
  $("#lightboxClose").addEventListener("click", closeLightbox);
if (lb)
  lb.addEventListener("click", (e) => {
    if (e.target === lb) closeLightbox();
  });

/* ===== account (единый аккаунт Chest) ===== */
const API = (window.CHEST_API_URL || "http://localhost:8787").replace(
  /\/$/,
  "",
);
const TOKEN_KEY = "chest_token";
const getToken = () => localStorage.getItem(TOKEN_KEY) || "";
const setToken = (t) =>
  t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY);

async function apiCall(method, path, body) {
  const token = getToken();
  const res = await fetch(API + path, {
    method,
    headers: Object.assign(
      { "Content-Type": "application/json" },
      token ? { Authorization: "Bearer " + token } : {},
    ),
    body: body ? JSON.stringify(body) : undefined,
  });
  let json = null;
  try {
    json = await res.json();
  } catch (_) {}
  if (!res.ok) throw new Error((json && json.error) || "HTTP " + res.status);
  return json;
}

const accOverlay = $("#accOverlay");
const accBtn = $("#accountBtn");
const accClose = $("#accClose");
const accAuth = $("#accAuth");
const accProfile = $("#accProfile");
const accForm = $("#accForm");
const accError = $("#accError");
const accSubmit = $("#accSubmit");
let accMode = "login";
let accFriends = [];

function openAccount() {
  enterDialog(accOverlay, accClose);
  if (getToken()) loadProfile();
  else showAuth();
}
function closeAccount() {
  leaveDialog(accOverlay);
}
function showAuth() {
  accAuth.hidden = false;
  accProfile.hidden = true;
  accError.textContent = "";
  setMode("login");
}
function setMode(mode) {
  accMode = mode;
  accAuth.dataset.mode = mode;
  $$(".acc-reg-only input").forEach((input) => {
    input.disabled = mode === "login";
  });
  $('[name="password"]', accForm).autocomplete =
    mode === "login" ? "current-password" : "new-password";
  $$(".acc-tab").forEach((t) =>
    t.classList.toggle("is-active", t.dataset.mode === mode),
  );
  accSubmit.textContent = mode === "login" ? "Войти" : "Создать аккаунт";
  accError.textContent = "";
}
$$(".acc-tab").forEach((t) =>
  t.addEventListener("click", () => setMode(t.dataset.mode)),
);

accForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  accError.textContent = "";
  const fd = new FormData(accForm);
  const payload = {
    username: fd.get("username"),
    password: fd.get("password"),
  };
  if (accMode === "register") {
    payload.email = fd.get("email");
    payload.displayName = fd.get("displayName");
    payload.password2 = fd.get("password2");
  }
  accSubmit.disabled = true;
  try {
    const r =
      accMode === "login"
        ? await apiCall("POST", "/api/auth/login", payload)
        : await apiCall("POST", "/api/auth/register", payload);
    setToken(r.token);
    accForm.reset();
    await loadProfile();
    showToast("Вы вошли ✓");
  } catch (err) {
    accError.textContent = err.message;
  } finally {
    accSubmit.disabled = false;
  }
});

function daysSince(ts) {
  if (!ts) return 0;
  return Math.max(0, Math.floor((Date.now() - Number(ts)) / 86400000));
}

function fmtHours(h) {
  const n = Number(h) || 0;
  if (n >= 1000) return (n / 1000).toFixed(1).replace(".0", "") + "k";
  return String(Math.floor(n));
}

function setImg(el, src) {
  if (!el) return;
  if (src) {
    el.src = src;
    el.hidden = false;
  } else {
    el.removeAttribute("src");
    el.hidden = true;
  }
}

let pfPending = { avatar: null, banner: null };

function applyProfile(m) {
  const u = m.user || {};
  accFriends = m.friends || accFriends || [];
  $("#accName").textContent = u.displayName || u.username || "—";
  $("#accMeta").textContent =
    "@" +
    (u.username || "") +
    (u.email
      ? " · " + (u.emailVerified ? "email подтверждён" : "email не подтверждён")
      : "");
  $("#pfBio").textContent = u.bio || "Пока нет описания.";
  $("#pfDays").textContent = daysSince(u.createdAt);
  $("#pfHours").textContent = fmtHours(u.hours);
  $("#accFriendsCount").textContent = accFriends.length;
  const letter = (u.displayName || u.username || "?").charAt(0).toUpperCase();
  $("#pfAvatarLetter").textContent = letter;
  $("#pfAvatarLetter").hidden = !!u.avatar;
  setImg($("#pfAvatarImg"), u.avatar);
  setImg($("#pfBannerImg"), u.banner);
  $("#pfName").value = u.displayName || u.username || "";
  $("#pfBioInput").value = u.bio || "";
  $("#pfShowHours").checked = u.showHours !== false;
}

async function loadProfile() {
  try {
    const m = await apiCall("GET", "/api/me");
    const f = await apiCall("GET", "/api/friends");
    accFriends = f.friends || [];
    accAuth.hidden = true;
    accProfile.hidden = false;
    pfPending = { avatar: null, banner: null };
    applyProfile(m);
    loadBadge();
    renderFriends();
    renderFound([]);
  } catch (err) {
    setToken("");
    showAuth();
  }
}

async function loadBadge() {
  const status = $("#badgeStatus");
  try {
    const r = await apiCall("GET", "/api/badges/me");
    $("#badgeUuid").value = r.badge?.mcUuid || "";
    $("#badgeEnabled").checked = r.badge?.enabled ?? true;
    status.textContent = "";
  } catch (_) {
    status.textContent = "Сервис бейджей пока недоступен.";
  }
}

$("#badgeForm").addEventListener("submit", async (e) => {
  e.preventDefault();
  const status = $("#badgeStatus");
  const uuid = $("#badgeUuid").value.trim().replace(/-/g, "").toLowerCase();
  if (!/^[0-9a-f]{32}$/.test(uuid)) {
    status.textContent = "Введите корректный UUID Minecraft.";
    return;
  }
  const button = e.currentTarget.querySelector("button");
  button.disabled = true;
  try {
    await apiCall("POST", "/api/badges/bind", { mcUuid: uuid });
    await apiCall("PATCH", "/api/badges/toggle", { enabled: $("#badgeEnabled").checked });
    status.textContent = "Бейдж сохранён.";
  } catch (err) {
    status.textContent = "Не удалось сохранить бейдж: " + err.message;
  } finally {
    button.disabled = false;
  }
});

function resizeImage(file, max, quality) {
  return new Promise((resolve, reject) => {
    if (!file || !/^image\//.test(file.type))
      return reject(new Error("Нужен файл изображения"));
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Не удалось прочитать изображение"));
    };
    img.src = url;
  });
}

function bindUpload(input, key, max) {
  if (!input) return;
  input.addEventListener("change", async () => {
    const file = input.files && input.files[0];
    if (!file) return;
    try {
      pfPending[key] = await resizeImage(file, max, 0.85);
      if (key === "avatar") {
        $("#pfAvatarImg").src = pfPending.avatar;
        $("#pfAvatarImg").hidden = false;
        $("#pfAvatarLetter").hidden = true;
      } else {
        $("#pfBannerImg").src = pfPending.banner;
        $("#pfBannerImg").hidden = false;
      }
      showToast("Изображение готово — нажмите «Сохранить»");
    } catch (e) {
      $("#accProfileError").textContent = e.message;
    }
    input.value = "";
  });
}

function friendRow(u, action) {
  const row = document.createElement("div");
  row.className = "acc-friend";
  const name = document.createElement("span");
  name.textContent = u.displayName || u.username;
  const un = document.createElement("span");
  un.className = "muted";
  un.textContent = "@" + u.username;
  row.appendChild(name);
  row.appendChild(un);
  if (action) {
    const b = document.createElement("button");
    b.className = "btn btn--primary";
    b.textContent = action.label;
    b.addEventListener("click", action.onClick);
    row.appendChild(b);
  }
  return row;
}

function renderFriends() {
  const box = $("#accFriends");
  box.innerHTML = "";
  if (!accFriends.length) {
    const e = document.createElement("p");
    e.className = "acc-empty";
    e.textContent = "Пока нет друзей.";
    box.appendChild(e);
    return;
  }
  accFriends.forEach((u) => box.appendChild(friendRow(u, null)));
}

function renderFound(list) {
  const box = $("#accFound");
  box.innerHTML = "";
  list.forEach((u) =>
    box.appendChild(
      friendRow(u, {
        label: "Добавить",
        onClick: async () => {
          try {
            await apiCall("POST", "/api/friends/request", { userId: u.id });
            showToast("Заявка отправлена ✓");
            renderFound([]);
          } catch (err) {
            $("#accProfileError").textContent = err.message;
          }
        },
      }),
    ),
  );
}

$("#accSearchBtn").addEventListener("click", async () => {
  const q = $("#accSearchInput").value.trim();
  $("#accProfileError").textContent = "";
  if (!q) return;
  try {
    const r = await apiCall(
      "GET",
      "/api/friends/search?q=" + encodeURIComponent(q),
    );
    renderFound(r.users || []);
  } catch (err) {
    $("#accProfileError").textContent = err.message;
  }
});

$("#pfEditBtn").addEventListener("click", () => {
  $("#pfEdit").hidden = false;
  $("#pfEditBtn").hidden = true;
  $("#accProfileError").textContent = "";
  $("#pfName").focus();
});

$("#pfCancel").addEventListener("click", () => {
  $("#pfEdit").hidden = true;
  $("#pfEditBtn").hidden = false;
  $("#accProfileError").textContent = "";
  pfPending = { avatar: null, banner: null };
  loadProfile();
});

$("#pfEdit").addEventListener("submit", async (e) => {
  e.preventDefault();
  $("#accProfileError").textContent = "";
  const body = {
    displayName: $("#pfName").value.trim(),
    bio: $("#pfBioInput").value.trim(),
    showHours: $("#pfShowHours").checked,
  };
  if (pfPending.avatar) body.avatar = pfPending.avatar;
  if (pfPending.banner) body.banner = pfPending.banner;
  try {
    const r = await apiCall("PATCH", "/api/profile", body);
    applyProfile(r);
    $("#pfEdit").hidden = true;
    $("#pfEditBtn").hidden = false;
    pfPending = { avatar: null, banner: null };
    showToast("Профиль сохранён ✓");
  } catch (err) {
    $("#accProfileError").textContent = err.message;
  }
});

bindUpload($("#pfAvatarFile"), "avatar", 512);
bindUpload($("#pfBannerFile"), "banner", 1024);
bindUpload($("#pfBannerFile2"), "banner", 1024);

$("#accLogout").addEventListener("click", async () => {
  try {
    await apiCall("POST", "/api/auth/logout");
  } catch (_) {}
  setToken("");
  accFriends = [];
  showAuth();
  showToast("Вы вышли");
});

if (accBtn) accBtn.addEventListener("click", openAccount);
if (accClose) accClose.addEventListener("click", closeAccount);
if (accOverlay)
  accOverlay.addEventListener("click", (e) => {
    if (e.target === accOverlay) closeAccount();
  });
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (nav.classList.contains("open")) {
    setMenu(false);
    burger.focus();
  }
  closeAccount();
  closeLightbox();
});

/* ---------- interactive launcher demo ---------- */
(function demoLauncher() {
  const root = $("#demo");
  if (!root) return;

  const navs = $$(".demo__nav", root);
  const panels = $$(".demo__panel", root);
  const show = (name) => {
    navs.forEach((b) => {
      const on = b.dataset.demo === name;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-selected", on ? "true" : "false");
    });
    panels.forEach((p) =>
      p.classList.toggle("is-active", p.dataset.panel === name),
    );
  };
  navs.forEach((b) => b.addEventListener("click", () => show(b.dataset.demo)));

  const playBtn = $("#demoPlay");
  const bar = $("#demoProgress i");
  const status = $("#demoStatus");
  let playing = false;
  playBtn.addEventListener("click", () => {
    if (playing) return;
    playing = true;
    playBtn.disabled = true;
    playBtn.textContent = "Запуск…";
    status.textContent = "Проверяю файлы игры…";
    bar.style.width = "0%";
    let p = 0;
    const tick = setInterval(() => {
      p += 8 + Math.random() * 10;
      if (p >= 100) {
        p = 100;
        clearInterval(tick);
        bar.style.width = "100%";
        status.textContent = "Игра запущена · 1.21.4 Fabric";
        playBtn.textContent = "Играть снова";
        playBtn.disabled = false;
        playing = false;
        showToast("Демо: игра запущена ✓");
        return;
      }
      bar.style.width = p + "%";
      status.textContent =
        p < 45
          ? "Загружаю библиотеки…"
          : p < 80
            ? "Проверяю моды…"
            : "Почти готово…";
    }, 220);
  });

  root.addEventListener("click", (e) => {
    const playVer = e.target.closest("[data-play-ver]");
    if (playVer) {
      showToast("Демо: запуск выбранной версии");
      show("home");
      if (!playing) playBtn.click();
    }
  });

  $$("[data-install-ver]", root).forEach((b) =>
    b.addEventListener("click", () => {
      const li = b.closest("li");
      if (b.disabled) return;
      b.disabled = true;
      b.textContent = "Загрузка…";
      let p = 0;
      const tick = setInterval(() => {
        p += 12;
        if (p >= 100) {
          clearInterval(tick);
          b.textContent = "Играть";
          b.disabled = false;
          b.className = "btn btn--ghost btn--sm";
          b.removeAttribute("data-install-ver");
          b.setAttribute("data-play-ver", "");
          li.querySelector(".tag").className = "tag tag--ok";
          li.querySelector(".tag").textContent = "есть";
          $("#demoVerStatus").textContent = "Версия установлена · можно играть";
          showToast("Демо: версия установлена ✓");
          return;
        }
        b.textContent = p + "%";
      }, 160);
    }),
  );

  const modStatus = $("#demoModStatus");
  const modCount = () => {
    const all = $$("[data-mod]", root);
    const on = all.filter((li) =>
      li.querySelector(".switch").classList.contains("is-on"),
    ).length;
    modStatus.textContent = "Включено " + on + " из " + all.length;
  };
  $$("[data-mod] .switch", root).forEach((sw) =>
    sw.addEventListener("click", () => {
      const on = sw.classList.toggle("is-on");
      sw.setAttribute("aria-checked", on ? "true" : "false");
      modCount();
    }),
  );
  $$(".demo__set .switch", root).forEach((sw) =>
    sw.addEventListener("click", () => {
      const on = sw.classList.toggle("is-on");
      sw.setAttribute("aria-checked", on ? "true" : "false");
    }),
  );

  const modSearch = $("#demoModSearch");
  if (modSearch)
    modSearch.addEventListener("input", () => {
      const q = modSearch.value.trim().toLowerCase();
      $$("[data-mod]", root).forEach((li) => {
        li.style.display = li.textContent.toLowerCase().includes(q)
          ? ""
          : "none";
      });
    });

  const pingBtn = $("#demoPing");
  if (pingBtn)
    pingBtn.addEventListener("click", () => {
      $$("[data-ping]", root).forEach((el) => {
        el.textContent = 12 + Math.floor(Math.random() * 70) + " ms";
      });
      pingBtn.textContent = "Проверено ✓";
      setTimeout(() => {
        pingBtn.textContent = "Проверить пинг";
      }, 1600);
    });

  $$("[data-join]", root).forEach((b) =>
    b.addEventListener("click", () => showToast("Демо: подключение к серверу")),
  );
  $$("[data-chat]", root).forEach((b) =>
    b.addEventListener("click", () =>
      showToast("Демо: чат откроется в лаунчере"),
    ),
  );

  const ram = $("#demoRam");
  const ramVal = $("#demoRamVal");
  if (ram && ramVal)
    ram.addEventListener("input", () => {
      ramVal.textContent = ram.value + " МБ";
    });
})();
