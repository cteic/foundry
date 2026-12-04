import type { BeforeSendFn, CaptureResult, PostHogConfig, Properties } from 'posthog-js';

import { sanitizePath, type SanitizePathOptions } from '../core/sanitize-path.js';
import type { CaptureClient } from '../core/track.js';

export interface WebOptionsInput extends Partial<PostHogConfig> {
  /** Ingest host: `posthogHosts.us`, `posthogHosts.eu` or a same-origin reverse proxy path. */
  api_host: string;
  /** Extra masking for the URL and path properties the SDK adds, such as wallet address patterns. */
  pathOptions?: SanitizePathOptions;
}

const urlProperties = [
  '$current_url',
  '$referrer',
  '$initial_current_url',
  '$initial_referrer',
  '$session_entry_url',
  '$session_entry_referrer',
];

const pathProperties = [
  '$pathname',
  '$prev_pageview_pathname',
  '$initial_pathname',
  '$session_entry_pathname',
];

function sanitizeUrl(value: string, options: SanitizePathOptions): string {
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return value;
  }
  return url.origin + sanitizePath(url.pathname, options);
}

function maskProperties(properties: Properties, options: SanitizePathOptions): Properties {
  const masked: Properties = { ...properties };
  for (const key of urlProperties) {
    const value: unknown = masked[key];
    if (typeof value === 'string') masked[key] = sanitizeUrl(value, options);
  }
  for (const key of pathProperties) {
    const value: unknown = masked[key];
    if (typeof value === 'string') masked[key] = sanitizePath(value, options);
  }
  return masked;
}

/**
 * A `before_send` hook that masks every URL and path property the SDK adds to an event,
 * including `$pathname`, `$prev_pageview_pathname` and the `$initial_*` person properties.
 * `webOptions` adds it for you.
 */
export function maskPathProperties(options: SanitizePathOptions = {}): BeforeSendFn {
  return function mask(event: CaptureResult): CaptureResult {
    const masked: CaptureResult = {
      ...event,
      properties: maskProperties(event.properties, options),
    };
    if (event.$set !== undefined) masked.$set = maskProperties(event.$set, options);
    if (event.$set_once !== undefined) masked.$set_once = maskProperties(event.$set_once, options);
    return masked;
  };
}

function hooks(beforeSend: PostHogConfig['before_send']): BeforeSendFn[] {
  if (beforeSend === undefined) return [];
  return Array.isArray(beforeSend) ? beforeSend : [beforeSend];
}

/**
 * Options for `posthog.init` with the cteic privacy defaults.
 * Autocapture, pageview and pageleave capture are off, so nothing is sent that the app did not name.
 * Every URL and path property the SDK adds is masked by `sanitizePath`, after the app's own `before_send` hooks.
 * Session replay is off, and masks every input and text node if a project turns it on.
 * Uncaught exceptions are captured. Pass any option to override it.
 *
 * ```ts
 * posthog.init(key, webOptions({ api_host: posthogHosts.eu }));
 * ```
 */
export function webOptions(input: WebOptionsInput): Partial<PostHogConfig> {
  const { pathOptions, ...config } = input;
  return {
    autocapture: false,
    capture_pageview: false,
    capture_pageleave: false,
    capture_exceptions: true,
    disable_session_recording: true,
    respect_dnt: true,
    person_profiles: 'identified_only',
    session_recording: {
      maskAllInputs: true,
      maskTextSelector: '*',
    },
    ...config,
    before_send: [...hooks(config.before_send), maskPathProperties(pathOptions)],
  };
}

/**
 * Capture a pageview with the path masked by `sanitizePath`.
 * Call it on every route change, because `webOptions` turns automatic pageviews off.
 */
export function capturePageview(
  client: CaptureClient,
  origin: string,
  pathname: string,
  options: SanitizePathOptions = {}
): void {
  client.capture('$pageview', { $current_url: origin + sanitizePath(pathname, options) });
}
