// Copies .github/pull-requests/<branch>.md into the pull request, keeping any text written outside the markers.
import fs from "node:fs";
import path from "node:path";
import {fileURLToPath} from "node:url";

export const START = "<!-- PR_SUMMARY_START -->";
export const END = "<!-- PR_SUMMARY_END -->";
const lf = text => String(text ?? "").replace(/\r\n/g, "\n");

export function parseText(text) {
  const [, title, body] = lf(text).match(/^\s*# (.+)\n([\s\S]*)$/) ?? [];
  if (!title?.trim() || !body.trim()) throw Error("The file needs a '# Title' line followed by the description");
  return {title: title.trim(), text: body.trim()};
}

export function mergeBody(text, current) {
  const block = `${START}\n${text}\n${END}`;
  const body = lf(current), start = body.indexOf(START), end = body.indexOf(END);
  if (start >= 0 && end > start) return body.slice(0, start) + block + body.slice(end + END.length);
  return body.trim() ? `${block}\n\n${body.trim()}\n` : `${block}\n`;
}

export async function sync(root, event, {apiUrl, repository, token, request = fetch}) {
  const {number, head} = event.pull_request;
  const file = `.github/pull-requests/${head.ref}.md`;
  if (!fs.existsSync(path.join(root, file))) return `${file} does not exist; the pull request stays as it is`;
  const call = async (method, payload) => {
    const response = await request(`${apiUrl}/repos/${repository}/pulls/${number}`, {
      method,
      body: payload && JSON.stringify(payload),
      headers: {accept: "application/vnd.github+json", authorization: `Bearer ${token}`, "user-agent": "pr-description-sync"},
    });
    if (!response.ok) throw Error(`GitHub answered ${response.status} to ${method}`);
    return response.json();
  };
  const {title, text} = parseText(fs.readFileSync(path.join(root, file), "utf8"));
  const current = await call("GET");
  const body = mergeBody(text, current.body);
  if (current.title === title && lf(current.body).trim() === body.trim()) return "The pull request is already current";
  await call("PATCH", {title, body});
  return `Updated the title and description from ${file}`;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const {GITHUB_EVENT_PATH, GITHUB_API_URL, GITHUB_REPOSITORY, GITHUB_TOKEN} = process.env;
  const event = JSON.parse(fs.readFileSync(GITHUB_EVENT_PATH, "utf8"));
  sync(process.cwd(), event, {apiUrl: GITHUB_API_URL, repository: GITHUB_REPOSITORY, token: GITHUB_TOKEN})
    .then(message => console.log(message), error => {console.error(error.message); process.exitCode = 1;});
}
