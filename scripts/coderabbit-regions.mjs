export const BEGIN = '# BEGIN repo-specific';
export const END = '# END repo-specific';

// A marker with no name, such as `# BEGIN repo-specific (extra ...)`, is the
// original single region, which held extra path_instructions items.
export const LEGACY_REGION = 'path_instructions';

const NAME = /^[a-z_]+/;

function markerName(rest) {
  const match = rest.trim().match(NAME);
  return match ? match[0] : LEGACY_REGION;
}

export function parseRegions(lines) {
  const regions = [];
  let open = null;
  lines.forEach((line, index) => {
    const trimmed = line.trim();
    if (trimmed.startsWith(BEGIN)) {
      if (open) {
        throw new Error(
          `"${BEGIN} ${open.name}" at line ${open.begin + 1} has no matching "${END}"`
        );
      }
      open = { name: markerName(trimmed.slice(BEGIN.length)), begin: index };
      return;
    }
    if (!trimmed.startsWith(END)) return;
    if (!open) throw new Error(`"${END}" at line ${index + 1} has no matching "${BEGIN}"`);
    const rest = trimmed.slice(END.length);
    const name = rest.trim() === '' ? open.name : markerName(rest);
    if (name !== open.name) {
      throw new Error(`"${END} ${name}" at line ${index + 1} closes region "${open.name}"`);
    }
    if (regions.some((region) => region.name === name)) {
      throw new Error(`region "${name}" appears twice`);
    }
    regions.push({ name, begin: open.begin, end: index });
    open = null;
  });
  if (open) {
    throw new Error(`"${BEGIN} ${open.name}" at line ${open.begin + 1} has no matching "${END}"`);
  }
  return regions;
}
