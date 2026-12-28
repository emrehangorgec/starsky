import { test } from "node:test";
import assert from "node:assert/strict";
import { certificate } from "../certificate.js";

test("says which star it is, since when, and what it is called", () => {
  const one = certificate({ n: 3, name: "mona", date: "2026-12-28T05:43:09Z", repo: "me/it" });
  assert.match(one, /star number 3,/);
  assert.match(one, /the 3rd of 10 in The Rubber Duck,/);
  assert.match(one, /First light: 28 December 2026/);
  assert.match(certificate({ n: 12345, name: "mona", repo: "me/it" }), /somewhere in The Milky Way,/);
});

test("counts like a person", () => {
  const nth = (n) => certificate({ n, name: "x", repo: "r" }).match(/the (\d+\w\w) of/)[1];
  assert.deepEqual([1, 2, 3, 4, 39, 40].map(nth), ["1st", "2nd", "3rd", "4th", "11th", "12th"]);
});

test("a strange name does no harm, a missing date leaves no gap", () => {
  const one = certificate({ n: 1, name: "<b>&", date: "nonsense", repo: "me/it" });
  assert.ok(one.includes("&lt;b&gt;&amp;") && !one.includes("<b>"));
  assert.doesNotMatch(one, /First light|undefined|NaN/);
});
