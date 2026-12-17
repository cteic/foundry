export {
  checkClaudeSettings,
  claudeSettingsBaseline,
  claudeSettingsPath,
} from './claude-settings.ts';
export {
  defaultEmDashFiles,
  defaultMaxSentenceWords,
  defaultProseFiles,
  emptyConfig,
  loadConfig,
  parseConfig,
  resolveOptions,
  toWordLimit,
  UsageError,
} from './config.ts';
export type { Config, Options } from './config.ts';
export { parseAddedLines, unquote } from './diff.ts';
export type { AddedLine } from './diff.ts';
export {
  diffAddedLines,
  fileAtHead,
  GitError,
  listCommits,
  repoRoot,
  resolveBase,
  parseLog,
} from './git.ts';
export type { Base } from './git.ts';
export { firstMatch, globToRegExp } from './glob.ts';
export {
  allowMarker,
  creditPatterns,
  fillerWords,
  hedgePhrases,
  softTellBudgetPer1k,
  softTells,
  toolNames,
} from './patterns.ts';
export type { CreditPattern, ProsePattern, Scope } from './patterns.ts';
export { visibleLines } from './markdown-lines.ts';
export { checkText, countWords, paragraphs, sentences } from './prose.ts';
export type { ProseHit, ProseOptions, Sentence, SentenceSpan } from './prose.ts';
export { formatReport } from './report.ts';
export type { Report, RuleResult, RuleStatus } from './report.ts';
export {
  checkAttribution,
  checkAuthors,
  checkEmDash,
  checkProse,
  checkTrailers,
  dropIgnored,
  ruleNames,
} from './rules.ts';
export type { Commit, Finding, Location, ProseInput, RuleName } from './rules.ts';
export { exitCode, run } from './run.ts';
export type { Io } from './run.ts';
export {
  alertsOnAddedLines,
  defaultValeFiles,
  formatAlerts,
  parseValeOutput,
  runValeCheck,
  sharedValeConfig,
  ValeError,
} from './vale.ts';
export type { ValeAlert } from './vale.ts';
