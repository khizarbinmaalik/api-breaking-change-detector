import { comparePullRequest } from "./pullRequests.js";
import { generateChangelog, templateChangelog } from "./changelog.js";

const MARKER_PREFIX = "<!-- api-guard sha=";
const marker = (sha) => `${MARKER_PREFIX}${sha} -->`;
const MAX_TABLE_ROWS = 100;
const MAX_BODY_CHARS = 60000; // GitHub's limit for a comment is about 65,000 characters

// Text that came from a spec file must not be able to add links, images, HTML or @mentions
const neutralize = (v) =>
  String(v ?? "")
    .replace(/[\r\n]+/g, " ")
    .replace(/[`<>[\]]/g, "")
    .replace(/\|/g, "\\|")
    .replace(/@/g, "@\u200b")
    .slice(0, 200);

const cleanChanges = (changes) =>
  changes.map((c) => ({
    ...c,
    endpoint: neutralize(c.endpoint),
    location: neutralize(String(c.location ?? "").replace(/>/g, "›")),
    reason: neutralize(c.reason),
  }));

// Our own earlier comment on this pull request, if there is one
async function findOwnComment(octokit, repo, number) {
  const { data: me } = await octokit.rest.users.getAuthenticated();
  const comments = await octokit.paginate(octokit.rest.issues.listComments, {
    owner: repo.owner,
    repo: repo.name,
    issue_number: number,
    per_page: 100,
  });
  return (
    comments.find(
      (c) => c.user?.login === me.login && c.body?.includes(MARKER_PREFIX),
    ) || null
  );
}

const footer = (sha) =>
  `_Checked commit \`${sha.slice(0, 7)}\`. This comment updates itself when the pull request changes._`;

function noChangesBody(sha) {
  return `${marker(sha)}\n✅ **API Guard: this pull request makes no API changes.**\n\n${footer(sha)}`;
}

function brokenSpecBody(sha, error) {
  const safeError = String(error ?? "")
    .replace(/[`<]/g, "")
    .slice(0, 1000);
  return `${marker(sha)}\n❌ **API Guard could not read the OpenAPI spec in this pull request.**\n\n\`\`\`text\n${safeError}\n\`\`\`\n\n${footer(sha)}`;
}

function changesBody(sha, result, text) {
  const n = result.summary.breaking;
  const status =
    n > 0
      ? `⚠️ **API Guard found ${n} breaking change${n === 1 ? "" : "s"} in this pull request**`
      : "✅ **API Guard found no breaking changes in this pull request**";

  const notes = [];
  if (result.specAdded) notes.push("This pull request adds the spec file.");
  if (result.specRemoved)
    notes.push("This pull request deletes the spec file.");

  const shown = result.changes.slice(0, MAX_TABLE_ROWS);
  const rows = shown.map(
    (c) =>
      `| ${c.severity} | \`${c.endpoint}\` | ${c.location} | ${c.reason} |`,
  );
  const more =
    result.changes.length > shown.length
      ? `\n\n_...and ${result.changes.length - shown.length} more changes._`
      : "";

  return [
    marker(sha),
    status,
    ...notes,
    text,
    `<details>\n<summary>All ${result.changes.length} changes</summary>\n\n| Severity | Endpoint | Where | What changed |\n| --- | --- | --- | --- |\n${rows.join("\n")}${more}\n\n</details>`,
    footer(sha),
  ].join("\n\n");
}

// pr: the pull_request object from GitHub's webhook payload
// Returns { action: 'created' | 'updated' | 'unchanged' | 'skipped', reason? }
export async function reportOnPullRequest(octokit, repo, pr) {
  const sha = pr.head.sha;

  const existing = await findOwnComment(octokit, repo, pr.number);
  if (existing?.body.includes(marker(sha))) return { action: "unchanged" }; // already reported on this commit

  const result = await comparePullRequest(octokit, repo, pr);
  if (result === null)
    return { action: "skipped", reason: "nothing to report" };

  let body;
  if (result.headError) {
    body = brokenSpecBody(sha, result.headError);
  } else if (result.changes.length === 0) {
    if (!existing) return { action: "skipped", reason: "no API changes" }; // stay silent
    body = noChangesBody(sha); // replace the old warning
  } else {
    const changes = cleanChanges(result.changes);
    const diffData = {
      changes,
      summary: result.summary,
      fromCommitSha: result.baseSha,
      toCommitSha: result.headSha,
    };
    // On a fork the author controls the spec, so use the fixed template instead of AI-written text
    const text = result.isFork
      ? templateChangelog(diffData)
      : (await generateChangelog(diffData)).text;
    body = changesBody(sha, { ...result, changes }, text);
  }
  body = body.slice(0, MAX_BODY_CHARS);

  if (existing) {
    await octokit.rest.issues.updateComment({
      owner: repo.owner,
      repo: repo.name,
      comment_id: existing.id,
      body,
    });
    return { action: "updated" };
  }
  await octokit.rest.issues.createComment({
    owner: repo.owner,
    repo: repo.name,
    issue_number: pr.number,
    body,
  });
  return { action: "created" };
}
