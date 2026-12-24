// Fails when the pull request body or one of its commits credits an AI tool.
// GitHub lists `Co-authored-by` identities as contributors, and the PR body
// becomes the squash or merge commit message, so both are checked.
// Usage: PR_BODY="..." node check-attribution.cjs <base-sha> <head-sha>
const { execFileSync } = require('node:child_process');

const { attributionPatterns } = require('../../commitlint.config.js');

const AUTHOR_PATTERN = /@anthropic\.com|\bclaude\b/i;

const findAttribution = (text) => {
  return attributionPatterns.find((pattern) => pattern.test(text));
};

const main = () => {
  const [baseSha, headSha] = process.argv.slice(2);
  const problems = [];

  const bodyMatch = findAttribution(process.env.PR_BODY ?? '');
  if (bodyMatch) {
    problems.push(`PR body matches ${bodyMatch}`);
  }

  if (baseSha && headSha) {
    // NUL-separated records: sha, author, committer, full message.
    const log = execFileSync(
      'git',
      ['log', '--format=%H%x1f%an <%ae>%x1f%cn <%ce>%x1f%B%x00', `${baseSha}..${headSha}`],
      { encoding: 'utf8' },
    );
    for (const record of log.split('\0')) {
      const [sha, author, committer, message] = record.trim().split('\x1f');
      if (!sha) {
        continue;
      }
      const messageMatch = findAttribution(message ?? '');
      if (messageMatch) {
        problems.push(`commit ${sha.slice(0, 7)} message matches ${messageMatch}`);
      }
      for (const identity of [author, committer]) {
        if (AUTHOR_PATTERN.test(identity ?? '')) {
          problems.push(`commit ${sha.slice(0, 7)} identity ${identity}`);
        }
      }
    }
  }

  if (problems.length > 0) {
    process.stderr.write(`Tool attribution is not allowed:\n- ${problems.join('\n- ')}\n`);
    process.exit(1);
  }
  process.stdout.write('No tool attribution found.\n');
};

main();
