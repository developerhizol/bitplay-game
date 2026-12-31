import test from "node:test";
import assert from "node:assert/strict";
import { start, move } from "../static/engine.js";
import { chapter, endings } from "../static/chronicles.js";
import { renderGame } from "../static/view.js";
const eq = assert.equal;
function travel(id, actions) {
  let s = start(id);
  for (const a of actions.split(" ")) {
    assert.equal(s.end, undefined, "Преждевременный финал " + s.ending);
    assert(
      chapter(id, s).options.some((q) => q.act === a && !q.locked),
      "Действие " + a + " недоступно в главе " + chapter(id, s).chapter,
    );
    move(id, s, a);
    s = JSON.parse(JSON.stringify(s));
    assert(s.hp >= 0 && (!s.food || s.food >= 0));
    assert.doesNotMatch(renderGame(id, s, false), /undefined|NaN/);
  }
  return s;
}
const fork = "sneak fork attack parry attack middle crawl oath buy";
const duo = "answer save attack parry attack right ask forge";
const tram = "parts boy fire lada listen ration bridge fiddle wire lamp eat";
const paths = {
  6: {
    home: duo + " parry attack parry attack attack chord",
    flood:
      "sneak save attack parry attack low repeat ask tune parry attack parry attack cut",
    keep: fork + " parry attack parry attack attack stay",
    echo: "answer save attack attack attack attack right ask forge attack attack",
  },
  8: {
    chorus: tram + " both",
    boat: "food pass fire tools strip ration detour shots rest dark eat ship",
    depot: "food pass ram lada listen aid bridge shots rest dark eat return",
    ice: "parts boy ram tools listen aid jump shots",
  },
};
for (const n of [6, 8])
  for (const k of Object.keys(endings[n]))
    test("Прохождение. " + endings[n][k][0], () => {
      let state = travel(n, paths[n][k]);
      eq(state.ending, k);
      eq(state.end, endings[n][k][2]);
      eq(chapter(n, state).options.length, 0);
      const save = JSON.stringify(state);
      move(n, state, "attack");
      eq(JSON.stringify(state), save);
      if (n === 8 && state.end) eq(state.nights, 12);
    });
test("Зелье не тратит ход, парирование зависит от силы удара", () => {
  const s = travel(6, "answer save heal parry parry");
  eq(s.pots, 0);
  eq(s.turn, 2);
  eq(s.hp, 23);
  eq(s.monster, 6);
  const saved = JSON.stringify(s);
  for (const a of ["heal", "fake", "ship", "home", "chord"]) move(6, s, a);
  eq(JSON.stringify(s), saved);
});
test("Решения изменяют доступные финалы", () => {
  const s = travel(6, fork + " parry attack parry attack attack");
  const saved = JSON.stringify(s);
  move(6, s, "chord");
  eq(JSON.stringify(s), saved);
  const t = travel(8, tram);
  eq(chapter(8, t).options.filter((o) => !o.locked).length, 3);
});
test("У каждого выбора за 12 ночей есть продолжение или эпилог", () => {
  const finals = new Set();
  let routes = 0;
  function visit(s) {
    if (s.end !== undefined) {
      routes++;
      finals.add(s.ending);
      assert(s.nights <= 12);
      return;
    }
    assert(s.nights < 12);
    const choices = chapter(8, s).options.filter((c) => !c.locked);
    assert(choices.length);
    for (const q of choices) {
      const next = structuredClone(s);
      move(8, next, q.act);
      eq(next.nights, s.nights + 1);
      assert(
        next.food >= 0 &&
          next.hp >= 0 &&
          next.ammo >= 0 &&
          next.parts <= 3 &&
          next.hp <= 12,
      );
      visit(next);
    }
  }
  visit(start(8));
  assert.deepEqual(finals, new Set(Object.keys(endings[8])));
  console.log("Полных маршрутов трамвая с учётом поражений — " + routes);
});
test("Проверка всех сюжетных развилок Подземелья с тактическим боем", () => {
  const finals = new Set();
  function visit(s) {
    if (s.ending) {
      finals.add(s.ending);
      return;
    }
    let choices = chapter(6, s).options.filter((o) => !o.locked);
    assert(choices.length);
    if (s.monster)
      choices = choices.filter(
        (q) =>
          q.act ===
          ((s.node === "keeper" ? s.turn % 3 === 1 : s.turn % 2 === 0)
            ? "parry"
            : "attack"),
      );
    assert(choices.length);
    for (const q of choices) {
      const next = structuredClone(s);
      move(6, next, q.act);
      visit(next);
    }
  }
  visit(start(6));
  for (const k of ["home", "flood", "keep"]) assert(finals.has(k));
});
