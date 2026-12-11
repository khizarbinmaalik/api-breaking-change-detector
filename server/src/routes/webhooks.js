import { Router } from "express";
import crypto from "crypto";
import Repository from "../models/Repository.js";
import { decrypt } from "../utils/crypto.js";
import { createSnapshot } from "../services/snapshots.js";
import { getOctokitForUser } from "../services/github.js";
import { reportOnPullRequest } from "../services/prComment.js";

const router = Router();

function isValidSignature(secret, rawBody, signatureHeader) {
  if (!signatureHeader || !rawBody) return false;
  const expected = "sha256=" + crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader);
  // timingSafeEqual throws if the lengths differ, so check first
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function specFileChanged(payload, specFilePath) {
  const commits = payload.commits || [];
  // GitHub only lists up to 20 commits; if we hit that, assume it might have changed
  if (commits.length >= 20) return true;
  return commits.some((c) => [...c.added, ...c.modified].includes(specFilePath),
  );
}

// Run jobs for the same pull request one at a time, so two quick events can't post two comments
const prQueues = new Map();

function queuePerPr(key, task) {
  const job = (prQueues.get(key) || Promise.resolve()).then(task);
  const tail = job
    .catch(() => {})
    .finally(() => {
      if (prQueues.get(key) === tail) prQueues.delete(key);
    });
  prQueues.set(key, tail);
  return job;
}

router.post("/github", async (req, res, next) => {
  try {
    const event = req.get("X-GitHub-Event");
    const signature = req.get("X-Hub-Signature-256");

    // 1. Find which repo this is for.
    const githubRepoId = req.body?.repository?.id;
    if (!githubRepoId)
      return res.status(400).json({ message: "Missing repository" });

    const repo = await Repository.findOne({ githubRepoId }).select(
      "+webhookSecret",
    );
    if (!repo || !repo.webhookSecret) {
      return res.status(404).json({ message: "Unknown repository" });
    }

    // 2. Verify the signature
    const secret = decrypt(repo.webhookSecret);
    if (!isValidSignature(secret, req.rawBody, signature)) {
      return res.status(401).json({ message: "Invalid signature" });
    }

    // 3. Handle the event
    console.log(`[webhook] ${event} received for ${repo.fullName}`);

    if (event === "ping") return res.status(200).json({ message: "pong" });
    if (event === "push") {
      const payload = req.body;

      if ( payload.deleted || payload.ref !== `refs/heads/${repo.defaultBranch}`) {
        return res.status(200).json({ message: "Ignored: not a push to the default branch" });
      }
      if (!specFileChanged(payload, repo.specFilePath)) {
        return res.status(200).json({ message: "Ignored: spec file not changed" });
      }

      // Reply fast, then do the slow work in the background
      res.status(202).json({ message: "Snapshot queued" });

      createSnapshot(repo, payload.after)
        .then(({ created }) =>
          console.log(
            `[webhook] snapshot ${created ? 'saved' : 'already existed'} for ${repo.fullName} @ ${payload.after.slice(0, 7)}`
          )
        )
        .catch((err) =>
          console.error(`[webhook] snapshot failed for ${repo.fullName} (${err.status || 'no status'}):`, err.message)
        );
        return;
    }

    if (event === "pull_request") {
      const { action, pull_request: pr } = req.body;

      // Only these actions can change what the PR contains
      if (!["opened", "synchronize", "reopened"].includes(action)) {
        return res.status(200).json({ message: "Ignored: pull request action" });
      }

      // Reply fast, then do the slow work in the background
      res.status(202).json({ message: "Pull request check queued" });

      queuePerPr(`${repo.fullName}#${pr.number}`, async () => {
        const octokit = await getOctokitForUser(repo.user); // check this field name
        return reportOnPullRequest(octokit, repo, pr);
      })
        .then((r) =>
          console.log(`[webhook] PR #${pr.number} on ${repo.fullName}: ${r.action} ${r.reason ?? ""}`)
        )
        .catch((err) =>
          console.error(`[webhook] PR #${pr.number} failed for ${repo.fullName} (${err.status || "no status"}):`, err.message)
        );
      return;
    }
    return res.status(200).json({ message: "Event ignored" });
  } catch (err) {
    next(err);
  }
});

export default router;
