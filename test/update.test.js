import { test } from "node:test";
import assert from "node:assert/strict";
import { createServer } from "node:http";
import { closest, find, github, run } from "../update.js";

/** A pretend GitHub with one repository. It is gone when the test ends, whichever way that is. */
async function pretend(t, state) {
  state.files ??= null; state.comments = []; state.closed = []; state.writes = 0; state.trees = {};
  const server = createServer(async (request, response) => {
    let body = ""; for await (const part of request) body += part;
    const { pathname, searchParams } = new URL(request.url, "http://x");
    const path = pathname.replace("/repos/me/it", "");
    const send = (code, value) => { response.writeHead(code); response.end(typeof value === "string" ? value : JSON.stringify(value)); };
    assert.equal(request.headers.authorization, "Bearer secret");
    const data = body && JSON.parse(body);
    let match;
    if (path === "") return send(200, { stargazers_count: state.count ?? state.people.length });
    if ((match = path.match(/^\/contents\/(.+)/))) return state.files?.[match[1]] ? send(200, state.files[match[1]]) : send(404, {});
    if (path === "/stargazers") { const page = Number(searchParams.get("page")); return send(200, state.people.slice(page * 100 - 100, page * 100).map((login) => request.headers.accept.includes("star+json") ? { starred_at: "2026-12-28T05:43:09Z", user: { login } } : { login })); }
    if (path === "/issues") return send(200, (state.issues ?? []).filter((i) => !state.closed.includes(i.number)).sort((a, b) => b.number - a.number)); // newest first
    if ((match = path.match(/^\/issues\/(\d+)\/comments/))) { state.comments.push([Number(match[1]), data.body]); return send(201, {}); }
    if ((match = path.match(/^\/issues\/(\d+)$/))) { state.closed.push(Number(match[1])); return send(200, {}); }
    if (path === "/git/trees") {
      assert.equal(data.base_tree, state.files ? "old tree" : undefined);
      state.next = { ...state.files };
      for (const file of data.tree) {
        if (file.sha === null) { assert.ok(state.next[file.path], `deletes ${file.path}, which is not there`); delete state.next[file.path]; }
        else { assert.equal(typeof file.content, "string"); state.next[file.path] = file.content; }
      }
      return send(201, { sha: "t" });
    }
    if (path === "/git/commits/old") return send(200, { tree: { sha: "old tree" } });
    if (path === "/git/commits") { assert.deepEqual(data.parents, []); state.message = data.message; return send(201, { sha: "c" }); }
    if (path === "/git/ref/heads/starsky") return state.files ? send(200, { object: { sha: "old" } }) : send(404, {});
    if (path === "/git/refs" || path === "/git/refs/heads/starsky") { assert.equal(request.method, state.files ? "PATCH" : "POST"); state.files = state.next; state.writes++; return send(200, {}); }
    send(500, "unexpected " + path);
  });
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  t.after(() => { server.closeAllConnections(); server.close(); });
  const api = github("secret", "me/it", fetch, `http://127.0.0.1:${server.address().port}`);
  return { go: (event) => run({ api, branch: "starsky", event, title: "me/it" }) };
}

const people = (n) => Array.from({ length: n }, (_, i) => `person${i + 1}`);
const issue = (number, login, title) => ({ number, title, user: { login } });

test("the first run makes the branch, the same sky is not written twice, a new star is", async (t) => {
  const state = { people: [] };
  const it = await pretend(t, state);
  assert.deepEqual(await it.go(), { count: 0, changed: true, replies: 0 });
  assert.match(state.files["sky.svg"], /0 stars/);
  assert.equal((await it.go()).changed, false);
  state.people = people(1);
  assert.equal((await it.go()).changed, true);
  assert.equal(state.message, "1 star");
  assert.equal(state.writes, 2);
});

test("a new star counts even when GitHub's number is a moment old", async (t) => {
  const it = await pretend(t, { people: people(4) });
  assert.equal((await it.go({ action: "started", repository: { stargazers_count: 5 } })).count, 5);
  assert.equal((await it.go({ action: "opened", repository: { stargazers_count: 9 } })).count, 4);
});

