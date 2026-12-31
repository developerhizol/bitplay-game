import { games, range } from "./engine.js";
import { btn, icon, art, linework, motes, scriptArt } from "./view.js";
import { sagas, endings } from "./chronicles.js";

export const slides = [
  [
    6,
    "vault",
    "Седьмой звон",
    "Семь лет назад твоя сестра исчезла. Этой ночью колокол под городом заговорил её голосом.",
  ],
  [
    1,
    "fleet",
    "Стальной прилив",
    "За пеленой шторма скрывается вражеская эскадра. Вычисли её позиции и потопи все четыре корабля.",
  ],
  [
    8,
    "raid",
    "Последний рейс",
    "Двенадцать ночей до отплытия ледокола. Проведи последний трамвай через заражённый город.",
  ],
];
const menu = [
  ["games", "gamepad-2", "Игры"],
  ["favs", "heart", "Избранное"],
  ["stats", "trophy", "Прогресс"],
];
export const fav = (i, d) =>
  btn(
    "fav:" + i,
    icon("heart", 20),
    "fav square " + (d.fav.includes(i) ? "liked" : ""),
    d.fav.includes(i) ? "Убрать из избранного" : "В избранное",
  );
export const resumable = (i, d) => d.states[i] && d.states[i].end === undefined;
export const soundButton = (d) =>
  btn(
    "sound",
    icon(d.sound ? "volume-2" : "volume-x", 20),
    "square",
    d.sound ? "Отключить звук" : "Включить звук",
  );
