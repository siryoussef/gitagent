import { execSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { randomBytes } from 'node:crypto';

export interface LocalRepoOptions {
  url: string;
  token: string;
  dir: string;
  session?: string;
}

export interface LocalSession {
  dir: string;
  branch: string;
  sessionId: string;
  commitChanges(msg?: string): void;
  push(): void;
  finalize(): void;
}

function authedUrl(url: string, token: string): string {
  return url.replace(/^https:\/\//, `https://${token}@`);
}

function cleanUrl(url: string): string {
  return url.replace(/^https:\/\/[^@]+@/, 'https://');
}

function git(args: string, cwd: string): string {
  return execSync(`git ${args}`, { cwd, stdio: 'pipe', encoding: 'utf-8' }).trim();
}

function getDefaultBranch(cwd: string): string {
  try {
    const ref = git('symbolic-ref refs/remotes/origin/HEAD', cwd);
    return ref.replace('refs/remotes/origin/', '');
  } catch {
    try {
      git('rev-parse --verify origin/main', cwd);
      return 'main';
    } catch {
      return 'master';
    }
  }
}

export function initLocalSession(opts: LocalRepoOptions): LocalSession {
  const { url, token, session } = opts;
  const dir = resolve(opts.dir);
  const aUrl = authedUrl(url, token);

  if (!existsSync(dir)) {
    execSync(`git clone --depth 1 --no-single-branch ${aUrl} ${dir}`, { stdio: 'pipe' });
  } else {
    git(`remote set-url origin ${aUrl}`, dir);
    git('fetch origin', dir);
    const defaultBranch = getDefaultBranch(dir);
    git(`checkout ${defaultBranch}`, dir);
    git(`reset --hard origin/${defaultBranch}`, dir);
  }

  let branch: string;
  let sessionId: string;

  if (session) {
    branch = session;
    sessionId = branch.replace(/^gitagent\/session-/, '') || branch;
    try {
      git(`checkout ${branch}`, dir);
    } catch {
      git(`checkout -b ${branch} origin/${branch}`, dir);
    }
    try { git(`pull origin ${branch}`, dir); } catch { /* ignore */ }
  } else {
    sessionId = randomBytes(4).toString('hex');
    branch = `gitagent/session-${sessionId}`;
    git(`checkout -b ${branch}`, dir);
  }

  const localSession: LocalSession = {
    dir,
    branch,
    sessionId,
    commitChanges(msg?: string) {
      git('add -A', dir);
      try {
        git('diff --cached --quiet', dir);
      } catch {
        const commitMsg = msg || `gitagent: auto-commit (${branch})`;
        git(`commit -m "${commitMsg}"`, dir);
      }
    },
    push() {
      git(`push origin ${branch}`, dir);
    },
    finalize() {
      localSession.commitChanges();
      try {
        localSession.push();
      } catch {
        console.warn('Failed to push session branch to remote.');
      }
      git(`remote set-url origin ${cleanUrl(url)}`, dir);
    },
  };

  return localSession;
}
