import { effect } from "./effects.js";
import { games, start, move, settle, directions } from "./engine.js";
import { icon, btn, renderGame } from "./view.js";
import {
  header,
  hero,
  shelf,
  fav,
  journal,
  listIds,
  archive,
  gameRoom,
  stats,
  resumable,
  soundButton,
  slides,
} from "./lobby.js";
import { sagas, chapter } from "./chronicles.js";
import { animateStep, lowMotion, watchHero } from "./motion.js";
const app = document.querySelector("#app"),
  modal = document.querySelector("#modal");
const web = window.WebApp;
const uid = web?.initDataUnsafe?.user?.id;
const key = "bitplay.v1." + (Number.isSafeInteger(uid) ? uid : "guest");
let filter = 0;
let data = {
  unlocked: [],
  states: {},
  stats: {},
  fav: [],
  sound: false,
  quiet: false,
};
let storageOK = true;
try {
  Object.assign(data, JSON.parse(localStorage.getItem(key) || "{}"));
} catch {
  storageOK = false;
}
// Keep classic games, wins and favourites. Retain old campaign slots separately.
for (const n of [6, 8]) {
  const slot = data.states[n];
  if (slot && slot.version !== 2) {
    data.legacy ??= {};
    data.legacy[n] = slot;
    delete data.states[n];
  }
}
let page = "games",
  id = null,
  slide = 0,
  running = false,
  timer,
  toastTimer,
  scroll = 0,
  touch;
