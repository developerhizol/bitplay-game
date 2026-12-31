import { chapter, enemyHit, sagas } from "./chronicles.js";
import { icons } from "./icons.js";
import {
  games,
  range,
  countMines,
  sea,
  hits,
  grade,
  income,
  cost,
  shops,
} from "./engine.js";
export function icon(name, size = 20) {
  return (
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' +
    (icons[name] || icons.star) +
    "</svg>"
  );
}
export function btn(a, body, cls = "", label = "", disabled = false) {
  return (
    '<button type="button" class="' +
    cls +
    '" data-act="' +
    a +
    '" ' +
    (label ? 'aria-label="' + label + '" title="' + label + '"' : "") +
    (disabled ? " disabled" : "") +
    ">" +
    body +
    "</button>"
  );
}
export const art = (id) =>
  '<span class="art"><img src="/art/cover' + id + '.webp" alt=""></span>';
const action = (a, body, cls = "", label = "", disabled = false) =>
  btn("move:" + a, body, cls, label, disabled);
function board(n, type, cell) {
  return (
    '<div class="board ' +
    type +
    '" style="--n:' +
    n +
    '">' +
    range(n * n)
      .map(cell)
      .join("") +
    "</div>"
  );
}
function pad() {
  return (
    '<div class="pad">' +
    ["left", "up", "down", "right"]
      .map((a, i) =>
        action(
          a,
          icon("arrow-" + a),
          "square",
          ["Влево", "Вверх", "Вниз", "Вправо"][i],
        ),
      )
      .join("") +
    "</div>"
  );
}
const metric = (name, label, value) =>
  "<span>" + icon(name, 17) + label + " <b>" + value + "</b></span>";
const command = (a, ic, title, off = false, cls = "") =>
  action(a, icon(ic, 18) + title, "cmd " + cls, "", off);
