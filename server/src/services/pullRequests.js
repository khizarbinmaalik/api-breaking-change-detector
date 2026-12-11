import { normalizeSpec } from './specNormalizer.js';
import { diffEndpoints } from './specDiff.js';
import { classifyChanges, summarize } from './classifier.js';

const MAX_SPEC_CHARS = 2_000_000; // refuse absurdly large files instead of parsing them

// Returns the file's text at a commit, or null if the file does not exist there
async function getSpecText(octokit, owner, name, path, ref) {
  try {
    const { data } = await octokit.rest.repos.getContent({
      owner,
      repo: name,
      path,
      ref,
      mediaType: { format: 'raw' },
    });
    return typeof data === 'string' ? data : Buffer.from(data).toString('utf8');
  } catch (err) {
    if (err.status === 404) return null;
    throw err;
  }
}

// Parses a spec, returning { endpoints } or { error } (never throws for a bad spec)
function tryNormalize(raw) {
  if (raw.length > MAX_SPEC_CHARS) return { error: 'The spec file is too large to analyze' };
  try {
    return { endpoints: normalizeSpec(raw) };
  } catch (err) {
    if (err.status === 422) return { error: err.message };
    throw err;
  }
}

// repo: our saved Repository. pr: the pull_request object from GitHub's webhook payload.
export async function comparePullRequest(octokit, repo, pr) {
  const headRepo = pr.head.repo;
  if (!headRepo) return null; // the fork this PR came from was deleted
  const isFork = headRepo.id !== repo.githubRepoId;

  // The "before" lives in our repo; the "after" lives in the PR's repo (which may be a fork)
  const [baseRaw, headRaw] = await Promise.all([
    getSpecText(octokit, repo.owner, repo.name, repo.specFilePath, pr.base.sha),
    getSpecText(octokit, headRepo.owner.login, headRepo.name, repo.specFilePath, pr.head.sha),
  ]);

  if (baseRaw === null && headRaw === null) return null; // no spec anywhere: not our business
  if (isFork && headRaw === null) return null; // cannot tell "deleted" from "cannot read this fork"

  const base = baseRaw === null ? { endpoints: [] } : tryNormalize(baseRaw);
  if (base.error) return null; // nothing reliable to compare against
  const head = headRaw === null ? { endpoints: [] } : tryNormalize(headRaw);
  if (head.error) return { headError: head.error };

  const changes = classifyChanges(diffEndpoints(base.endpoints, head.endpoints));
  return {
    changes,
    summary: summarize(changes),
    baseSha: pr.base.sha,
    headSha: pr.head.sha,
    isFork,
    specAdded: baseRaw === null, // the PR creates the spec file
    specRemoved: headRaw === null, // the PR deletes the spec file
  };
}
