import { chapter } from "../static/chronicles.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  start,
  move,
  games,
  around,
  range,
  hits,
  grade,
  slide,
  settle,
  income,
} from "../static/engine.js";
import { renderGame } from "../static/view.js";
import { words } from "../static/words.js";
const eq = assert.deepEqual;
let seed = 321;
Math.random = () =>
  (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
test("9 игр. Все начальные состояния сериализуются", () => {
  eq(games.length, 9);
  for (let id of range(9)) {
    const s = start(id);
    eq(JSON.parse(JSON.stringify(s)), s);
    assert(!renderGame(id, s, false).includes("undefined"));
  }
});
test("Сапёр. Все первые ходы и 490 побед", () => {
  for (let x = 0; x < 490; x++) {
    let s = start(0),
      j = x % 49;
    move(0, s, "m" + j);
    eq(s.mines.length, 8);
    eq(new Set(s.mines).size, 8);
    assert(s.open.includes(j));
    assert(around(j, 7, true).every((i) => !s.mines.includes(i)));
    for (let i = 0; i < 49; i++) if (!s.mines.includes(i)) move(0, s, "m" + i);
    eq(s.end, true);
  }
});
test("Сапёр. Флаг, снятие, поражение и блокировка хода", () => {
  let s = start(0);
  move(0, s, "m2");
  let a = s.mines[0];
  move(0, s, "f" + a);
  move(0, s, "m" + a);
  eq(s.flags, [a]);
  eq(s.end, undefined);
  move(0, s, "f" + a);
  move(0, s, "m" + a);
  eq(s.end, false);
  move(0, s, "mode");
  eq(s.flag, false);
});
test("Флот. Нет касаний у 600 расстановок", () => {
  for (let k = 0; k < 300; k++) {
    let s = start(1);
    for (let fleet of [s.mine, s.enemy]) {
      eq(
        fleet.map((p) => p.length),
        [3, 2, 2, 1],
      );
      for (let ship of fleet)
        for (let i of ship) {
          assert(i >= 0 && i < 36);
          for (let other of fleet)
            if (ship !== other)
              assert(
                !other.some((j) => j === i || around(i, 6, true).includes(j)),
              );
        }
    }
  }
});
test("Морской бой. Победа, повтор и бот", () => {
  let s = start(1);
  for (let i of s.enemy.flat()) {
    move(1, s, "m" + i);
    move(1, s, "m" + i);
  }
  eq(s.end, true);
  eq(s.shots.length, 8);
  eq(s.bot.length, 0);
  let loss = false;
  for (let x = 0; x < 100; x++) {
    let t = start(1);
    for (let i of range(36))
      if (!t.enemy.flat().includes(i)) move(1, t, "m" + i);
    if (t.end === false) {
      loss = true;
      eq(hits(t.mine, t.bot), 8);
    }
  }
  assert(loss);
});
test("Змейка. Направление, еда и удар", () => {
  let s = start(2);
  move(2, s, "left");
  move(2, s, "tick");
  eq(s.body[0], 77);
  for (let i of range(3)) move(2, s, "tick");
  eq(s.body.length, 4);
  for (let i of range(4)) move(2, s, "tick");
  eq(s.end, false);
});
test("Змейка. 15 яблок", () => {
  let s = start(2);
  s.body = range(17).map((i) => 24 - i);
  s.food = 25;
  move(2, s, "tick");
  eq(s.end, true);
});
test("2048. Слияние, направление и 10 000 проверок суммы", () => {
  let f = [2, 2, 2, 2, ...Array(12).fill(0)];
  eq(slide(f, "right").field.slice(0, 4), [0, 0, 4, 4]);
  eq(slide(f, "down").field.slice(12), [2, 2, 2, 2]);
  for (let x = 0; x < 2500; x++) {
    let b = range(16).map(() => [0, 2, 4, 8][Math.floor(Math.random() * 4)]);
    let sum = (a) => a.reduce((u, v) => u + v, 0);
    for (let d of ["left", "right", "up", "down"])
      eq(sum(b), sum(slide(b, d).field));
  }
});
test("2048. Финалы и пустой сдвиг", () => {
  let s = { field: [1024, 1024, ...Array(14).fill(0)], score: 0 };
  move(3, s, "up");
  eq(s.field.filter(Boolean).length, 2);
  move(3, s, "left");
  eq(s.end, true);
  eq(s.score, 2048);
  s = { field: [8, 8, 2, 8, 4, 8, 4, 16, 8, 4, 16, 4, 4, 8, 4, 8], score: 0 };
  move(3, s, "right");
  eq(s.end, false);
});
test("Wordle. Повторы и Ё", () => {
  eq(grade("маска", "ааааа"), [0, 2, 0, 0, 2]);
  eq(grade("лодка", "ааалл"), [1, 0, 0, 1, 0]);
  for (let word of words) {
    let s = { word, draft: "", guesses: [] };
    for (let c of word.replace("е", "ё")) move(4, s, c);
    move(4, s, "ok");
    eq(s.end, true);
  }
});
test("Wordle. Повторный ответ не расходует попытку", () => {
  let s = { word: "акула", draft: "", guesses: [] };
  for (let w of [
    "полка",
    "полка",
    "банка",
    "нитка",
    "доска",
    "гроза",
    "карта",
  ]) {
    s.draft = w;
    move(4, s, "ok");
  }
  eq(s.end, false);
  eq(s.guesses.length, 6);
});
function path(s, target) {
  let queue = [[s.pos, []]],
    visited = new Set();
  while (queue.length) {
    const [p, steps] = queue.shift();
    if (target === p) return steps;
    if (visited.has(p)) continue;
    visited.add(p);
    for (let i of around(p, 7))
      if (s.path.includes(i)) queue.push([i, [...steps, i]]);
  }
  throw Error("Нет пути");
}
test("Лабиринт. Решаемость 500 карт", () => {
  for (let x = 0; x < 500; x++) {
    let s = start(5);
    eq(s.path.length, 31);
    // Берём более короткий из двух маршрутов через кристаллы.
    const [a, b] = s.gems;
    const route = (u, v) => [
      ...path(s, u),
      ...path({ ...s, pos: u }, v),
      ...path({ ...s, pos: v }, 48),
    ];
    const steps = [route(a, b), route(b, a)].sort(
      (x, y) => x.length - y.length,
    )[0];
    assert(steps.length <= 60);
    for (let i of steps) move(5, s, "m" + i);
    eq(s.end, true);
  }
});
test("Лабиринт. Кончились шаги", () => {
  let s = start(5);
  s.left = 1;
  move(5, s, "m" + s.path[1]);
  eq(s.end, false);
});
test("Бизнес. Цена и пассивный доход", () => {
  let s = start(7);
  move(7, s, "shop0");
  eq(income(s), 3);
  eq(s.cash, 0);
  settle(s, s.last + 4999);
  eq(s.cash, 0);
  settle(s, s.last + 5000);
  eq(s.cash, 3);
  settle(s, s.last + 86400000);
  eq(s.cash, 3 + 5760 * 3);
  eq(s.end, true);
});
test("Случайные ходы. Все игры, восстановление из JSON", () => {
  let inputs = [
    range(49).map((i) => "m" + i),
    range(36).map((i) => "m" + i),
    ["tick", "up", "down", "right", "left"],
    ["up", "down", "right", "left"],
    [..."абвгде", "ok", "del"],
    ["up", "down", "right", "left"],
    ["attack", "go", "risk", "heal", "forge", "heavy"],
    ["work", "shop0", "shop1"],
    ["food", "parts", "ammo", "rest"],
  ];
  for (let i of range(9)) {
    let s = start(i);
    for (let k = 0; k < 1000; k++) {
      const valid =
        i === 6 || i === 8
          ? chapter(i, s)
              .options.filter((c) => !c.locked)
              .map((c) => c.act)
          : inputs[i];
      const a = valid[Math.floor(Math.random() * valid.length)];
      move(i, s, a);
      const html = renderGame(i, s, false);
      assert(!/undefined|NaN/.test(html));
      s = s.end === undefined ? JSON.parse(JSON.stringify(s)) : start(i);
    }
  }
});
