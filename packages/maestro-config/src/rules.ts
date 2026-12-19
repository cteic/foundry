import type { Flow } from './flow.ts';

export interface Problem {
  rule: string;
  message: string;
}

/**
 * Tags that pick when CI runs a flow. A workflow selects flows by tag, so
 * moving a flow from every PR to releases only is a one-word change.
 */
export const runTags = ['pr', 'nightly', 'release'] as const;

/** A smoke flow guards the whole app rather than one feature. */
export const smokeTag = 'smoke';

export interface CheckContext {
  featureExists: (path: string) => boolean;
}

function checkSourceFeatures(flow: Flow, context: CheckContext): Problem[] {
  if (flow.sourceFeatures.length === 0) {
    if (flow.tags.includes(smokeTag)) return [];
    return [
      {
        rule: 'source-feature',
        message: `Name the Gherkin scenario this flow automates with a "# Source feature: <path>" header line, or tag it "${smokeTag}".`,
      },
    ];
  }
  return flow.sourceFeatures
    .filter((path) => !context.featureExists(path))
    .map((path) => ({
      rule: 'feature-exists',
      message: `Source feature ${path} does not exist. Fix the path or remove the line.`,
    }));
}

export function checkFlow(flow: Flow, context: CheckContext): Problem[] {
  const problems: Problem[] = [];
  if (flow.appId === null) {
    problems.push({ rule: 'app-id', message: 'Declare appId in the config section.' });
  }
  if (flow.header.length === 0) {
    problems.push({
      rule: 'header',
      message: 'Open the flow with a comment that says what it guards.',
    });
  }
  problems.push(...checkSourceFeatures(flow, context));
  if (flow.screenIds.length === 0) {
    problems.push({
      rule: 'screen-assertion',
      message:
        "Assert at least one screen-level testID (id: 'screen-...'). Copy changes break text matches, and a screen that throws renders no testID.",
    });
  }
  if (!flow.tags.some((tag) => runTags.some((runTag) => runTag === tag))) {
    problems.push({
      rule: 'run-tag',
      message: `Tag the flow with at least one of ${runTags.join(', ')} so CI knows when to run it.`,
    });
  }
  return problems;
}
