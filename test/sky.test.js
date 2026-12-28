import { test } from "node:test";
import assert from "node:assert/strict";
import constellations from "../constellations.js";
import { HEIGHT, WIDTH, current, draw, star } from "../sky.js";

const total = constellations.reduce((sum, figure) => sum + figure.points.length, 0);
const dots = (svg) => (svg.match(/<circle [^>]*r="[\d.]+" fill="#[0-9a-f]{6}"\/><\/g>/g) ?? []).length + (svg.match(/h0/g) ?? []).length;

test("there are exactly as many stars in the sky as on the repository", () => {
  for (const count of [0, 1, 10, 11, total - 1, total, total + 1, 1000, 5000]) assert.equal(dots(draw(count)), count, `${count}`);
});

test("a star never moves when others arrive", () => {
  const paths = (svg) => new Set(svg.match(/M[\d.-]+ [\d.-]+h0/g));
  const [few, many] = [paths(draw(400)), paths(draw(900))];
  for (const one of few) assert.ok(many.has(one));
});

test("constellations are well formed and their stars stay in the sky", () => {
  for (const { name, points, lines } of constellations) {
    assert.ok(name && points.length > 2);
    for (const line of lines) for (const end of line) assert.ok(points[end], `${name}: no point ${end}`);
  }
  for (let n = 1; n <= total; n++) {
    const { x, y } = star(n);
    assert.ok(x > 10 && x < WIDTH - 10 && y > 10 && y < 560, `star ${n} at ${x}, ${y}`);
  }
  assert.ok(HEIGHT > 560);
});

test("nobody's star is outside of the picture or behind the hills", () => {
  for (let n = total + 1; n <= 40_000; n++) {
    const { x, y } = star(n);
    assert.ok(x >= 8 && x <= WIDTH - 8 && y >= 8 && y <= 580, `star ${n} at ${x}, ${y}`);
  }
});

test("shows which place is next until every constellation is complete", () => {
  assert.deepEqual(current(0), { index: 0, name: "The Rubber Duck", lit: 0, total: 10, first: 0 });
  assert.equal(current(10).name, "The Semicolon");
  assert.equal(current(total), null);
  assert.match(draw(total - 1), /you\?/);
  assert.doesNotMatch(draw(total), /you\?/);
});

test("odd input does no harm", () => {
  for (const count of [-3, NaN, undefined, "x"]) assert.equal(dots(draw(count)), 0);
  assert.match(draw("12"), /12 stars/);
  assert.match(draw(1), />1 star</);
  const svg = draw(5, { names: { 2: "<script>", 9: "nobody", 0: "zero" }, title: 'a"b' });
  assert.ok(svg.includes("&lt;script&gt;") && !svg.includes("<script>") && !svg.includes("nobody") && !svg.includes("zero"));
});

test("points at one star, and only the newest names crowd the Milky Way", () => {
  assert.match(draw(3000, { mark: 1234 }), />#1,234</);
  assert.doesNotMatch(draw(7, { mark: 2 }), /you\?/);
  for (const mark of [0, 3001, NaN]) assert.equal(draw(3000, { mark }), draw(3000));
  const names = Object.fromEntries(Array.from({ length: 3000 }, (_, i) => [i + 1, `n${i + 1}x`]));
  const shown = draw(3000, { names }).match(/>n\d+x</g);
  assert.equal(shown.length, total + 60);
  assert.ok(shown.includes(">n1x<") && shown.includes(">n3000x<") && !shown.includes(`>n${total + 1}x<`));
});

test("whoever leaves becomes a shooting star, and the picture says so", () => {
  const falling = (svg) => (svg.match(/class="leave"/g) ?? []).length;
  assert.equal(falling(draw(5)), 0);
  assert.equal(falling(draw(5, { lost: 1 })), 1);
  assert.equal(falling(draw(5, { lost: 300 })), 5);
  assert.match(draw(5, { lost: 1 }), />The Rubber Duck: 5 of 10. A star fell. Make a wish.</);
  assert.match(draw(0, { lost: 2 }), />The sky is dark. Be the first star. 2 stars fell. Make a wish.</);
  assert.match(draw(0), />The sky is dark. Be the first star.</);
  assert.equal(dots(draw(5, { lost: 1 })), 5);
  assert.doesNotMatch(draw(5, { lost: 1 }), /class="fall"/);
});

test("names stand beside their constellation and inside of the picture", () => {
  const long = "a-user-name-of-thirty-nine-characters-x";
  for (let n = 1; n <= 3000; n++) {
    const [, left, x] = draw(3000, { names: { [n]: long } }).match(/<g class="tags"><text( class="left")? x="([\d.]+)"/);
    if (left) assert.ok(x - long.length * 7 > 0, `star ${n}`);
    else assert.ok(Number(x) + long.length * 7 < WIDTH, `star ${n}`);
    if (n === 200) n = 2950; // the middle is more of the same
  }
  assert.match(draw(1, { names: { 1: "first" } }), /class="left"[^>]*>first</);
  assert.match(draw(6, { names: { 6: "tail" } }), /<text x="[\d.]+" y="[\d.]+">tail</);
});

test("a very popular repository still gets a small file", () => {
  assert.ok(draw(400_000).length < 400_000);
});