const seaLabels = {
  hit: "Попадание",
  miss: "Мимо",
  sunk: "Потоплен",
  water: "Вода",
  ship: "Корабль",
};
function seaGrid(ships, shots, enemy, done) {
  return board(6, "sea", (i) => {
    let t = sea(ships, shots, i);
    if (t === "ship" && enemy && !done) t = "water";
    let c =
      t === "hit" || t === "sunk"
        ? icon("x", 16)
        : t === "miss"
          ? "<i></i>"
          : "";
    // Paint the visible fleet as joined hull sections. Do not mark hidden enemies.
    if (t === "ship" || t === "sunk" || (!enemy && t === "hit")) {
      const ship = ships.find((p) => p.includes(i)),
        slot = ship.indexOf(i);
      const vertical = ship[1] - ship[0] === 6;
      const shape =
        ship.length === 1
          ? "solo"
          : slot === 0
            ? "bow"
            : slot === ship.length - 1
              ? "stern"
              : "mid";
      c =
        '<i class="hull ' +
        shape +
        (vertical ? " vertical" : "") +
        '"></i>' +
        c;
    }
    return enemy
      ? action(
          "m" + i,
          c,
          t,
          "АБВГДЕ"[i % 6] +
            (1 + Math.floor(i / 6)) +
            " " +
            (t === "water" ? "" : seaLabels[t]),
          shots.includes(i),
        )
      : '<span class="' + t + '">' + c + "</span>";
  });
}
function word(s) {
  const used = {};
  const tiles = boardWords();
  function boardWords() {
    return range(6)
      .map((i) => {
        const w = s.guesses[i] ?? (i === s.guesses.length ? s.draft : "");
        const g = s.guesses[i] ? grade(s.word, w) : [];
        return range(5)
          .map((j) => {
            if (g.length) used[w[j]] = Math.max(used[w[j]] ?? 0, g[j]);
            return (
              '<span class="letter g' +
              (g[j] ?? "") +
              '">' +
              (w[j] || "") +
              "</span>"
            );
          })
          .join("");
      })
      .join("");
  }
  return (
    '<div class="words">' +
    tiles +
    '</div><div class="keys">' +
    ["йцукенгшщзхъ", "фывапролджэ", "ячсмитьбю"]
      .map(
        (row) =>
          "<div>" +
          [...row].map((c) => action(c, c, "g" + (used[c] ?? ""))).join("") +
          "</div>",
      )
      .join("") +
    "<div>" +
    action("del", icon("delete") + "Стереть") +
    action("ok", "Проверить", "primary") +
    "</div></div>"
  );
}
function story(id, title, info, progress) {
  return (
    '<div class="story">' +
    art(id) +
    "<div><strong>" +
    title +
    "</strong><p>" +
    info +
    '</p></div></div><div class="meter"><i style="width:' +
    Math.min(100, progress * 100) +
    '%"></i></div>'
  );
}
export function renderGame(id, s, running) {
  let m = "",
    body = "",
    hint = "",
    controls = "";
  switch (id) {
    case 0:
      m =
        metric("bomb", "Мин", 8) +
        metric("flag", "Флаги", s.flags.length + "/8") +
        metric("grid-2x2", "Открыто", s.open.length + "/41");
      body = board(7, "mines", (i) => {
        const n = countMines(s, i),
          open = s.open.includes(i),
          bomb = s.end !== undefined && s.mines.includes(i),
          flag = s.flags.includes(i);
        return action(
          "m" + i,
          bomb ? icon("bomb") : flag ? icon("flag", 17) : open ? n || "" : "",
          bomb ? "exploded" : open ? "open n" + n : flag ? "marked" : "",
          "Клетка " + (i + 1) + (flag ? " флаг" : ""),
          open,
        );
      });
      controls = command(
        "mode",
        s.flag ? "mouse-pointer-2" : "flag",
        s.flag ? "Открывать клетки" : "Ставить флаги",
        false,
        s.flag ? "primary" : "",
      );
      hint = s.flag
        ? "Режим флага. Нажми на клетку для отметки."
        : "Открой все клетки без мин.";
      break;
    case 1:
      m =
        metric("crosshair", "Попадания", hits(s.enemy, s.shots) + "/8") +
        metric("ship", "Уцелело", 8 - hits(s.mine, s.bot) + "/8");
      body =
        '<div class="fleets"><section>Противник' +
        seaGrid(s.enemy, s.shots, true, s.end !== undefined) +
        "</section><section>Твой флот" +
        seaGrid(s.mine, s.bot, false, true) +
        "</section></div>";
      hint = "Стреляй по кораблям противника.";
      break;
    case 2:
      m = metric("apple", "Яблок", s.body.length - 3 + "/15");
      body = board(
        12,
        "snake",
        (i) =>
          '<span class="' +
          (s.body[0] === i
            ? "head"
            : s.body.includes(i)
              ? "tail"
              : i === s.food
                ? "food"
                : "") +
          '">' +
          (i === s.food ? icon("apple", 17) : "") +
          "</span>",
      );
      controls =
        pad() +
        btn(
          "pause",
          icon(running ? "pause" : "play") + (running ? "Пауза" : "Поехали"),
          running ? "cmd" : "cmd primary",
        );
      hint = running
        ? "Меняй направление свайпом или стрелками."
        : "Нажми «Поехали» или выбери направление.";
      break;
    case 3:
      m =
        metric("trophy", "Счёт", s.score) +
        metric("crown", "Плитка", Math.max(...s.field));
      body = board(
        4,
        "tiles",
        (i) =>
          '<span class="v' +
          s.field[i] +
          (i === s.fresh ? " pop" : "") +
          '">' +
          (s.field[i] || "") +
          "</span>",
      );
      hint = "Сдвигай плитки свайпом или стрелками.";
      controls = pad();
      break;
    case 4:
      m = metric("target", "Попытка", Math.min(6, s.guesses.length + 1) + "/6");
      body = word(s);
      hint = "Введи любое слово из пяти букв.";
      break;
    case 5:
      m =
        metric("gem", "Кристаллы", 2 - s.gems.length + "/2") +
        metric("move", "Шагов", s.left);
      body = board(7, "maze", (i) =>
        action(
          "m" + i,
          i === s.pos
            ? '<img class="heroPiece" alt="" src="/mark.svg">'
            : s.gems.includes(i)
              ? icon("gem")
              : i === 48
                ? icon("door-open")
                : "",
          s.path.includes(i)
            ? "path" +
                (s.pos === i
                  ? " here"
                  : s.gems.includes(i)
                    ? " jewel"
                    : i === 48
                      ? " portal"
                      : s.trail?.includes(i)
                        ? " traced"
                        : "")
            : "wall",
          "Клетка " + (i + 1),
        ),
      );
      hint = "Собери оба кристалла и найди выход.";
      controls = pad();
      break;
    case 6:
    case 8:
      return renderChapter(id, s);
    case 7:
      m =
        metric("coins", "Монеты", s.cash) +
        metric("clock-3", "За 5 сек.", income(s));
      body = story(id, "Свой бизнес", "Цель — 5 000 монет", s.cash / 5000);
      controls =
        shops
          .map((name, i) =>
            command(
              "shop" + i,
              ["coffee", "croissant", "factory"][i],
              name +
                " · ур. " +
                s.level[i] +
                " <small>+" +
                [3, 22, 125][i] +
                "</small> <b>" +
                icon("coins", 15) +
                cost(s, i) +
                "</b>",
              s.cash < cost(s, i),
              "shop",
            ),
          )
          .join("") +
        command(
          "work",
          "briefcase-business",
          "Заказ +" + (5 + s.level.reduce((a, b) => a + b, 0)),
          false,
          "primary",
        );
      break;
  }
  const done = s.end !== undefined;
  return (
    '<div class="table"><div class="surface ' +
    (done ? "done" : "") +
    '">' +
    body +
    '</div><div class="side"><div class="identity">' +
    art(id) +
    "<div>" +
    icon(games[id][2], 22) +
    "<h2>" +
    games[id][0] +
    '</h2></div></div><div class="metrics">' +
    m +
    "</div>" +
    (done
      ? '<section class="finish"><strong>' +
        (s.end ? "Победа!" : "Партия окончена") +
        "</strong><p>" +
        (id === 4 ? "Слово — " + s.word.toUpperCase() : games[id][0]) +
        "</p>" +
        btn("again", icon("rotate-ccw") + "Ещё раз", "primary cmd") +
        "</section>"
      : '<p class="hint" role="status">' +
        (s.info || hint) +
        '</p><div class="controls">' +
        controls +
        "</div>") +
    "</div></div>"
  );
}

