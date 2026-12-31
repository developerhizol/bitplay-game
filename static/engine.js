import { freshStory, advance } from "./chronicles.js";
import { words } from "./words.js";
export const games = [
  [
    "Сапёр",
    "Логика",
    "bomb",
    "Открой все безопасные клетки. Число указывает, сколько мин в восьми соседних клетках. Выбери флаг, чтобы отмечать мины. На ПК работает правая кнопка мыши. Первый ход безопасен.",
  ],
  [
    "Морской бой",
    "Стратегия",
    "ship",
    "На каждом поле четыре корабля длиной 3, 2, 2 и 1. Стреляй по флоту соперника. Попадание даёт ещё один ход. При промахе стреляет компьютер. Уничтожь его флот первым.",
  ],
  [
    "Змейка",
    "Аркада",
    "apple",
    "Собери 15 яблок. Выбери направление стрелками или свайпом. Змейка движется сама. Не врезайся в хвост и стены. Пробел ставит игру на паузу.",
  ],
  [
    "2048",
    "Головоломка",
    "grid-2x2",
    "Сдвигай плитки свайпом или стрелками. Одинаковые соседи сливаются один раз за ход. Собери 2048, пока есть свободные ходы.",
  ],
  [
    "Wordle",
    "Слова",
    "notebook-text",
    "Угадай слово из пяти букв за шесть попыток. Зелёная буква на месте, жёлтая стоит в другом месте, серая лишняя. Можно пробовать любые пять русских букв. Ё считается Е.",
  ],
  [
    "Лабиринт",
    "Головоломка",
    "compass",
    "Забери оба кристалла и дойди до двери за 60 шагов. Твой герой отмечен золотом. Используй стрелки, свайпы или нажимай на соседние клетки.",
  ],
  [
    "Подземелье",
    "Ролевая игра",
    "swords",
    "Найди Миру до седьмого удара. В бою смотри, какой удар готовит враг. При силе от 6 парирование возвращает весь урон. Против лёгкой атаки оно снимает 2 урона и наносит 1. Выпад удваивает силу, но при ответе ты получишь на 3 урона больше. Зелье не тратит ход. У каждого выбора есть последствия. В журнале останутся твои решения.",
  ],
  [
    "Бизнес",
    "Симулятор",
    "briefcase-business",
    "Накопи 5 000 монет. Выполняй заказы, покупай предприятия и улучшай их. Доход начисляется раз в 5 секунд, в том числе за 8 часов вне игры. Монеты виртуальные.",
  ],
  [
    "Зомби-апокалипсис",
    "Выживание",
    "skull",
    "Доведи трамвай до порта за 12 ночей. В конце каждой ночи, включая последнюю, уходит одна порция еды. Если еды нет, ты теряешь 3 здоровья. Чтобы вызвать ледокол, собери 3 детали рации. Спутники могут открыть другой путь. Посмотри журнал, чтобы вспомнить свои решения.",
  ],
];
export const range = (n) => Array.from({ length: n }, (_, i) => i);
const pick = (a) => a[Math.floor(Math.random() * a.length)];
export const around = (i, n, diag = false) =>
  range(n * n).filter((j) => {
    const x = Math.abs((i % n) - (j % n)),
      y = Math.abs(Math.floor(i / n) - Math.floor(j / n));
    return (diag ? Math.max(x, y) : x + y) === 1;
  });
const next = (i, n, d) => {
  let j = i + ({ up: -n, down: n, left: -1, right: 1 }[d] ?? 0);
  return around(i, n).includes(j) ? j : -1;
};
export function fleet() {
  const ships = [],
    block = new Set();
  for (const k of [3, 2, 2, 1]) {
    const options = [];
    for (let i = 0; i < 36; i++)
      for (let d of [1, 6]) {
        let p = range(k).map((x) => i + x * d);
        if (
          p.every((x) => x < 36 && !block.has(x)) &&
          (d === 6 || (i % 6) + k <= 6)
        )
          options.push(p);
      }
    if (!options.length) return fleet();
    const ship = pick(options);
    ships.push(ship);
    for (const i of ship) {
      block.add(i);
      around(i, 6, true).forEach((j) => block.add(j));
    }
  }
  return ships;
}
export function sea(ships, shots, i) {
  let ship = ships.find((p) => p.includes(i));
  if (!shots.includes(i)) return ship ? "ship" : "water";
  return !ship ? "miss" : ship.every((x) => shots.includes(x)) ? "sunk" : "hit";
}
export const hits = (ships, shots) =>
  ships.flat().filter((i) => shots.includes(i)).length;
