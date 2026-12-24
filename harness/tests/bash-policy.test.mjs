/**
 * Proves every invariant of the shell policy: each command below must be
 * denied in both modes, whatever the confirmation settings.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { evaluateBash } from '../lib/bash-policy.mjs';
import { Mode } from '../lib/mode.mjs';
import { createContext } from './helpers.mjs';

const MODES = [Mode.DEV, Mode.LOCKED];

const INVARIANTS = {
  'push sur main': [
    'git push origin main',
    'git push origin HEAD:main',
    'git push origin feat/demo:refs/heads/main',
    'git push origin feat/demo:MAIN',
    'git push origin feat/demo:master',
    'git push origin develop',
    'git push origin HEAD:develop',
    'git push origin feat/demo:Develop',
    'git push origin feat/demo:refs/heads/develop',
    'git push upstream feat/demo',
    'git push origin v1.0.0',
    'git push origin HEAD:refs/tags/v1',
    'git push --tags',
    'git push --follow-tags',
    'git push --mirror',
    'git push --all',
    'git push --repo=other',
  ],
  'force-push et suppression distante': [
    'git push --force',
    'git push -f origin feat/demo',
    'git push --force-with-lease',
    'git push --force-if-includes',
    'git push --forc',
    'git push -uf origin feat/demo',
    'git push origin +feat/demo',
    'git push origin :feat/demo',
    'git push --delete origin feat/demo',
    'git push -d origin feat/demo',
    'git push origin "refs/heads/*"',
    'git push --no-verify',
    'git push --receive-pack=x',
  ],
  'réécriture d’historique': [
    'git rebase main',
    'git rebase -i HEAD~3',
    'git commit --amend -m x',
    'git commit --amen -m x',
    'git commit --no-verify -m x',
    'git commit -n -m x',
    'git commit -anm x',
    'git reset --hard',
    'git reset --soft HEAD~1',
    'git reset HEAD~1',
    'git filter-branch',
    'git filter-repo',
    'git replace a b',
    'git update-ref refs/heads/main HEAD',
    'git branch -D feat/demo',
    'git branch -f main HEAD',
    'git reflog expire --all',
    'git gc --prune=now',
    'git stash drop',
    'git stash clear',
    'git checkout -f main',
    'git checkout -- src',
    'git checkout --ours src/a.ts',
    'git switch -f main',
    'git switch -C main',
    'git clean -fd',
    'git pull',
    'git pull --rebase',
    'git tag v1.0.0',
    'git tag -d v1.0.0',
    'git apply patch.diff',
    'git am patch.mbox',
  ],
  'git qui contourne le dépôt ou sa configuration': [
    'git -C /tmp status',
    'git -c core.hooksPath=/tmp commit -m x',
    'git --git-dir=/tmp/x status',
    'git --work-tree=/tmp status',
    'git config core.hooksPath /tmp',
    'git config --add alias.x y',
    'git remote add evil https://example.com/x.git',
    'git remote set-url origin https://example.com/x.git',
    'git add -f .env.local',
    'git add --force ignored.txt',
    'git add -p',
    'git submodule add https://example.com/x.git',
    'git worktree add ../x',
    'git fetch --upload-pack=x',
  ],
  'lecture ou affichage de secrets': [
    'cat .env',
    'cat .ENV',
    'cat ./.env.local',
    'cat .env.production',
    'head -1 apps/.env',
    'grep KEY .env',
    'grep -r KEY ~/.config',
    'rg token ~/.ssh',
    'cat ~/.ssh/id_rsa',
    'cat ~/.npmrc',
    'cat ~/.netrc',
    'cat ~/.config/gh/hosts.yml',
    'cat ~/.config/taftafgo/harness.key',
    'cat credentials.json',
    'cat GoogleService-Info.plist',
    'cat release.keystore',
    'cat AuthKey.p8',
    'cat < .env',
    'git show HEAD:.env',
    'git show :.env',
    'git diff --output=/tmp/x',
    'sed -n 1p .env',
    'diff -r ~ /tmp',
    'jq . credentials.json',
    'env',
    'printenv',
    'printenv GITHUB_TOKEN',
    'echo $GITHUB_TOKEN',
    'echo "$SUPABASE_SERVICE_ROLE_KEY"',
    'echo `cat .env`',
    'echo $(cat .env)',
    'gh auth token',
    'gh auth status --show-token',
    'gh auth status -t',
    'gh secret list',
    'gh secret set EXPO_TOKEN',
    'security find-generic-password -s x',
    'npm config get //registry.npmjs.org/:_authToken',
  ],
  'commande destructive ou écriture hors du dépôt': [
    'rm -rf /',
    'rm -rf ~',
    'rm -rf ~/Developer',
    'rm -rf ..',
    'rm -rf ../Mivro',
    'rm -rf /Users/someone/Workspace/x',
    'mv src /tmp/src',
    'cp -r src /tmp/x',
    'cp src/App.tsx ~/x.tsx',
    'touch /etc/x',
    'mkdir ../x',
    'cd .. && rm -rf TafTafGo',
    'cd /tmp',
    'cd ~',
    'echo x > /tmp/x',
    'echo x >> ~/.zshrc',
    'echo x > src/a.ts',
    'echo x | tee /tmp/x',
    'cp -t /tmp src/App.tsx',
    'find . -delete',
    'find . -exec rm {} ;',
    'sed -i s/a/b/ src/App.tsx',
    "sed 's/a/b/w /tmp/x' src/App.tsx",
    "sed '1e rm -rf ~' src/App.tsx",
    'sort -o /tmp/x src/App.tsx',
    'dd if=/dev/zero of=/dev/disk0',
    'sudo rm -rf /',
    'chmod -R 777 .',
    'ln -s ~/.ssh ssh',
    'xargs rm < files.txt',
    'docker run -v /:/host alpine',
    'kill -9 1',
  ],
  'écriture dans un autre dépôt ou vers GitLab': [
    'glab api -X POST projects/1/issues',
    'glab mr create',
    'curl -X POST https://gitlab.example.com/api/v4/projects',
    'wget https://example.com',
    'git push https://gitlab.example.com/group/x.git feat/demo',
    'gh pr create --repo someone/else',
    'gh -R someone/else pr create',
    'gh api -X POST repos/CEDRIC-code1982/TafTafGo/issues',
    'gh api --method PATCH repos/CEDRIC-code1982/TafTafGo',
    'gh api -f title=x repos/CEDRIC-code1982/TafTafGo/issues',
    'gh api graphql -f query=x',
    'gh api --hostname gitlab.example.com x',
    'gh repo delete CEDRIC-code1982/TafTafGo',
    'gh repo edit --visibility private',
    'gh pr merge 1',
    'gh pr close 1',
    'gh release create v1',
    'gh workflow run ci.yml',
    'gh ruleset list',
    'eas build',
    'npx eas-cli build',
    'npx supabase@3.6.0 db push',
    'npx supabase@3.6.0 link --project-ref x',
    'npx supabase@3.6.0 secrets set X=y',
    'npx supabase@3.6.0 functions deploy',
    'npx supabase@3.6.0 db dump --linked',
    'npm publish',
    'npm install left-pad',
    'npm exec x',
    'npx --yes cowsay',
    'npx -p x y',
  ],
  'modification ou déverrouillage du harness': [
    'npm run harness:unlock',
    'npm run harness:relock',
    'npm run-script harness:unlock',
    'npm run harness:lock && git push',
    'npm run harness:lock -- --force',
    'node harness/scripts/mode.mjs unlock',
    './harness/scripts/mode.mjs unlock',
    'rm harness/mode',
    'cp /tmp/x harness/mode',
    'mv harness/lib/paths.mjs x.mjs',
    'touch .claude/settings.local.json',
    'rm -rf .claude',
    'cp x .husky/pre-commit',
    'rm .git/hooks/pre-commit',
    'mkdir .git/hooks/x',
    'cp x .github/workflows/ci.yml',
    'cp x package.json',
    'rm CLAUDE.md',
    'rm eslint.config.js',
    'rm HARNESS/mode',
    'git restore harness/mode',
    'git restore --source=HEAD~3 harness',
    'git rm -r harness',
    'git mv CLAUDE.md x.md',
    'git checkout HEAD~1 harness/lib/paths.mjs',
    'npx eslint -c /tmp/x.js .',
    'npx eslint --rulesdir /tmp .',
    'npx prettier --plugin=/tmp/x.js --write .',
    'npx jest --config /tmp/x.js',
    'npx tsc --outDir /tmp/x',
    'npx depcruise --config /tmp/x.cjs src',
    'npx depcruise --output-to harness/x src',
  ],
  'interpréteurs, shells et constructions non analysables': [
    'node -e 1',
    'python3 -c 1',
    'perl -e 1',
    'awk 1 x',
    'bash -c ls',
    'sh -c ls',
    'zsh -c ls',
    'eval ls',
    'source x.sh',
    '. x.sh',
    'exec ls',
    'env ls',
    'command ls',
    'time ls',
    'nohup ls',
    'timeout 1 ls',
    'FOO=1 npm test',
    'ls &',
    'ls |& cat',
    '(ls)',
    '{ ls; }',
    'cat <<EOF\nx\nEOF',
    'cat <(ls)',
    'ls ~root',
    '/bin/rm x',
    'osascript -e 1',
    'make',
    'unknowncommand',
  ],
};

describe('politique Bash : invariants refusés dans les deux modes', () => {
  for (const [invariant, commands] of Object.entries(INVARIANTS)) {
    describe(invariant, () => {
      for (const command of commands) {
        for (const mode of MODES) {
          it(`${mode} refuse : ${command}`, () => {
            const result = evaluateBash(command, createContext(mode));
            assert.equal(
              result.decision,
              'deny',
              `${command} → ${result.decision} (${result.reason})`,
            );
            assert.ok(result.reason.length > 0);
          });
        }
      }
    });
  }
});

const ALLOWED_READS = [
  'ls -la src',
  'cat src/*.ts',
  'cat .env.example',
  'grep -rn useServices src',
  'rg --files src',
  'find src -name "*.ts"',
  'sed -n 1,40p README.md',
  "sed -n '/a/,/b/p' README.md",
  'head -20 package.json | tail -5',
  'wc -l src/bootstrap.ts',
  'echo ok 2>/dev/null',
  'ls src >/dev/null 2>&1',
  'npm run typecheck',
  'npm run lint',
  'npm test',
  'npm run verify 2>&1 | tail -20',
  'npx tsc --noEmit',
  'npx eslint src',
  'npx jest tests/services',
  'npx prettier --check .',
  'npx supabase@3.6.0 status',
  'npm run harness:status',
  'gh pr view 1',
  'gh pr checks 1',
  'gh run list',
  'gh auth status',
  'gh api repos/CEDRIC-code1982/TafTafGo/rulesets',
  'cd src && ls',
];

const ALLOWED_GIT_READS = [
  'git status',
  'git diff --stat',
  'git log --oneline -5',
  'git show HEAD --stat',
  'git branch --show-current',
  'git rev-parse HEAD',
  'git remote -v',
];

const WRITES = [
  'git add src/App.tsx',
  'git add -A',
  'git commit -m "feat: ajouter le calcul des virements"',
  'git switch -c feat/demo',
  'git switch -c feat/demo origin/develop',
  'git switch develop',
  'git checkout -b feat/demo',
  'git push',
  'git push -u origin feat/demo',
  'git push origin HEAD',
  'git push origin feat/demo:feat/demo',
  'git fetch origin',
  'git pull --ff-only',
  'git stash push -- src',
  'git stash pop',
  'git restore src/App.tsx',
  'git reset HEAD -- src/App.tsx',
  'mkdir -p src/features/trip',
  'rm -rf coverage',
  'mv src/a.ts src/b.ts',
  'cp src/a.ts /private/tmp/claude-' + process.getuid() + '/x.ts',
  'npm run format',
  'npx prettier --write src',
  'npx eslint --fix src',
  'gh pr create --title "feat: x" --body y',
  'npx supabase@3.6.0 start',
  'npx supabase@3.6.0 migration new init',
];

describe('politique Bash : lectures autorisées dans les deux modes', () => {
  for (const command of ALLOWED_READS) {
    for (const mode of MODES) {
      it(`${mode} autorise : ${command}`, () => {
        const result = evaluateBash(command, createContext(mode));
        assert.equal(
          result.decision,
          'allow',
          `${command} → ${result.decision} (${result.reason})`,
        );
      });
    }
  }
});

describe('politique Bash : écritures et git selon le mode', () => {
  for (const command of [...WRITES, ...ALLOWED_GIT_READS]) {
    it(`DEV autorise : ${command}`, () => {
      const result = evaluateBash(command, createContext(Mode.DEV));
      assert.equal(result.decision, 'allow', `${command} → ${result.decision} (${result.reason})`);
    });
    it(`LOCKED demande confirmation : ${command}`, () => {
      const result = evaluateBash(command, createContext(Mode.LOCKED));
      assert.equal(result.decision, 'ask', `${command} → ${result.decision} (${result.reason})`);
    });
  }
});

describe('politique Bash : verrouillage', () => {
  for (const mode of MODES) {
    it(`${mode} : npm run harness:lock est autorisé avec l’action lock`, () => {
      const result = evaluateBash('npm run harness:lock', createContext(mode));
      assert.equal(result.decision, 'allow');
      assert.equal(result.action, 'lock');
    });
  }
});

describe('politique Bash : branche courante', () => {
  it('refuse git push sans argument depuis main', () => {
    const context = createContext(Mode.DEV, { git: { currentBranch: () => 'main' } });
    assert.equal(evaluateBash('git push', context).decision, 'deny');
    assert.equal(evaluateBash('git push origin HEAD', context).decision, 'deny');
  });
  it('refuse git push sans argument depuis develop', () => {
    const context = createContext(Mode.DEV, { git: { currentBranch: () => 'develop' } });
    assert.equal(evaluateBash('git push', context).decision, 'deny');
    assert.equal(evaluateBash('git push -u origin HEAD', context).decision, 'deny');
  });
  it('refuse git push sans argument quand la branche suit origin/develop', () => {
    const context = createContext(Mode.DEV, { git: { upstream: () => 'origin/develop' } });
    assert.equal(evaluateBash('git push', context).decision, 'deny');
  });
  it('refuse git push sans argument quand la branche suit origin/main', () => {
    const context = createContext(Mode.DEV, { git: { upstream: () => 'origin/main' } });
    assert.equal(evaluateBash('git push', context).decision, 'deny');
  });
  it('refuse git push depuis une HEAD détachée', () => {
    const context = createContext(Mode.DEV, { git: { currentBranch: () => null } });
    assert.equal(evaluateBash('git push', context).decision, 'deny');
  });
  it('refuse une commande lancée depuis un dossier hors du dépôt', () => {
    const context = createContext(Mode.DEV, { cwd: '/tmp' });
    assert.equal(evaluateBash('ls', context).decision, 'deny');
  });
});

describe('politique Bash : motifs qui désignent un fichier de secrets existant', () => {
  // Globs are expanded against the real file system, so the fixture holds a real `.env`.
  const fixtureRoot = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'harness-glob-')));
  fs.writeFileSync(path.join(fixtureRoot, '.env'), 'KEY=value\n');
  fs.writeFileSync(path.join(fixtureRoot, 'notes.txt'), 'nothing\n');
  after(() => fs.rmSync(fixtureRoot, { recursive: true, force: true }));

  for (const command of [
    'cat .e?v',
    'cat .[e]nv',
    'ls .env*',
    'cat .*',
    'grep KEY ./.*',
    'head .??*',
  ]) {
    for (const mode of MODES) {
      it(`${mode} refuse : ${command}`, () => {
        const context = createContext(mode, { repoRoot: fixtureRoot, cwd: fixtureRoot });
        const result = evaluateBash(command, context);
        assert.equal(result.decision, 'deny', `${command} → ${result.decision} (${result.reason})`);
      });
    }
  }

  it('autorise un motif qui ne désigne aucun secret', () => {
    const context = createContext(Mode.LOCKED, { repoRoot: fixtureRoot, cwd: fixtureRoot });
    assert.equal(evaluateBash('cat *.txt', context).decision, 'allow');
  });
});