// Chrome shared by the catalogue, scenes and gallery.
export const scriptArt = (id, p) =>
  "/art/" + (id === 6 ? "bell" : "snow") + p + ".webp";
export function motes(type, n = 16) {
  return (
    '<div class="motes ' +
    type +
    '" aria-hidden="true">' +
    range(n)
      .map(
        (i) =>
          '<i style="--x:' +
          ((i * 37 + 41) % 99) +
          "%;--y:" +
          ((i * 73 + 17) % 91) +
          "%;--i:" +
          i +
          ";--s:" +
          (1 + (i % 3)) +
          "px;--t:" +
          (4 + 0.7 * (i % 7)) +
          's"></i>',
      )
      .join("") +
    "</div>"
  );
}
export function linework() {
  return '<svg class="filigree" viewBox="0 0 120 18" fill="currentColor" aria-hidden="true"><path d="M0 9 76 8 87 4 100 9 87 14 76 10ZM103 9l8-6 8 6-8 6z" fill-rule="evenodd"/><path d="M91 1l14 8-14 8 16-8z"/></svg>';
}
function renderChapter(id, s) {
  const z = id === 8,
    q = chapter(id, s),
    end = !!s.ending;
  const health = metric("heart-pulse", "Здоровье", s.hp + "/" + (z ? 12 : 24));
  const stats =
    health +
    (z
      ? metric("apple", "Еда", s.food) +
        metric("crosshair", "Патроны", s.ammo) +
        metric("radio", "Рация", s.parts + "/3")
      : metric("sword", "Сила", s.atk) +
        metric("flask-conical", "Зелья", s.pots) +
        metric("coins", "Монеты", s.gold));
  const count = z ? 12 : 8;
  const title = end
    ? "Эпилог"
    : (z ? "Ночь " : "Глава ") +
      String(q.chapter).padStart(2, "0") +
      " из " +
      count;
  const enemy = s.monster
    ? '<div class="boss"><span>' +
      icon("skull", 18) +
      q.title +
      "<b>" +
      s.monster +
      " / " +
      s.total +
      '</b></span><div class="meter"><i style="width:' +
      (100 * s.monster) / s.total +
      '%"></i></div></div>'
    : "";
  const previous = end ? [] : s.log.slice(-1);
  const result = previous.length
    ? '<div class="historyNote">' +
      icon("book-open-check", 15) +
      "<span>" +
      previous[0][1] +
      "</span></div>"
    : "";
  const body =
    '<div class="folio"><div class="sceneFrame"><img class="scene" alt="" src="' +
    scriptArt(id, q.art) +
    '">' +
    motes(z ? "raid" : "vault", 12) +
    enemy +
    '</div><div class="storyNumbers">' +
    stats +
    "</div>" +
    result +
    "</div>";
  const actions = q.options
    .map((c) =>
      action(
        c.act,
        icon(c.locked ? "lock-keyhole" : c.icon, 21) +
          "<span>" +
          c.label +
          "<small>" +
          c.sub +
          "</small></span>" +
          icon("chevron-right", 17),
        "choice",
        "",
        c.locked,
      ),
    )
    .join("");
  const duel = s.monster
    ? '<div class="warning">' +
      icon("swords", 18) +
      "Следующий удар врага <b>−" +
      enemyHit(s) +
      "</b></div>"
    : "";
  const bottom = end
    ? '<div class="actions">' +
      btn("again", icon("rotate-ccw", 18) + "Сначала", "cmd primary") +
      btn("back", "В каталог", "cmd") +
      "</div>"
    : '<div class="decisions">' + actions + "</div>";
  return (
    '<div class="volume ' +
    (s.monster ? "duel" : "") +
    (end ? " finalPage" : "") +
    '">' +
    body +
    '<section class="pageText"><div class="byline"><span><span class="sagaTitle">' +
    sagas[id] +
    " / </span>" +
    title +
    "</span>" +
    btn("log", icon("book-open-text", 17) + "Журнал", "log") +
    '</div><div class="plot" aria-live="polite"><h2>' +
    q.title +
    "</h2><p>" +
    q.text.replaceAll("\n\n", "</p><p>") +
    "</p></div>" +
    duel +
    (s.info && !end
      ? '<div class="report" role="status">' + s.info + "</div>"
      : "") +
    bottom +
    "</section></div>"
  );
}
