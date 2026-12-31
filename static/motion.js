// Animate changes only. A reduced motion preference also disables Web Animations.
export const lowMotion = () =>
  document.body.classList.contains("quiet") ||
  matchMedia("(prefers-reduced-motion: reduce)").matches;
let observer;
export function watchHero() {
  observer?.disconnect();
  const hero = document.querySelector(".hero");
  if (!hero || !window.IntersectionObserver) return;
  observer ??= new IntersectionObserver((entries) => {
    for (const e of entries)
      e.target.classList.toggle("away", !e.isIntersecting);
  });
  observer.observe(hero);
}
const ease = "cubic-bezier(.16,.76,.22,1)";
const pop = [
  { transform: "scale(.72)", opacity: 0.2 },
  { transform: "scale(1.09)", opacity: 1, offset: 0.64 },
  { transform: "none" },
];
function fly(el, from, to, n, duration) {
  if (!el || from === undefined || from === to) return;
  const x = (from % n) - (to % n),
    y = Math.floor(from / n) - Math.floor(to / n);
  el.animate(
    [
      { transform: "translate(" + x * 100 + "%," + y * 100 + "%)" },
      { transform: "none" },
    ],
    { duration, easing: n === 12 ? "linear" : ease },
  );
}
export function animateStep(id, last, s, a) {
  const sel = (q) => document.querySelector(q),
    all = (q) => document.querySelectorAll(q);
  const pulse = (el) => el?.animate(pop, { duration: 220, easing: ease });
  switch (id) {
    case 0: {
      const cells = all(".mines button");
      if (a[0] === "f" || s.flag) pulse(cells[+a.slice(1)]);
      const from = +a.slice(1);
      for (const i of s.open)
        if (!last.open.includes(i))
          cells[i].animate(
            [
              { transform: "scale(.83)", backgroundColor: "#696452" },
              { transform: "none" },
            ],
            {
              duration: 260,
              easing: ease,
              delay:
                Math.hypot(
                  (i % 7) - (from % 7),
                  Math.floor(i / 7) - Math.floor(from / 7),
                ) * 27,
              fill: "backwards",
            },
          );
      if (s.hit != null)
        all(".exploded").forEach((el, i) =>
          el.animate(pop, { delay: i * 38, duration: 270, fill: "backwards" }),
        );
      break;
    }
    case 1: {
      const tiles = all(".sea>*");
      for (const cell of [
        ...s.shots.slice(last.shots.length),
        ...s.bot.slice(last.bot.length).map((x) => x + 36),
      ]) {
        const t = tiles[cell];
        t.animate(
          [
            { transform: "scale(.9)", boxShadow: "0 0 0 2px #ffc482" },
            { transform: "scale(1.04)", boxShadow: "0 0 0 16px transparent" },
            { transform: "none" },
          ],
          { duration: 460, easing: ease },
        );
        pulse(t.firstElementChild);
      }
      break;
    }
    case 2: {
      const tiles = all(".snake span");
      s.body.forEach((v, i) => fly(tiles[v], last.body[i], v, 12, 298));
      break;
    }
    case 3:
      if (s.fresh >= 0) pulse(all(".tiles span")[s.fresh]);
      break;
    case 4: {
      const cells = all(".letter");
      if (s.guesses.length > last.guesses.length)
        for (let i = 0; i < 5; i++)
          cells[last.guesses.length * 5 + i].animate(
            [
              { transform: "rotateX(0deg)", backgroundColor: "#232835" },
              { transform: "rotateX(-88deg)", offset: 0.42 },
              { transform: "rotateX(0deg)" },
            ],
            { duration: 330, delay: i * 70, fill: "backwards" },
          );
      else if (s.info)
        sel(".words").animate(
          [0, 5, -4, 4, -3, 0].map((x) => ({
            transform: "translateX(" + x + "px)",
          })),
          { duration: 240 },
        );
      else if (s.draft.length > last.draft.length)
        pulse(cells[s.guesses.length * 5 + s.draft.length - 1]);
      break;
    }
    case 5:
      fly(sel(".here"), last.pos, s.pos, 7, 160);
      if (s.gems.length < last.gems.length) pulse(sel(".metrics span"));
      break;
    case 6:
    case 8: {
      if (last.monster && s.monster) {
        const frame = sel(".sceneFrame");
        if (a !== "heal") {
          frame.animate(
            [0, -3, 4, -2, 0].map((x) => ({
              transform: "translateX(" + x + "px)",
            })),
            { duration: 245 },
          );
          const flash = document.createElement("i");
          flash.className = "strike " + a;
          frame.append(flash);
          setTimeout(() => flash.remove(), 480);
        }
        pulse(sel(".report"));
      } else {
        sel(".plot").animate(
          [
            { transform: "translateY(9px)", opacity: 0.25 },
            { transform: "none", opacity: 1 },
          ],
          { duration: 350, easing: ease },
        );
      }
      break;
    }
    case 7: {
      if (s.cash !== last.cash) pulse(sel(".metrics span b"));
      if (a === "work") {
        const el = document.createElement("b");
        el.className = "profit";
        el.textContent = "+" + (s.cash - last.cash);
        sel(".story").append(el);
        setTimeout(() => el.remove(), 660);
      }
      break;
    }
  }
}