function toast(t) {
  const el = document.querySelector("#toast");
  el.textContent = t;
  el.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("visible"), 2400);
}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch {
    if (storageOK) toast("Память недоступна. Прогресс останется до закрытия.");
    storageOK = false;
  }
}
function tone(name) {
  if (data.sound) effect(name);
}
function syncBack() {
  try {
    if (id !== null || page !== "games" || modal.open) web?.BackButton?.show();
    else web?.BackButton?.hide();
  } catch {}
}
function render() {
  document.body.classList.toggle("quiet", data.quiet);
  document.body.classList.toggle("playing", id !== null);
  if (id !== null) {
    app.innerHTML = gameRoom(id);
    draw();
  } else {
    app.innerHTML =
      header(page, data) +
      '<main class="' +
      page +
      '">' +
      (page === "stats"
        ? stats(data)
        : (page === "games" ? hero(slide, data) : "") +
          shelf(page, data, filter)) +
      "</main>";
  }
  watchHero();
  syncBack();
}
function draw(keepScene = false) {
  const area = document.querySelector("#game");
  const focused = area.contains(document.activeElement)
    ? document.activeElement?.dataset.act
    : null;
  const pane = keepScene && area.querySelector(".sceneFrame");
  area.innerHTML = renderGame(id, data.states[id], running);
  if (pane) {
    const fresh = area.querySelector(".sceneFrame");
    const boss = fresh.querySelector(".boss");
    pane.querySelector(".boss")?.remove();
    if (boss) pane.append(boss);
    fresh.replaceWith(pane);
  }
  if (focused && !sagas[id])
    area
      .querySelector('[data-act="' + focused + '"]:not(:disabled)')
      ?.focus({ preventScroll: true });
}
function stop() {
  running = false;
  clearInterval(timer);
}
function run() {
  if (id !== 2 || running || data.states[2].end !== undefined) return;
  running = true;
  timer = setInterval(() => step("tick"), 330);
}
function finish() {
  const s = data.states[id];
  if (s.end !== undefined && !s.recorded) {
    stop();
    s.recorded = true;
    if (s.ending && !data.unlocked.includes(id + "-" + s.ending))
      data.unlocked.push(id + "-" + s.ending);
    data.stats[id].rounds++;
    if (s.end) data.stats[id].wins++;
    tone("done");
  }
}
function step(a) {
  const s = data.states[id];
  if (!s || s.end !== undefined) return;
  const wasRunning = running;
  if (id === 2 && directions.includes(a)) run();
  const prev = JSON.parse(JSON.stringify(s));
  move(id, s, a);
  if (a !== "tick" && s.end === undefined)
    tone(sagas[id] ? a : id === 1 ? "shot" : id === 5 ? "step" : "tap");
  if (id === 2 && a !== "tick") {
    if (!wasRunning && running) draw();
    return;
  }
  finish();
  const origins = s.origins;
  delete s.origins;
  save();
  const sameArt = sagas[id] && chapter(id, s).art === chapter(id, prev).art;
  draw(sameArt);
  if (!lowMotion()) animateStep(id, prev, s, a);
  if (
    sagas[id] &&
    (prev.log.length !== s.log.length || s.ending) &&
    window.scrollY > 15
  ) {
    window.scrollTo({ top: 0, behavior: lowMotion() ? "instant" : "smooth" });
  }
  if (
    origins &&
    !data.quiet &&
    !matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    const cells = document.querySelectorAll(".tiles span");
    const size = cells[1].offsetLeft - cells[0].offsetLeft;
    for (const [to, from] of Object.entries(origins)) {
      if (+to === from) continue;
      const dx = ((from % 4) - (to % 4)) * size,
        dy = (Math.floor(from / 4) - Math.floor(to / 4)) * size;
      cells[to].animate?.(
        [
          { transform: "translate(" + dx + "px," + dy + "px)" },
          { transform: "translate(0,0)" },
        ],
        { duration: 145, easing: "cubic-bezier(.18,.75,.3,1)" },
      );
    }
  }
  if (s.end !== undefined)
    document.querySelector(".finish")?.scrollIntoView({ block: "nearest" });
}
function openGame(i, reset = false) {
  if (id === null) scroll = window.scrollY;
  stop();
  id = i;
  if (reset || !resumable(i, data)) data.states[i] = start(i);
  data.stats[i] ??= { rounds: 0, wins: 0 };
  if (i === 7) settle(data.states[i]);
  finish();
  save();
  render();
  window.scrollTo(0, 0);
}
function back() {
  if (modal.open) {
    modal.close();
    return;
  }
  stop();
  if (id !== null) {
    id = null;
    render();
    window.scrollTo(0, scroll);
  } else {
    page = "games";
    render();
    window.scrollTo(0, 0);
  }
}
function settings() {
  return (
    "<h2>Настройки</h2>" +
    [
      ["sound", "Звуки"],
      ["quiet", "Меньше движения"],
    ]
      .map(([name, label]) =>
        btn(
          name,
          label +
            '<span class="switch ' +
            (data[name] ? "on" : "") +
            '"></span>',
          "option",
        ),
      )
      .join("") +
    "<p>Партии, избранное и статистика хранятся на этом устройстве. После очистки данных браузера они исчезнут.</p>"
  );
}
function dialog(content) {
  if (running) {
    stop();
    draw();
  }
  modal.innerHTML =
    btn("close", icon("x"), "square close", "Закрыть") + content;
  if (!modal.open) modal.showModal();
  syncBack();
}
function changeSlide(n) {
  slide = (n + slides.length) % slides.length;
  const current = document.querySelector(".hero");
  if (!current) return;
  if (current.classList.contains(slides[slide][1])) return;
  const old = current.querySelector(".backdrop:not(.previous)");
  current.outerHTML = hero(slide, data);
  if (!lowMotion()) {
    old.classList.add("previous");
    document.querySelector(".hero").prepend(old);
    old
      .animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 570,
        fill: "forwards",
      })
      .finished.then(() => old.remove());
  }
  watchHero();
}
// Short crossfade when navigating. Board controls always update synchronously.
function navigate(fn) {
  if (!document.startViewTransition || lowMotion()) return fn();
  const t = document.startViewTransition(fn);
  t.ready.catch(() => {});
}
document.addEventListener("click", (e) => {
  const button = e.target.closest("button");
  if (!button || button.disabled || !button.dataset.act) return;
  const [a, v] = button.dataset.act.split(":");
  if (a !== "sound" && a !== "move") tone();
  switch (a) {
    case "log":
      dialog(journal(id, data.states[id]));
      break;
    case "epilogue": {
      const [num, k] = v.split("-");
      if (data.unlocked.includes(v)) dialog(archive(+num, k));
      break;
    }
    case "genres":
      dialog(
        "<h2>Выбрать игры</h2>" +
          ["Все игры", "Головоломки", "Аркады и стратегия", "С сюжетом"]
            .map((l, n) =>
              btn(
                "filter:" + n,
                l + (n === filter ? icon("check") : ""),
                "option",
              ),
            )
            .join(""),
      );
      break;
    case "filter":
      filter = +v;
      modal.close();
      document.querySelector(".shelf").outerHTML = shelf(page, data, filter);
      break;
    case "page":
      navigate(() => {
        page = v;
        render();
        window.scrollTo(0, 0);
      });
      break;
    case "settings":
      dialog(settings());
      break;
    case "quiet":
    case "sound":
      data[a] = !data[a];
      save();
      document.body.classList.toggle("quiet", data.quiet);
      if (a === "sound") {
        tone();
        document.querySelector(".tools button").outerHTML = soundButton(data);
      }
      if (modal.open) dialog(settings());
      break;
    case "close":
      modal.close();
      break;
    case "next":
      changeSlide(slide + 1);
      break;
    case "prev":
      changeSlide(slide - 1);
      break;
    case "slide":
      changeSlide(+v);
      break;
    case "fav":
      if (data.fav.includes(+v)) data.fav = data.fav.filter((x) => x !== +v);
      else data.fav.unshift(+v);
      save();
      if (page === "favs") render();
      else
        document
          .querySelectorAll('[data-act="fav:' + v + '"]')
          .forEach((el) => (el.outerHTML = fav(+v, data)));
      break;
    case "game":
      navigate(() => openGame(+v));
      break;
    case "random": {
      const ids = listIds(page, data, filter);
      navigate(() => openGame(ids[Math.floor(Math.random() * ids.length)]));
      break;
    }
    case "back":
      navigate(back);
      break;
    case "rules":
      dialog(
        "<h2>Как играть</h2><p>" +
          games[id][3] +
          "</p>" +
          btn("close", "Понятно", "cmd primary"),
      );
      break;
    case "reset":
      dialog(
        "<h2>Начать заново?</h2><p>Прогресс этой партии будет потерян.</p>" +
          btn("again", "Новая партия", "cmd primary") +
          btn("close", "Отмена", "cmd"),
      );
      break;
    case "again":
      modal.close();
      openGame(id, true);
      break;
    case "pause":
      running ? stop() : run();
      draw();
      break;
    case "move":
      step(v);
      break;
  }
});
modal.addEventListener("close", syncBack);
modal.addEventListener("click", (e) => {
  if (e.target !== modal) return;
  const r = modal.getBoundingClientRect();
  if (
    e.clientX < r.left ||
    e.clientX > r.right ||
    e.clientY < r.top ||
    e.clientY > r.bottom
  )
    modal.close();
});
document.addEventListener("contextmenu", (e) => {
  const el = e.target.closest(".mines button");
  if (id === 0 && el && !modal.open) {
    e.preventDefault();
    step("f" + el.dataset.act.slice(6));
  }
});
document.addEventListener("keydown", (e) => {
  if (modal.open || e.altKey || e.ctrlKey || e.metaKey) return;
  if (e.key === "Enter" && e.target?.closest?.(".top button")) return;
  if (e.key === "Escape") {
    back();
    return;
  }
  if (id === null) {
    if (page === "games" && ["ArrowLeft", "ArrowRight"].includes(e.key))
      changeSlide(slide + (e.key === "ArrowRight" ? 1 : -1));
    return;
  }
  let k = e.key.toLowerCase(),
    a = k.replace("arrow", "");
  if ([2, 3, 5].includes(id) && directions.includes(a)) {
    e.preventDefault();
    step(a);
  } else if (id === 2 && k === " ") {
    e.preventDefault();
    running ? stop() : run();
    draw();
  } else if (
    id === 4 &&
    (/^[а-яё]$/.test(k) || ["backspace", "enter"].includes(k))
  ) {
    e.preventDefault();
    step(k === "enter" ? "ok" : k === "backspace" ? "del" : k);
  }
});
document.addEventListener(
  "touchstart",
  (e) => {
    touch =
      !modal.open &&
      e.touches.length === 1 &&
      e.target.closest(".hero,.snake,.tiles,.maze")
        ? e.touches[0]
        : null;
  },
  { passive: true },
);
document.addEventListener(
  "touchend",
  (e) => {
    const from = touch;
    touch = null;
    if (!from || modal.open) return;
    const dx = e.changedTouches[0].clientX - from.clientX,
      dy = e.changedTouches[0].clientY - from.clientY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (id === null && Math.abs(dx) < Math.abs(dy)) return;
    if (e.cancelable) e.preventDefault();
    if (id === null) changeSlide(slide + (dx < 0 ? 1 : -1));
    else
      step(
        Math.abs(dx) > Math.abs(dy)
          ? dx < 0
            ? "left"
            : "right"
          : dy < 0
            ? "up"
            : "down",
      );
  },
  { passive: false },
);
document.addEventListener("visibilitychange", () => {
  if (document.hidden && running) {
    stop();
    draw();
  }
});
setInterval(() => {
  if (
    id === 7 &&
    !modal.open &&
    data.states[7].end === undefined &&
    Date.now() - data.states[7].last >= 5000
  )
    step("collect");
}, 1000);
try {
  web?.BackButton?.onClick(back);
} catch {}
render();
if (!storageOK) toast("Сохранения недоступны на этом устройстве.");