function fire(s, i) {
  if (s.shots.includes(i)) return;
  s.shots.push(i);
  let result = sea(s.enemy, s.shots, i);
  if (hits(s.enemy, s.shots) === 8) return (s.end = true);
  if (result !== "miss")
    return (s.info =
      result === "hit"
        ? "Попадание! Стреляй ещё."
        : "Корабль потоплен. Стреляй ещё.");
  let count = 0;
  do {
    const free = range(36).filter((j) => !s.bot.includes(j));
    const targets = s.bot
      .filter((j) => sea(s.mine, s.bot, j) === "hit")
      .flatMap((j) => around(j, 6))
      .filter((j) => free.includes(j));
    const j = pick(targets.length ? targets : free);
    s.bot.push(j);
    if (hits(s.mine, s.bot) === 8) return (s.end = false);
    if (sea(s.mine, s.bot, j) === "miss") break;
    count++;
  } while (true);
  s.info = count
    ? "Бот попал в цель " + count + " раз. Твой ход."
    : "Оба промахнулись. Твой ход.";
}
export const countMines = (s, i) =>
  around(i, 7, true).filter((j) => s.mines.includes(j)).length;
function mine(s, i, flag) {
  if (s.open.includes(i)) return;
  if (flag) {
    if (s.flags.includes(i)) s.flags = s.flags.filter((x) => x !== i);
    else if (s.flags.length < 8) s.flags.push(i);
    else s.info = "Все восемь флагов уже поставлены.";
    return;
  }
  if (s.flags.includes(i)) return (s.info = "Сначала сними флаг.");
  if (!s.mines.length) {
    let free = range(49).filter(
      (j) => j !== i && !around(i, 7, true).includes(j),
    );
    while (s.mines.length < 8)
      s.mines.push(...free.splice(Math.floor(Math.random() * free.length), 1));
  }
  if (s.mines.includes(i)) {
    s.hit = i;
    s.end = false;
    return;
  }
  let stack = [i];
  while (stack.length) {
    let j = stack.pop();
    if (s.open.includes(j) || s.flags.includes(j)) continue;
    s.open.push(j);
    if (!countMines(s, j)) stack.push(...around(j, 7, true));
  }
  if (s.open.length === 41) s.end = true;
}
export function slide(f, d, origins) {
  let score = 0,
    field = f.slice();
  for (let i = 0; i < 4; i++) {
    let ids = range(4).map((j) =>
      ["left", "right"].includes(d) ? i * 4 + j : j * 4 + i,
    );
    if (["down", "right"].includes(d)) ids.reverse();
    let a = ids.filter((j) => f[j]);
    for (let j of ids) {
      let source = a.shift(),
        x = f[source] || 0;
      if (x && origins) origins[j] = source;
      if (x && x === f[a[0]]) {
        if (origins) origins[j] = a[0];
        x += f[a.shift()];
        score += x;
      }
      field[j] = x;
    }
  }
  return { field, score };
}
function spawn(f) {
  const i = pick(range(16).filter((i) => !f[i]));
  f[i] = Math.random() < 0.9 ? 2 : 4;
  return i;
}
export function grade(word, w) {
  let left = [...word],
    marks = left.map((c, i) => (c === w[i] ? 2 : 0));
  marks.forEach((v, i) => {
    if (v) left[i] = "";
  });
  return marks.map((v, i) => {
    if (v) return v;
    let j = left.indexOf(w[i]);
    if (j < 0) return 0;
    left[j] = "";
    return 1;
  });
}
function maze() {
  const path = [0],
    stack = [0];
  while (stack.length) {
    let i = stack.at(-1),
      options = around(i, 7).filter(
        (j) => around(j, 7).includes(j + j - i) && !path.includes(j + j - i),
      );
    if (!options.length) {
      stack.pop();
      continue;
    }
    let j = pick(options);
    path.push(j, j + j - i);
    stack.push(j + j - i);
  }
  let free = path.filter((i) => i && i !== 48),
    g = pick(free);
  return {
    path,
    gems: [g, pick(free.filter((i) => i !== g))],
    pos: 0,
    left: 60,
  };
}
export const shops = ["Кофейня", "Пекарня", "Фабрика"];
export const cost = (s, i) => [20, 120, 600][i] * 2 ** s.level[i];
export const income = (s) =>
  s.level.reduce((v, n, i) => v + n * [3, 22, 125][i], 0);