export function header(page, d) {
  return (
    '<header><div class="wrap">' +
    btn(
      "page:games",
      '<img src="/mark.svg" alt="">Bitplay',
      "brand",
      "Bitplay — главная",
    ) +
    "<nav>" +
    menu
      .map(([key, ic, label]) =>
        btn("page:" + key, icon(ic, 19) + label, page === key ? "active" : ""),
      )
      .join("") +
    '</nav><div class="tools">' +
    soundButton(d) +
    btn("settings", icon("settings", 20), "square", "Настройки") +
    btn("page:stats", art(6), "avatar", "Открыть прогресс") +
    "</div></div></header>"
  );
}
export function hero(slide, d) {
  const [i, skin, sub, copy] = slides[slide];
  const h = i === 8 ? "Зомби-<wbr>апокалипсис" : games[i][0];
  const artNav = slides
    .map(([k, image], j) =>
      btn(
        "slide:" + j,
        '<img alt="" src="/art/' + image + '.webp">',
        "thumb " + (j === slide ? "current" : ""),
        games[k][0],
      ),
    )
    .join("");
  return (
    '<section class="hero ' +
    skin +
    '" aria-label="Подборка игр"><div class="backdrop"><img class="panorama" alt="" fetchpriority="high" src="/art/' +
    skin +
    '.webp">' +
    motes(skin, 26) +
    '</div><div class="wrap heroInner"><div class="copy"><div class="titleSet"><div class="subtitle">' +
    linework() +
    sub +
    linework() +
    "</div><h1>" +
    h +
    "</h1></div><p>" +
    copy +
    '</p><div class="actions">' +
    btn(
      "game:" + i,
      '<svg viewBox="0 0 20 20" fill="currentColor" width="18" height="18" aria-hidden="true"><path d="M4 3.6q0-2 2-1l11 6q2 1.4 0 2.8l-11 6q-2 1-2-1z"/></svg>' +
        (resumable(i, d) ? "Продолжить" : "Играть"),
      "primary play",
    ) +
    fav(i, d) +
    '</div></div><div class="pager">' +
    btn("prev", icon("chevron-left", 23), "skip", "Назад по подборке") +
    artNav +
    btn("next", icon("chevron-right", 23), "skip", "Дальше по подборке") +
    "</div></div></section>"
  );
}
const tags = ["Все игры", "Головоломки", "Аркады и стратегия", "С сюжетом"];
const sets = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8],
  [0, 3, 4, 5],
  [1, 2, 7],
  [6, 8],
];
export function listIds(page, d, filter) {
  return page === "favs" ? d.fav : sets[filter];
}
export function card(i, d, order) {
  const [name, genre, ic] = games[i];
  const save = resumable(i, d);
  const note = save
    ? '<span class="resume">' + icon("play", 11) + "Продолжить</span>"
    : "";
  return (
    '<article style="--delay:' +
    Math.min(order, 4) * 38 +
    'ms">' +
    btn(
      "game:" + i,
      art(i) +
        note +
        '<span class="meta"><strong>' +
        name.replace("-", "-<wbr>") +
        "</strong><span>" +
        icon(ic, 14) +
        genre +
        '</span></span><i class="go">' +
        icon("arrow-up-right", 19) +
        "</i>",
      "card",
      name,
    ) +
    fav(i, d) +
    "</article>"
  );
}
export function shelf(page, d, filter) {
  const ids = listIds(page, d, filter),
    home = page === "games";
  const label = home
    ? "<h2>" +
      btn(
        "genres",
        tags[filter] + icon("chevron-down", 20),
        "genres",
        "Выбрать игры",
      ) +
      "</h2>"
    : "<h1>Избранное</h1>";
  return (
    '<section class="wrap shelf"><div class="section-title">' +
    label +
    (ids.length
      ? '<span class="total">' +
        ids.length +
        "</span>" +
        btn(
          "random",
          icon("shuffle", 18) + "<span>Случайная игра</span>",
          "shuffle",
          "Случайная игра",
        )
      : "") +
    "</div>" +
    (ids.length
      ? '<div class="catalog">' +
        ids.map((i, order) => card(i, d, order)).join("") +
        "</div>"
      : '<div class="empty">' +
        icon("heart", 36) +
        "<h2>Пока пусто</h2><p>Нажми на сердечко на обложке любимой игры.</p>" +
        btn("page:games", "Выбрать игру", "cmd primary") +
        "</div>") +
    "</section>"
  );
}
export function journal(id, s) {
  return (
    "<h2>Журнал</h2><p>" +
    sagas[id] +
    "</p>" +
    (s.log.length
      ? '<ol class="timeline">' +
        s.log
          .map(
            ([place, act, detail]) =>
              "<li><small>" +
              place +
              "</small>" +
              act +
              (detail ? "<p>" + detail + "</p>" : "") +
              "</li>",
          )
          .join("") +
        "</ol>"
      : "<p>Здесь появятся твои решения.</p>") +
    (id === 8
      ? "<p>С наступлением дня тратится порция еды. Без неё ты теряешь 3 здоровья.</p>"
      : "")
  );
}
export function archive(id, k) {
  const [title, img, , story] = endings[id][k];
  return (
    '<img class="memory" alt="" src="' +
    scriptArt(id, img) +
    '"><h2>' +
    title +
    "</h2><p>" +
    story.replaceAll("\n\n", "</p><p>") +
    "</p>"
  );
}
export function stats(d) {
  const all = Object.values(d.stats),
    sum = (k) => all.reduce((a, b) => a + b[k], 0);
  const info = [
    ["Завершено", sum("rounds"), "flag"],
    ["Победы", sum("wins"), "trophy"],
    ["Открыто игр", all.length + "/9", "gamepad-2"],
  ];
  return (
    '<div class="wrap profile"><h1>Прогресс</h1><div class="summary">' +
    info
      .map(
        ([t, n, i]) =>
          "<div>" + icon(i, 20) + "<strong>" + n + "</strong>" + t + "</div>",
      )
      .join("") +
    '</div><div class="records"><section><h2>Коллекция финалов</h2>' +
    [6, 8]
      .map(
        (i) =>
          "<h3>" +
          sagas[i] +
          '</h3><div class="endgrid">' +
          Object.entries(endings[i])
            .map(([k, [name, img]], n) => {
              const seen = d.unlocked.includes(i + "-" + k);
              return btn(
                "epilogue:" + i + "-" + k,
                '<img alt="" src="' +
                  scriptArt(i, img) +
                  '">' +
                  (seen ? "" : icon("lock-keyhole", 19)) +
                  "<span>" +
                  (seen ? name : "Финал " + (n + 1)) +
                  "</span>",
                "endcard",
                "",
                !seen,
              );
            })
            .join("") +
          "</div>",
      )
      .join("") +
    '<p class="hint">Открой разные финалы и перечитай их здесь.</p></section><section><h2>Статистика</h2><div class="rows">' +
    games
      .map(([name], i) =>
        btn(
          "game:" + i,
          art(i) +
            "<span>" +
            name +
            "</span><b>" +
            (d.stats[i]?.wins || 0) +
            " / " +
            (d.stats[i]?.rounds || 0) +
            "</b>" +
            icon("chevron-right", 18),
          "line",
        ),
      )
      .join("") +
    '</div><p class="hint">Победы и завершённые партии на этом устройстве.</p></section></div></div>'
  );
}
export function gameRoom(id) {
  return (
    '<main class="room r' +
    id +
    (sagas[id] ? " saga" : "") +
    '"><div class="wallpaper" style="background-image:url(/art/' +
    (id === 6
      ? "vault"
      : id === 8
        ? "raid"
        : id === 1
          ? "fleet"
          : "cover" + id) +
    '.webp)"></div><div class="top">' +
    btn("back", icon("arrow-left", 21), "square", "В каталог") +
    "<h1>" +
    games[id][0] +
    "</h1>" +
    btn("rules", icon("circle-help"), "square", "Правила") +
    btn("reset", icon("rotate-ccw"), "square", "Заново") +
    '</div><div id="game"></div></main>'
  );
}