test("only people who ask get a name, and nobody else's is written down", async (t) => {
  const state = { people: people(230), issues: [issue(1, "person150", "Name my star"), issue(2, "stranger", " name my star "), issue(3, "person9", "It is broken"), { ...issue(4, "person8", "Name my star"), pull_request: {} }] };
  const it = await pretend(t, state);
  await it.go();
  assert.deepEqual(JSON.parse(state.files["names.json"]), { 150: "person150" });
  assert.deepEqual(state.closed, [1, 2]);
  assert.match(state.comments[0][1], /Star #150 is now called \*\*person150\*\*/);
  assert.match(state.comments[0][1], /\?repo=me\/it&star=150\)/);
  assert.match(state.comments[1][1], /Star this repository first/);
  assert.match(state.comments[0][1], /raw\.githubusercontent\.com\/me\/it\/starsky\/certificates\/150-person150\.svg/);
  assert.match(state.files["certificates/150-person150.svg"], /star number 150,/);
  assert.match(state.files["certificates/150-person150.svg"], /First light: 28 December 2026/);
  assert.equal(Object.keys(state.files).length, 4);
  const everything = Object.values(state.files).join("");
  assert.deepEqual([...new Set(everything.match(/person\d+/g))], ["person150"]);

  state.issues.push(issue(5, "person150", "Name my star"), issue(6, "person150", "Forget my star"));
  await it.go();
  assert.match(state.comments[2][1], /Star #150 is called \*\*person150\*\*/);
  assert.deepEqual(Object.keys(state.files), ["sky.svg", "names.json", "count.json"]);
  assert.deepEqual(JSON.parse(state.files["names.json"]), {});
  assert.doesNotMatch(state.files["sky.svg"], /person/);
});

test("many requests at once are answered in turns, the oldest first", async (t) => {
  const state = { people: people(60) };
  state.issues = people(60).map((login, i) => issue(60 - i, `person${60 - i}`, "Name my star"));
  const it = await pretend(t, state);
  assert.equal((await it.go()).replies, 25);
  assert.deepEqual(state.closed.slice(0, 2), [1, 2]);
  await it.go();
  assert.equal((await it.go()).replies, 10);
  assert.equal(Object.keys(JSON.parse(state.files["names.json"])).length, 60);
});

test("looks for a star among the newest first and reads no page twice", async () => {
  const read = [];
  const api = async (_, path) => { const page = Number(path.match(/&page=(\d+)/)[1]); read.push(page); return people(1000).slice(page * 100 - 100, page * 100).map((login) => ({ starred_at: "then", user: { login } })); };
  const pages = new Map();
  assert.deepEqual(await find(api, "person1000", 1000, pages), { n: 1000, date: "then" });
  assert.deepEqual(read, [10]);
  assert.deepEqual(await find(api, "person850", 1000, pages), { n: 850, date: "then" });
  assert.deepEqual(read, [10, 9]);
  assert.equal(await find(api, "nobody", 1000, pages), null);
  assert.equal(read.length, 10);
});

test("a star that leaves falls until the next one arrives, and takes its name along", async (t) => {
  const state = { people: people(12), issues: [issue(1, "person3", "Name my star"), issue(2, "person12", "Name my star"), issue(3, "person5", "Name my star")] };
  const it = await pretend(t, state);
  await it.go();
  assert.doesNotMatch(state.files["sky.svg"], /Make a wish/);
  state.people = state.people.filter((login) => login !== "person3");
  await it.go();
  assert.match(state.files["sky.svg"], /A star fell. Make a wish/);
  assert.deepEqual(JSON.parse(state.files["names.json"]), { 5: "person5", 11: "person12" });
  assert.deepEqual(Object.keys(state.files).filter((file) => file.startsWith("certificates/")).sort(), ["certificates/12-person12.svg", "certificates/5-person5.svg"]);
  assert.equal((await it.go()).changed, false);
  assert.match(state.files["sky.svg"], /A star fell/);
  state.people.push("person99");
  await it.go();
  assert.doesNotMatch(state.files["sky.svg"], /Make a wish/);
  assert.deepEqual(JSON.parse(state.files["count.json"]), { count: 12, lost: 0 });
});

test("a taken star gives way to its closest neighbor", () => {
  assert.equal(closest(3, 5, {}), 3);
  assert.equal(closest(3, 5, { 3: "a" }), 2);
  assert.equal(closest(3, 5, { 3: "a", 2: "b" }), 4);
  assert.equal(closest(9, 5, {}), 5);
  assert.equal(closest(1, 1, { 1: "a" }), null);
});

test("a refusal from GitHub ends the run instead of drawing a wrong sky", async () => {
  const api = github("secret", "me/it", async () => new Response("no", { status: 403 }));
  await assert.rejects(run({ api, branch: "starsky" }), /GitHub answered 403/);
});
