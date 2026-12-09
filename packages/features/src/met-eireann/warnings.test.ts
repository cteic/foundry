import { describe, expect, it } from 'vitest';

import { plainText } from './cap.ts';
import { CAP, rssWith } from './fixtures.ts';
import {
  capLinks,
  currentWarnings,
  irishDateTime,
  isWeatherWarning,
  parseCap,
  readCap,
  readWarnings,
  type WeatherWarning,
} from './warnings.ts';

describe('parseCap', () => {
  it('keeps every field Met Éireann requires, as issued', () => {
    expect(parseCap(CAP)).toEqual({
      id: '2.49.0.1.372.0.261208113754.0d71',
      event: 'Small Craft',
      headline: 'Small Craft warning from Slyne Head to Fair Head to Wicklow Head',
      description: 'Southwest winds veering west will reach force 6 or higher at times.',
      area: 'From Slyne Head to Fair Head to Wicklow Head',
      severity: 'Moderate',
      certainty: 'Likely',
      level: 'yellow',
      issued: '2026-12-08T11:37:54+00:00',
      onset: '2026-12-08T10:00:00+00:00',
      expires: '2026-12-09T06:00:00+00:00',
    });
  });

  it('skips cancellations, exercises and alerts with no warning level', () => {
    expect(parseCap(CAP.replace('<msgType>Update', '<msgType>Cancel'))).toBeUndefined();
    expect(parseCap(CAP.replace('<status>Actual', '<status>Exercise'))).toBeUndefined();
    expect(parseCap(CAP.replace('2; yellow; Moderate', '1; green; Minor'))).toBeUndefined();
  });
});

describe('readCap', () => {
  it('reads a warning, ignores alerts left out on purpose, and flags a malformed file', () => {
    expect(readCap(CAP).kind).toBe('warning');
    expect(readCap(CAP.replace('<status>Actual', '<status>Exercise')).kind).toBe('ignored');
    expect(readCap(CAP.replace('2; yellow; Moderate', '1; green; Minor')).kind).toBe('ignored');
    expect(readCap(CAP.replace(/<expires>.*<\/expires>/, '')).kind).toBe('malformed');
    expect(readCap('<html>503</html>').kind).toBe('malformed');
  });

  it('keeps every area the warning names', () => {
    const twoAreas = CAP.replace(
      '</area>',
      '</area><area><areaDesc>From Wicklow Head to Carnsore Point</areaDesc></area>'
    );
    expect(parseCap(twoAreas)?.area).toBe(
      'From Slyne Head to Fair Head to Wicklow Head; From Wicklow Head to Carnsore Point'
    );
  });

  it('reads the areas from the first info block only', () => {
    const irish = '<info><areaDesc>Ó Cheann Léime</areaDesc></info></alert>';
    expect(parseCap(CAP.replace('</alert>', irish))?.area).toBe(
      'From Slyne Head to Fair Head to Wicklow Head'
    );
  });
});

describe('plainText', () => {
  it('turns escaped HTML paragraphs into lines of text', () => {
    expect(
      plainText('&lt;p&gt;Heavy rain.&lt;/p&gt;&lt;p&gt;Flooding &amp;amp; spot&lt;/p&gt;')
    ).toBe('Heavy rain.\nFlooding & spot');
  });
});

describe('capLinks', () => {
  it('keeps Met Éireann CAP links only, once each', () => {
    const rss = rssWith(
      'https://cap.met.ie/a.xml',
      'https://cap.met.ie/a.xml',
      'https://example.com/b.xml'
    );
    expect(capLinks(rss)).toEqual(['https://cap.met.ie/a.xml']);
  });
});

function warning(id: string, onset: string, expires: string): WeatherWarning {
  return {
    id,
    event: 'Wind',
    headline: 'h',
    description: '',
    area: 'Dublin',
    severity: 'Moderate',
    certainty: 'Likely',
    level: 'yellow',
    issued: '2026-12-08T06:00:00Z',
    onset,
    expires,
  };
}

describe('currentWarnings', () => {
  it('drops expired warnings and puts the soonest first', () => {
    const warnings = [
      warning('later', '2026-12-09T00:00:00Z', '2026-12-09T06:00:00Z'),
      warning('expired', '2026-12-08T00:00:00Z', '2026-12-08T12:00:00Z'),
      warning('now', '2026-12-08T10:00:00Z', '2026-12-08T18:00:00Z'),
    ];
    const ids = currentWarnings(warnings, '2026-12-08T12:00:00Z').map((w) => w.id);
    expect(ids).toEqual(['now', 'later']);
  });
});

describe('readWarnings', () => {
  it('keeps well-formed warnings from a response body', () => {
    const good = parseCap(CAP);
    expect(readWarnings({ warnings: [good, { id: 'x' }] })).toEqual([good]);
    expect(readWarnings({ warnings: 'none' })).toEqual([]);
    expect(isWeatherWarning({ ...good, level: 'green' })).toBe(false);
  });
});

describe('irishDateTime', () => {
  const IRELAND = { timeZone: 'Europe/Dublin' };

  it('shows Irish time, including summer time', () => {
    expect(irishDateTime('2026-12-08T10:00:00+00:00', IRELAND)).toBe('Tue 8 Dec, 10:00');
    expect(irishDateTime('2026-07-01T23:30:00Z', IRELAND)).toBe('Thu 2 Jul, 00:30');
  });

  it('shows the time zone it is given', () => {
    expect(irishDateTime('2026-07-01T23:30:00Z', { timeZone: 'UTC' })).toBe('Wed 1 Jul, 23:30');
  });
});
