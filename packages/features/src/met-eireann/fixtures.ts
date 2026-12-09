/** One hour of a point forecast: the instant with the wind, then the hour from it with the symbol. */
export function hourXml(from: string, symbol: string | undefined, speed: number): string {
  const to = new Date(Date.parse(from) + 3_600_000).toISOString().replace('.000', '');
  const instant = `<time datatype="forecast" from="${from}" to="${from}"><location><windSpeed id="ff" mps="${String(speed)}" beaufort="3"/><cloudiness id="NN" percent="100.0"/></location></time>`;
  const symbolXml = symbol === undefined ? '' : `<symbol id="${symbol}" number="4"/>`;
  const interval = `<time datatype="forecast" from="${from}" to="${to}"><location><precipitation unit="mm" value="0.0"/>${symbolXml}</location></time>`;
  return instant + interval;
}

export function forecastXml(...hours: string[]): string {
  return `<weatherdata><product class="pointData">${hours.join('')}</product></weatherdata>`;
}

export const CAP = `<?xml version="1.0" encoding="utf-8" standalone="yes"?>
<alert xmlns="urn:oasis:names:tc:emergency:cap:1.2">
  <identifier>2.49.0.1.372.0.261208113754.0d71</identifier>
  <sender>forecasts@met.ie</sender>
  <sent>2026-12-08T11:37:54+00:00</sent>
  <status>Actual</status>
  <msgType>Update</msgType>
  <info>
    <event>Small Craft</event>
    <severity>Moderate</severity>
    <certainty>Likely</certainty>
    <onset>2026-12-08T10:00:00+00:00</onset>
    <expires>2026-12-09T06:00:00+00:00</expires>
    <headline>Small Craft warning from Slyne Head to Fair Head to Wicklow Head</headline>
    <description>&lt;p&gt;Southwest winds veering west will reach force 6 or higher at times.&lt;/p&gt;</description>
    <parameter>
      <valueName>awareness_level</valueName>
      <value>2; yellow; Moderate</value>
    </parameter>
    <area>
      <areaDesc>From Slyne Head to Fair Head to Wicklow Head</areaDesc>
    </area>
  </info>
</alert>`;

export function rssWith(...links: string[]): string {
  const items = links.map((link) => `<item><link>${link}</link></item>`).join('');
  return `<rss><channel><link>https://www.met.ie</link>${items}</channel></rss>`;
}