export function settle(s, now = Date.now()) {
  if (s.end !== undefined) return;
  let ticks = Math.floor((now - s.last) / 5000);
  if (ticks > 0) {
    s.cash += Math.min(ticks, 5760) * income(s);
    s.last += ticks * 5000;
  }
  if (s.cash >= 5000) s.end = true;
}
function business(s, a) {
  settle(s);
  if (s.end) return;
  if (a === "work") s.cash += 5 + s.level.reduce((x, y) => x + y, 0);
  if (/^shop[012]$/.test(a)) {
    const i = Number(a[4]),
      price = cost(s, i);
    if (s.cash >= price) {
      s.cash -= price;
      s.level[i]++;
    }
  }
  settle(s);
}
export function start(id) {
  switch (id) {
    case 0:
      return { mines: [], open: [], flags: [], flag: false };
    case 1:
      return { mine: fleet(), enemy: fleet(), shots: [], bot: [] };
    case 2:
      return { body: [76, 75, 74], dir: "right", food: 80 };
    case 3: {
      let field = Array(16).fill(0);
      spawn(field);
      spawn(field);
      return { field, score: 0 };
    }
    case 4:
      return { word: pick(words), guesses: [], draft: "" };
    case 5:
      return maze();
    case 6:
      return freshStory(id);
    case 7:
      return { cash: 20, last: Date.now(), level: [0, 0, 0] };
    case 8:
      return freshStory(id);
  }
}
export const directions = ["up", "down", "right", "left"];
export function move(id, s, a) {
  if (s.end !== undefined) return;
  if (id !== 8 && id !== 6) s.info = "";
  switch (id) {
    case 0:
      if (a === "mode") {
        s.flag = !s.flag;
        break;
      }
      if (/^[mf]\d+$/.test(a) && +a.slice(1) < 49)
        mine(s, +a.slice(1), a[0] === "f" || s.flag);
      break;
    case 1:
      if (/^m\d+$/.test(a) && +a.slice(1) < 36) fire(s, +a.slice(1));
      break;
    case 2: {
      if (directions.includes(a) && next(s.body[0], 12, a) !== s.body[1])
        s.turn = a;
      if (a !== "tick") break;
      s.dir = s.turn || s.dir;
      s.turn = null;
      let j = next(s.body[0], 12, s.dir);
      if (j < 0 || s.body.slice(0, -1).includes(j)) {
        s.end = false;
        break;
      }
      s.body.unshift(j);
      if (j !== s.food) s.body.pop();
      else if (s.body.length === 18) {
        s.end = true;
        s.food = -1;
      } else s.food = pick(range(144).filter((x) => !s.body.includes(x)));
      break;
    }
    case 3: {
      if (!directions.includes(a)) break;
      s.origins = {};
      const { field, score } = slide(s.field, a, s.origins);
      if (String(field) === String(s.field)) {
        s.fresh = -1;
        break;
      }
      s.field = field;
      s.score += score;
      s.fresh = spawn(field);
      if (Math.max(...field) >= 2048) s.end = true;
      else if (
        directions.every((d) => String(slide(field, d).field) === String(field))
      )
        s.end = false;
      break;
    }
    case 4: {
      if (a === "del") s.draft = s.draft.slice(0, -1);
      else if (a === "ok") {
        if (s.draft.length !== 5) {
          s.info = "Нужно пять букв.";
          break;
        }
        if (s.guesses.includes(s.draft)) {
          s.info = "Такой вариант уже был.";
          break;
        }
        s.guesses.push(s.draft);
        if (s.draft === s.word || s.guesses.length === 6)
          s.end = s.draft === s.word;
        s.draft = "";
      } else if (/^[а-яё]$/.test(a) && s.draft.length < 5)
        s.draft += a.replace("ё", "е");
      break;
    }
    case 5: {
      let j = directions.includes(a)
        ? next(s.pos, 7, a)
        : /^m\d+$/.test(a)
          ? Number(a.slice(1))
          : -1;
      if (s.path.includes(j) && around(s.pos, 7).includes(j)) {
        s.trail ??= [];
        if (!s.trail.includes(s.pos)) s.trail.push(s.pos);
        s.pos = j;
        s.left--;
        s.gems = s.gems.filter((x) => x !== j);
        if (j === 48 && !s.gems.length) s.end = true;
        else if (!s.left) s.end = false;
      }
      break;
    }
    case 6:
      advance(id, s, a);
      break;
    case 7:
      business(s, a);
      break;
    case 8:
      advance(id, s, a);
      break;
  }
}
