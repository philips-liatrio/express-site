// ============================================================================
//  GitHub commit helper for the /admin content editor.
//
//  Commits one or more files to the configured branch in a SINGLE commit using
//  the Git Data API (so a multi-file save triggers exactly one Cloudflare
//  build). Authenticates with a fine-grained, single-repo PAT held server-side
//  as the GITHUB_TOKEN Worker secret — the editor never sees it.
// ============================================================================

export interface CmsEnv {
  GITHUB_TOKEN?: string;
  GITHUB_REPO?: string;
  GIT_BRANCH?: string;
  ALLOWED_ORIGIN?: string;
  CF_ACCESS_TEAM_DOMAIN?: string;
  CF_ACCESS_AUD?: string;
}

export interface FileEntry {
  path: string;
  /** UTF-8 text content (for JSON/text files). */
  content?: string;
  /** Base64 content (for binary files like images). */
  base64?: string;
  /** When true, remove this path from the repo instead of writing it. */
  delete?: boolean;
}

export async function commitFiles(
  env: CmsEnv,
  files: FileEntry[],
  message: string,
): Promise<string> {
  const repo = env.GITHUB_REPO;
  const branch = env.GIT_BRANCH || "main";
  const token = env.GITHUB_TOKEN;
  if (!repo || !token) {
    throw new Error("Missing GITHUB_REPO or GITHUB_TOKEN");
  }

  const api = `https://api.github.com/repos/${repo}`;
  const gh = async (path: string, init?: RequestInit) => {
    const res = await fetch(api + path, {
      ...init,
      headers: {
        authorization: `Bearer ${token}`,
        accept: "application/vnd.github+json",
        "user-agent": "express-site-cms",
        "content-type": "application/json",
        "x-github-api-version": "2022-11-28",
        ...(init?.headers ?? {}),
      },
    });
    if (!res.ok) {
      throw new Error(`GitHub ${path} → ${res.status}: ${await res.text()}`);
    }
    return res.json() as Promise<any>;
  };

  // 1. Current tip of the branch.
  const ref = await gh(`/git/ref/heads/${branch}`);
  const latestCommitSha: string = ref.object.sha;
  const baseCommit = await gh(`/git/commits/${latestCommitSha}`);
  const baseTreeSha: string = baseCommit.tree.sha;

  // 2. Build the new tree. Text files go inline; binaries become blobs first.
  const tree: any[] = [];
  for (const f of files) {
    if (f.delete) {
      // sha:null removes the path from the new tree (relative to base_tree).
      tree.push({ path: f.path, mode: "100644", type: "blob", sha: null });
    } else if (f.base64 !== undefined) {
      const blob = await gh("/git/blobs", {
        method: "POST",
        body: JSON.stringify({ content: f.base64, encoding: "base64" }),
      });
      tree.push({ path: f.path, mode: "100644", type: "blob", sha: blob.sha });
    } else {
      tree.push({
        path: f.path,
        mode: "100644",
        type: "blob",
        content: f.content ?? "",
      });
    }
  }

  const newTree = await gh("/git/trees", {
    method: "POST",
    body: JSON.stringify({ base_tree: baseTreeSha, tree }),
  });

  // 3. Commit and move the branch ref forward.
  const newCommit = await gh("/git/commits", {
    method: "POST",
    body: JSON.stringify({
      message,
      tree: newTree.sha,
      parents: [latestCommitSha],
    }),
  });

  await gh(`/git/refs/heads/${branch}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: newCommit.sha }),
  });

  return newCommit.sha as string;
}
