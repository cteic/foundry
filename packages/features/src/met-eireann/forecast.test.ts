import { describe, expect, it } from 'vitest';

import { forecastXml, hourXml } from './fixtures.ts';
import {
  conditionFromSymbol,
  forecastUrl,
  hourAt,
  isForecastHour,
  parseForecast,
  readHours,
  windFromSpeed,
  type ForecastHour,
} from './forecast.ts';

describe('forecastUrl', () => {
  it('asks for the place to 4 decimals', () => {
    expect(forecastUrl({ latitude: 53.37861, longitude: -6.05829 })).toBe(
      'https://openaccess.pf.api.met.ie/metno-wdb2ts/locationforecast?lat=53.3786;long=-6.0583'
    );
  });
});

describe('conditionFromSymbol', () => {
  it.each([
    ['Sun', 'clear'],
    ['Dark_Sun', 'clear'],
    ['LightCloud', 'partly'],
    ['Dark_PartlyCloud', 'partly'],
    ['Cloud', 'overcast'],
    ['Fog', 'fog'],
    ['LightRainSun', 'rain'],
    ['Drizzle', 'rain'],
    ['HeavySleet', 'rain'],
    ['SnowThunder', 'rain'],
  ])('maps %s to %s', (symbol, condition) => {
    expect(conditionFromSymbol(symbol)).toBe(condition);
  });
});

describe('windFromSpeed', () => {
  it('splits at 5 and 10 metres per second', () => {
    expect(windFromSpeed(4.9)).toBe('calm');
    expect(windFromSpeed(5)).toBe('breezy');
    expect(windFromSpeed(10)).toBe('windy');
  });
});

describe('parseForecast', () => {
  it('pairs each hour with its wind and skips an hour with no symbol', () => {
    const xml = forecastXml(
      hourXml('2026-12-08T12:00:00Z', 'Cloud', 6.3),
      hourXml('2026-12-08T13:00:00Z', undefined, 5),
      hourXml('2026-12-08T14:00:00Z', 'LightRain', 11)
    );
    expect(parseForecast(xml)).toEqual([
      { time: '2026-12-08T12:00:00Z', condition: 'overcast', wind: 'breezy' },
      { time: '2026-12-08T14:00:00Z', condition: 'rain', wind: 'windy' },
    ]);
  });

  it('uses the wind at the end of the current hour when its start is not listed', () => {
    const xml = forecastXml(
      '<time datatype="forecast" from="2026-12-08T14:00:00Z" to="2026-12-08T14:00:00Z"><location><windSpeed mps="12"/></location></time>',
      '<time datatype="forecast" from="2026-12-08T13:00:00Z" to="2026-12-08T14:00:00Z"><location><symbol id="Rain"/></location></time>'
    );
    expect(parseForecast(xml)).toEqual([
      { time: '2026-12-08T13:00:00Z', condition: 'rain', wind: 'windy' },
    ]);
  });

  it('ignores the longer intervals of the later forecast', () => {
    const xml = forecastXml(
      '<time datatype="forecast" from="2026-12-10T12:00:00Z" to="2026-12-10T12:00:00Z"><location><windSpeed mps="3"/></location></time>',
      '<time datatype="forecast" from="2026-12-10T12:00:00Z" to="2026-12-10T18:00:00Z"><location><symbol id="Sun"/></location></time>'
    );
    expect(parseForecast(xml)).toEqual([]);
  });

  it('returns nothing for something that is not a forecast', () => {
    expect(parseForecast('<html>503</html>')).toEqual([]);
  });

  it('keeps the earliest hours when the XML lists them out of order', () => {
    const xml = forecastXml(
      hourXml('2026-12-08T14:00:00Z', 'Rain', 3),
      hourXml('2026-12-08T12:00:00Z', 'Sun', 3)
    );
    expect(parseForecast(xml, 1)).toEqual([
      { time: '2026-12-08T12:00:00Z', condition: 'clear', wind: 'calm' },
    ]);
  });

  it('returns nothing for a limit of 0', () => {
    expect(parseForecast(forecastXml(hourXml('2026-12-08T12:00:00Z', 'Sun', 3)), 0)).toEqual([]);
  });

  it('stops at the limit', () => {
    const hours = Array.from({ length: 20 }, (_, i) =>
      hourXml(new Date(Date.UTC(2026, 11, 8, i)).toISOString().replace('.000', ''), 'Cloud', 3)
    );
    expect(parseForecast(forecastXml(...hours), 6)).toHaveLength(6);
  });
});

describe('hourAt', () => {
  const hours: ForecastHour[] = [
    { time: '2026-12-08T12:00:00Z', condition: 'overcast', wind: 'breezy' },
    { time: '2026-12-08T13:00:00Z', condition: 'rain', wind: 'windy' },
  ];

  it('finds the hour that covers the moment', () => {
    expect(hourAt(hours, '2026-12-08T13:59:00Z')?.condition).toBe('rain');
  });

  it('returns undefined once the forecast has run out', () => {
    expect(hourAt(hours, '2026-12-08T14:00:00Z')).toBeUndefined();
  });
});

describe('isForecastHour', () => {
  it('accepts a well-formed hour and rejects unknown values', () => {
    const time = '2026-12-08T12:00:00Z';
    expect(isForecastHour({ time, condition: 'fog', wind: 'calm' })).toBe(true);
    expect(isForecastHour({ time, condition: 'hail', wind: 'calm' })).toBe(false);
    expect(isForecastHour({ time: 'x', condition: 'fog', wind: 'calm' })).toBe(false);
    expect(isForecastHour('fog')).toBe(false);
  });
});

describe('readHours', () => {
  it('keeps well-formed hours from a response body', () => {
    const hour = { time: '2026-12-08T12:00:00Z', condition: 'rain', wind: 'windy' };
    const body = { hours: [hour, { ...hour, time: 'x' }, { time: 1 }] };
    expect(readHours(body)).toEqual([hour]);
    expect(readHours({ hours: 'nope' })).toEqual([]);
  });
});
