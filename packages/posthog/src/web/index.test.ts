import type { BeforeSendFn, CaptureResult } from 'posthog-js';
import { describe, expect, it } from 'vitest';

import { posthogHosts } from '../core/hosts.js';
import type { CaptureClient, EventValue } from '../core/track.js';
import { capturePageview, maskPathProperties, webOptions } from './index.js';

describe('webOptions', () => {
  it('turns off everything the app did not name', () => {
    const options = webOptions({ api_host: posthogHosts.eu });

    expect(options).toMatchObject({
      api_host: 'https://eu.i.posthog.com',
      autocapture: false,
      capture_pageview: false,
      capture_pageleave: false,
      disable_session_recording: true,
      respect_dnt: true,
      person_profiles: 'identified_only',
      session_recording: { maskAllInputs: true, maskTextSelector: '*' },
    });
  });

  it('lets the app override a default', () => {
    expect(webOptions({ api_host: '/ingest', capture_exceptions: false })).toMatchObject({
      api_host: '/ingest',
      capture_exceptions: false,
    });
  });
});

function sdkEvent(): CaptureResult {
  return {
    uuid: '0190',
    event: '$pageview',
    properties: {
      $current_url: 'https://app.example.com/invite/pat@example.com?ref=mail',
      $host: 'app.example.com',
      $pathname: '/invite/pat@example.com',
      $prev_pageview_pathname: '/rivals/12345',
      $referrer: 'https://app.example.com/users/3f2b8c1e-9a4d-4e6f-8b7a-1c2d3e4f5a6b',
      $session_entry_url: 'https://app.example.com/rivals/12345',
      $session_entry_pathname: '/rivals/12345',
      $session_entry_referrer: '$direct',
      title: 'Invite',
    },
    $set_once: {
      $initial_current_url: 'https://app.example.com/rivals/12345',
      $initial_pathname: '/rivals/12345',
      $initial_referrer: '$direct',
    },
  };
}

function runHooks(hooks: BeforeSendFn | BeforeSendFn[] | undefined, event: CaptureResult) {
  if (hooks === undefined) return event;
  const list = Array.isArray(hooks) ? hooks : [hooks];
  return list.reduce<CaptureResult | null>(
    (current, hook) => (current ? hook(current) : null),
    event
  );
}

describe('maskPathProperties', () => {
  it('masks every URL and path property the SDK adds', () => {
    expect(maskPathProperties()(sdkEvent())).toEqual({
      uuid: '0190',
      event: '$pageview',
      properties: {
        $current_url: 'https://app.example.com/invite/:email',
        $host: 'app.example.com',
        $pathname: '/invite/:email',
        $prev_pageview_pathname: '/rivals/:id',
        $referrer: 'https://app.example.com/users/:id',
        $session_entry_url: 'https://app.example.com/rivals/:id',
        $session_entry_pathname: '/rivals/:id',
        $session_entry_referrer: '$direct',
        title: 'Invite',
      },
      $set_once: {
        $initial_current_url: 'https://app.example.com/rivals/:id',
        $initial_pathname: '/rivals/:id',
        $initial_referrer: '$direct',
      },
    });
  });

  it('applies the app patterns', () => {
    const event = sdkEvent();
    event.properties.$pathname = '/wallet/0xabcdef0123456789ab';

    expect(
      maskPathProperties({ patterns: [/^0x[0-9a-f]{16,}$/i] })(event)?.properties.$pathname
    ).toBe('/wallet/:param');
  });
});

describe('webOptions before_send', () => {
  it('masks the SDK path properties by default', () => {
    const sent = runHooks(webOptions({ api_host: '/ingest' }).before_send, sdkEvent());

    expect(sent?.properties).toMatchObject({
      $pathname: '/invite/:email',
      $prev_pageview_pathname: '/rivals/:id',
    });
  });

  it('runs the app hook first, then masks what it returns', () => {
    const seen: unknown[] = [];
    const appHook: BeforeSendFn = (event) => {
      seen.push(event.properties.$pathname);
      return { ...event, properties: { ...event.properties, $pathname: '/users/42' } };
    };

    const sent = runHooks(
      webOptions({ api_host: '/ingest', before_send: appHook }).before_send,
      sdkEvent()
    );

    expect(seen).toEqual(['/invite/pat@example.com']);
    expect(sent?.properties.$pathname).toBe('/users/:id');
  });

  it('uses pathOptions and keeps it out of the SDK config', () => {
    const options = webOptions({
      api_host: '/ingest',
      pathOptions: { patterns: [/^0x[0-9a-f]{16,}$/i] },
    });
    const event = sdkEvent();
    event.properties.$pathname = '/wallet/0xabcdef0123456789ab';

    expect(runHooks(options.before_send, event)?.properties.$pathname).toBe('/wallet/:param');
    expect(options).not.toHaveProperty('pathOptions');
  });
});

describe('capturePageview', () => {
  it('sends the masked path with no query string', () => {
    const calls: [string, Record<string, EventValue> | undefined][] = [];
    const client: CaptureClient = {
      capture(event, properties) {
        calls.push([event, properties]);
      },
    };

    capturePageview(client, 'https://app.example.com', '/rivals/12345?tab=h2h');

    expect(calls).toEqual([['$pageview', { $current_url: 'https://app.example.com/rivals/:id' }]]);
  });
});
