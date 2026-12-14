#!/usr/bin/env node
/**
 * Git pre-push hook: refuses pushing to main, master or develop, deleting a remote
 * ref, rewriting remote history, and pushing tags from an agent session.
 * Git gives one line per ref on stdin: <local ref> <local sha> <remote ref> <remote sha>.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const ZERO_SHA = /^0+$/;
const PROTECTED_REFS = ['refs/heads/main', 'refs/heads/master', 'refs/heads/develop'];
const isAgentSession =
  process.env.CLAUDECODE !== undefined || process.env.CLAUDE_CODE_CHILD_SESSION !== undefined;

const [, , remoteName = '', remoteUrl = ''] = process.argv;
const errors = [];

const succeeds = (args) => {
  try {
    execFileSync('git', args, { stdio: 'ignore' });

    return true;
  } catch {
    return false;
  }
};

if (/gitlab/i.test(remoteUrl)) {
  errors.push(`push vers GitLab refusé (${remoteName}).`);
}

const lines = fs.readFileSync(0, 'utf8').split('\n').filter(Boolean);
for (const line of lines) {
  const [localRef, localSha, remoteRef, remoteSha] = line.split(' ');
  if (PROTECTED_REFS.includes(remoteRef.toLowerCase())) {
    errors.push(`push sur ${remoteRef} refusé : passer par une PR.`);
    continue;
  }
  if (ZERO_SHA.test(localSha)) {
    errors.push(`suppression de ${remoteRef} refusée.`);
    continue;
  }
  if (remoteRef.startsWith('refs/tags/') && isAgentSession) {
    errors.push(`tag ${remoteRef} : les tags déclenchent les builds, réservés à l’humain.`);
    continue;
  }
  if (ZERO_SHA.test(remoteSha)) {
    continue;
  }
  if (!succeeds(['cat-file', '-e', `${remoteSha}^{commit}`])) {
    errors.push(
      `${remoteRef} : commit distant ${remoteSha.slice(0, 12)} inconnu en local, faire git fetch d’abord.`,
    );
    continue;
  }
  if (!succeeds(['merge-base', '--is-ancestor', remoteSha, localSha])) {
    errors.push(`${localRef} → ${remoteRef} réécrit l’historique distant : refusé.`);
  }
}

if (errors.length > 0) {
  process.stderr.write(`Push refusé :\n- ${errors.join('\n- ')}\n`);
  process.exit(1);
}
