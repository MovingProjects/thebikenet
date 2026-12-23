import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {test} from "node:test";
import {END, START, mergeBody, parseText, sync} from "./pr-description.mjs";

const event = {pull_request: {number: 7, head: {ref: "lory/task"}}};

function setup(t, text, pullRequest, ok = true) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), "pr-description-"));
  t.after(() => fs.rmSync(root, {recursive: true, force: true}));
  if (text !== undefined) {
    fs.mkdirSync(path.join(root, ".github/pull-requests/lory"), {recursive: true});
    fs.writeFileSync(path.join(root, ".github/pull-requests/lory/task.md"), text);
  }
  const calls = [];
  const request = async (url, options) => {
    calls.push({url, ...options});
    return {ok, status: ok ? 200 : 403, json: async () => pullRequest};
  };
  return {calls, run: () => sync(root, event, {apiUrl: "https://api", repository: "o/r", token: "t", request})};
}

test("the first line is the title and the rest the description", () => {
  assert.deepEqual(parseText("# Title\r\n\r\nText\r\n"), {title: "Title", text: "Text"});
  assert.throws(() => parseText("Text only"), /# Title/);
  assert.throws(() => parseText("# Title\n\n"), /# Title/);
});

test("text written outside the markers is kept", () => {
  assert.equal(mergeBody("New", null), `${START}\nNew\n${END}\n`);
  assert.equal(mergeBody("New", "By hand"), `${START}\nNew\n${END}\n\nBy hand\n`);
  assert.equal(mergeBody("New", `Top\n${START}\nOld\n${END}\nBottom`), `Top\n${START}\nNew\n${END}\nBottom`);
});

test("an empty pull request gets its title and description", async t => {
  const {calls, run} = setup(t, "# Title\n\nText\n", {title: "Lory/task", body: null});
  assert.match(await run(), /^Updated/);
  assert.deepEqual(calls.map(call => call.method), ["GET", "PATCH"]);
  assert.equal(calls[1].url, "https://api/repos/o/r/pulls/7");
  assert.deepEqual(JSON.parse(calls[1].body), {title: "Title", body: `${START}\nText\n${END}\n`});
});

test("nothing is written without a file or when already current", async t => {
  const missing = setup(t, undefined, {});
  assert.match(await missing.run(), /does not exist/);
  assert.equal(missing.calls.length, 0);
  const current = setup(t, "# Title\n\nText\n", {title: "Title", body: `${START}\r\nText\r\n${END}`});
  assert.match(await current.run(), /already current/);
  assert.equal(current.calls.length, 1);
});

test("a refusal from GitHub fails the run", async t => {
  await assert.rejects(setup(t, "# Title\n\nText\n", {}, false).run(), /403/);
});
