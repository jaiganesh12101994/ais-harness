/**
 * Apply the AIS brand to upstream text. Idempotent: rerun it after merging upstream changes.
 *
 * Left alone on purpose:
 * - "DeepSeek" as the model provider (API, account, keys, `x-deepseek-harness-*` headers).
 * - `@deepseek-ai/dsh-*` package names, `DSH_*` variables, and the `dsh` manifest field, which plugins depend on.
 * - Licenses, third-party notices, upstream history, and links to the upstream repository.
 *
 * Usage: node scripts/rebrand-ais.mjs [--check]
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'

const EXCLUDED = [
  /^(LICENSE|THIRD_PARTY_NOTICES|BRAND_GUIDELINES)/, /(^|\/)(LICENSE|NOTICE)[^/]*$/, /^pnpm-lock\.yaml$/,
  /^vendor\//, /^patches\//, /^\.agents\/notes\//, /^\.github\//, /^docs\/(upgrade-guide|persistence-changes)\//,
  /\.i18n\.yaml$/, /^scripts\/rebrand-ais\.mjs$/, /^README(\.zh)?\.md$/,
  // Tests of upstream header, element, and resource names that stay.
  /account\.spec\.ts$/, /remote-connection\/tests\/login-page/, /resources\.client\.spec\.ts$/,
]

const SUBCOMMANDS = 'web|plugin|rescue|headless|tui|desktop|sdk|acp|pair|command|profile|run|--[a-z]|-h\\b|<'
const DIAGNOSTIC_CALLS = 'loadProfileDirectory|reportSkippedBundles|loadLayeredEnv|readProfileManifest|resolveBundleDir'
  + '|readProfilePatches|loadOptionalPatches|loadOverlayPatches|sanitizeProfile|readBundlePatches'

/** Write a file, retrying while an indexer or virus scanner holds it. */
function writeWithRetry(path, text) {
  for (let attempt = 1; ; attempt++) {
    try {
      writeFileSync(path, text)
      return
    } catch (error) {
      if (attempt === 10) throw error
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200)
    }
  }
}

/** Ordered text rules applied to every included file. */
const RULES = [
  // Product name, with the English article first.
  [/\b([Aa]) (?=(?:DeepSeek[ -]Harness|DSH)\b)/g, '$1n '],
  [/DeepSeek Harness/g, 'AIS Harness'],
  [/DeepSeek-Harness/g, 'AIS-Harness'],
  [/(?<![-/@])\bDSH\b(?!-[A-Z])/g, 'AIS'],
  // User data folder; `.dsh-*` working files and property access stay.
  [/(?<=^|['"`/~\\\s(（])\.dsh(?=['"`/\\\s),.;:）]|$)/gm, '.ais-harness'],
  // Command name: before a subcommand or flag, then in prose. Release-family arguments stay `dsh`.
  [new RegExp(`(?<![\\w@/.$-])(?<!--family |prepare:|release:)dsh (?=(?:${SUBCOMMANDS}))`, 'g'), 'ais '],
  [/(?<![\w@/.$:'"-])(?<!--family )(?<!(?:prepare|release):)dsh(?= (?!(?:as|in|of|instanceof|extends)\b)[a-z])/g, 'ais'],
  [/(?<=['"`])dsh: (?!\{)/g, 'ais: '],
  // Diagnostic prefixes after an escaped line break or a pattern anchor, and the remaining prose uses.
  [/(?<=\\n|\^)dsh: (?!\{)/g, 'ais: '],
  [/(?<![\w@/.$:'"\\-])(?<!\b(?:family|typeof|const|let|User) )dsh(?= (?:CLI|Web|SDK|ACP|MCP|Windows)\b)/g, 'ais'],
  [/(?<=[A-Za-zÀ-ÿ] )(?<!\b(?:family|typeof|const|let|User) )dsh(?= \$\{|[.,;](?:\s|\\|['"`]|$))/gm, 'ais'],
  [/(?<=[\u3040-\u9fff、。（] ?)dsh(?=[\s\u3040-\u9fff，。、）])/g, 'ais'],
  [/(?<![\w@/.$\\-])dsh(?= ?[\u3040-\u9fff])/g, 'ais'],
  [/\[\.\]dsh(?=\[)/g, '[.]ais-harness'],
  [new RegExp(`\\b(${DIAGNOSTIC_CALLS})\\('dsh'`, 'g'), "$1('ais'"],
  [/\b(binName|NAME) = 'dsh'/g, "$1 = 'ais'"],
]

const DIAGNOSTIC_LINE = [/^dsh: (?=\S)(?!\{)/gm, 'ais: ']

const PRODUCT_ID = [/(?<!deepseek-ai\/|github\.io\/|x-)deepseek-harness(?!\.github)/g, 'ais-harness']

/** Extra rules for files whose path matches. */
const SCOPED_RULES = [
  [/\.txt$|expected.*\.md$/, [DIAGNOSTIC_LINE]],
  [/^apps\/desktop(-publisher)?\//, [
    PRODUCT_ID,
    // Installed command file.
    [/(?<=bin(?:\/|\\{1,2}))dsh\b(?!-)/g, 'ais'],
    [/\bdsh\.cmd\b/g, 'ais.cmd'],
    [/command -v dsh\b/g, 'command -v ais'],
    [/'dsh\.cmd' : 'dsh'/g, "'ais.cmd' : 'ais'"],
    [/'ais\.cmd' : 'dsh'/g, "'ais.cmd' : 'ais'"],
    [/'bin', 'dsh'/g, "'bin', 'ais'"],
    // URL scheme.
    [/dsh:\/\/open/g, 'ais-harness://open'],
    [/((?:schemes|CFBundleURLSchemes): (?:readonly )?\[)'dsh'\]/g, "$1'ais-harness']"],
    [/setAsDefaultProtocolClient\('dsh'/g, "setAsDefaultProtocolClient('ais-harness'"],
    [/Classes\\dsh\b/g, 'Classes\\ais-harness'],
  ]],
  // Interface copy names the command without code formatting.
  [/^apps\/desktop\/(src\/locale\.ts|tests\/expected\/command-management)/, [[/(?<![\w@/.-])dsh(?![\w./-])/g, 'ais']]],
  // Client names sent to other programs and services, and the default Documents folder.
  [/^packages\/(acp\/acp|api\/workspace-controller|bundle\/web-app|llm\/llm|subagent\/subagent-(acp|codex)|web)\//, [PRODUCT_ID]],
]

const check = process.argv.includes('--check')
const files = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 })
  .split('\0').filter(file => file !== '' && !EXCLUDED.some(pattern => pattern.test(file)))
let changed = 0
for (const file of files) {
  let bytes
  try { bytes = readFileSync(file) } catch (error) {
    // Deleted files and directory symlinks have no text to rewrite.
    if (error.code === 'ENOENT' || error.code === 'EISDIR') continue
    throw error
  }
  if (bytes.includes(0)) continue
  const before = bytes.toString('utf8')
  if (!/dsh|deepseek/i.test(before) || !Buffer.from(before, 'utf8').equals(bytes)) continue
  const rules = [...RULES, ...SCOPED_RULES.flatMap(([pattern, scoped]) => pattern.test(file) ? scoped : [])]
  const after = rules.reduce((text, [pattern, replacement]) => text.replace(pattern, replacement), before)
  if (after === before) continue
  changed++
  if (check) console.log(file)
  else writeWithRetry(file, after)
}
console.log(`rebrand: ${changed} files ${check ? 'need changes' : 'updated'}`)
if (check && changed > 0) process.exitCode = 1
