// Runs inside GitHub Actions: counts the stars, names the ones whose owners asked for it,
// draws the sky and puts it on a branch of its own. Uses only GitHub's API.
import { readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { certificate } from "./certificate.js";
import { draw, star } from "./sky.js";

const FILES = { sky: "sky.svg", names: "names.json", count: "count.json" };
const PAGE = "https://emrehangorgec.github.io/starsky/";
// GitHub allows a workflow a thousand requests an hour, and some for writing a minute.
const REPLIES = 25;
const PAUSE = 25_000;

export function github(token, repo, fetch = globalThis.fetch, base = "https://api.github.com") {
  return async (method, path, body, accept = "application/vnd.github+json") => {
    const answer = await fetch(`${base}/repos/${repo}${path}`, {
      method,
      headers: { accept, authorization: `Bearer ${token}`, "user-agent": "starsky", "x-github-api-version": "2022-11-28" },
      body: body && JSON.stringify(body),
    });
    if (answer.status === 404 && method === "GET") return null;
    if (!answer.ok) throw new Error(`${method} ${path || "/"}: GitHub answered ${answer.status}`);
    const text = await answer.text();
    return accept.includes("raw") ? text : text ? JSON.parse(text) : null;
  };
}

/**
 * Which star belongs to `login`, counted from 1, and since when. Null if there is none. Begins with the newest,
 * because that is where somebody is who has just come. `pages` keeps what was already read.
 */
export async function find(api, login, count, pages = new Map()) {
  // GitHub does not hand out more than 400 pages.
  for (let page = Math.min(400, Math.ceil(count / 100)); page >= 1; page--) {
    if (!pages.has(page)) pages.set(page, (await api("GET", `/stargazers?per_page=100&page=${page}`, null, "application/vnd.github.star+json")) ?? []);
    const at = pages.get(page).findIndex((one) => one?.user?.login === login);
    if (at >= 0) return { n: (page - 1) * 100 + at + 1, date: pages.get(page)[at].starred_at };
  }
  return null;
}

/** After somebody left: names of people who are gone go too, the others keep a star. */
async function tidy(api, count, names, papers) {
  // Beyond that, it would take too many of the requests an hour.
  if (!Object.keys(names).length || count > 5000) return;
  const here = new Set();
  for (let page = 1; page <= Math.ceil(count / 100); page++) {
    for (const person of (await api("GET", `/stargazers?per_page=100&page=${page}`)) ?? []) here.add(person?.login);
  }
  for (const [n, login] of Object.entries(names)) {
    if (here.has(login) && n <= count) continue;
    delete names[n];
    if (!here.has(login)) papers[paper(n, login)] = null;
    const free = here.has(login) && closest(count, count, names);
    if (free) names[free] = login;
  }
}

/** The star itself, or the closest one that has no name yet. */
export function closest(wanted, count, names) {
  wanted = Math.min(Math.max(wanted, 1), count);
  for (let away = 0; away < count; away++) {
    for (const n of [wanted - away, wanted + away]) if (n >= 1 && n <= count && !names[n]) return n;
  }
  return null;
}

const inWords = (count) => (count === 1 ? "1 star" : `${count} stars`);

const NAME = /^\s*name my star\s*$/i;
const FORGET = /^\s*forget my star\s*$/i;

const paper = (n, login) => `certificates/${n}-${login.toLowerCase().replace(/[^a-z0-9_-]/g, "")}.svg`;

/**
 * Answers an issue with one of the two titles above. Returns what to say. `papers` collects the
 * certificates to write, or null for the ones to throw away.
 */
async function answer(api, issue, { count, names, title, branch, pages, papers }) {
  const login = issue.user?.login;
  const mine = Object.keys(names).find((n) => names[n] === login);
  if (FORGET.test(issue.title)) {
    if (mine) {
      delete names[mine];
      papers[paper(mine, login)] = null;
    }
    return "Done. Your star is still up there, but it no longer has your name, and the certificate is gone.";
  }
  const found = await find(api, login, count, pages);
  const n = Number(mine) || (found && closest(found.n, count, names));
  if (!n) return "I cannot find your star yet. Star this repository first, then open this issue again.";
  names[n] = login;
  const file = paper(n, login);
  papers[file] = certificate({ n, name: login, date: found?.date, repo: title });
  return `Star #${n} is ${mine ? "" : "now "}called **${login}**. Here is your certificate:

[![Certificate for star #${n}](https://raw.githubusercontent.com/${title}/${branch}/${file})](${PAGE}?repo=${title}&star=${n})

It is part of ${star(n).name}. [See it in the sky](${PAGE}?repo=${title}&star=${n}). The picture in the README follows within a few minutes.

Changed your mind? Open an issue called \`Forget my star\`.`;
}

export async function run({ api, branch, event, title }) {
  const seen = event?.action === "started" ? event.repository?.stargazers_count : 0;
  const { stargazers_count } = await api("GET", "");
  // Right after a new star, the answer can be a moment old.
  const count = Math.max(stargazers_count, seen ?? 0);

  const read = (file) => api("GET", `/contents/${file}?ref=${encodeURIComponent(branch)}`, null, "application/vnd.github.raw+json");
  const [before, saved, counted] = [await read(FILES.sky), await read(FILES.names), await read(FILES.count)];
  const names = saved ? JSON.parse(saved) : {};
  // Stars that left are remembered until the next one arrives.
  const papers = {};
  const last = counted ? JSON.parse(counted) : { count, lost: 0 };
  const lost = count < last.count ? last.count - count : count > last.count ? 0 : last.lost;
  if (count < last.count) await tidy(api, count, names, papers);

  const replies = [];
  const open = (await api("GET", "/issues?state=open&per_page=100")) ?? [];
  const asked = open.filter((issue) => !issue.pull_request && (NAME.test(issue.title) || FORGET.test(issue.title)));
  const pages = new Map();
  for (const issue of asked.reverse().slice(0, REPLIES)) {
    replies.push([issue.number, await answer(api, issue, { count, names, title, branch, pages, papers })]);
  }

  const files = {
    [FILES.sky]: draw(count, { names, title, lost }),
    [FILES.names]: JSON.stringify(names, null, 1) + "\n",
    [FILES.count]: JSON.stringify({ count, lost }) + "\n",
  };
  const changed = files[FILES.sky] !== before || files[FILES.names] !== saved || files[FILES.count] !== counted || Object.keys(papers).length > 0;
  if (changed) {
    const head = await api("GET", `/git/ref/heads/${branch}`);
    const base = head && (await api("GET", `/git/commits/${head.object.sha}`)).tree.sha;
    const tree = Object.entries({ ...files, ...papers }).map(([path, content]) => ({ path, mode: "100644", type: "blob", content }));
    for (const file of tree.filter((one) => one.content === null)) {
      // GitHub refuses to delete what is not there.
      if (await read(file.path)) Object.assign(file, { sha: null, content: undefined });
      else tree.splice(tree.indexOf(file), 1);
    }
    const { sha } = await api("POST", "/git/trees", { tree, ...(base && { base_tree: base }) });
    // One commit without a history, so that the repository does not grow with every star.
    const commit = await api("POST", "/git/commits", { message: inWords(count), tree: sha, parents: [] });
    if (head) await api("PATCH", `/git/refs/heads/${branch}`, { sha: commit.sha, force: true });
    else await api("POST", "/git/refs", { ref: `refs/heads/${branch}`, sha: commit.sha });
  }
  // Said only after the sky has really changed.
  for (const [number, body] of replies) {
    await api("POST", `/issues/${number}/comments`, { body });
    await api("PATCH", `/issues/${number}`, { state: "closed" });
  }
  return { count, changed, replies: replies.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { GITHUB_REPOSITORY: repo, GITHUB_EVENT_PATH: file, STARSKY_TOKEN: token, STARSKY_BRANCH: branch = "starsky" } = process.env;
  const event = file ? JSON.parse(readFileSync(file, "utf8")) : null;
  const result = await run({ api: github(token, repo), branch, event, title: repo });
  console.log(`${inWords(result.count)}, ${result.changed ? "new sky" : "nothing new"}, ${result.replies} issues answered`);
  // Stars that arrive meanwhile are drawn together by the next run.
  if (result.changed) await new Promise((done) => setTimeout(done, PAUSE));
}
