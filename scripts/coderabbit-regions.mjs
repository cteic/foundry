export const BEGIN = '# BEGIN repo-specific';
export const END = '# END repo-specific';

// A marker with no name, such as `# BEGIN repo-specific (extra ...)`, is the
// original single region, which held extra path_instructions items.
export const LEGACY_REGION = 'path_instructions';

const NAME = /^[a-z_][a-z0-9_]*/;

function isAnnotation(text) {
  if (!text.startsWith('(')) return false;
  let depth = 0;
  for (let index = 0; index < text.length; index += 1) {
    if (text[index] === '(') depth += 1;
    if (text[index] === ')') {
      depth -= 1;
      if (depth === 0) return index === text.length - 1;
    }
  }
  return false;
}

function markerName(rest, line) {
  if (rest !== '' && !/^\s/.test(rest)) {
    throw new Error(`invalid region marker at line ${line}: expected a space after the marker`);
  }
  const text = rest.trim();
  if (text === '') return '';
  const name = text.match(NAME)?.[0] ?? '';
  const annotation = text.slice(name.length).trimStart();
  if ((name && annotation === '') || isAnnotation(annotation)) return name;
  throw new Error(`invalid region marker at line ${line}: ${text}`);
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
      const explicitName = markerName(trimmed.slice(BEGIN.length), index + 1);
      open = { name: explicitName || LEGACY_REGION, explicitName, begin: index };
      return;
    }
    if (!trimmed.startsWith(END)) return;
    if (!open) throw new Error(`"${END}" at line ${index + 1} has no matching "${BEGIN}"`);
    const explicitName = markerName(trimmed.slice(END.length), index + 1);
    if (explicitName !== open.explicitName) {
      const marker = explicitName ? `${END} ${explicitName}` : END;
      throw new Error(`"${marker}" at line ${index + 1} closes region "${open.name}"`);
    }
    const name = open.name;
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
