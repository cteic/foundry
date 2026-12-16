import {
  hexToRgb,
  PALETTE_COLLECTION,
  ROLE_COLLECTION,
  type VariablePlan,
} from './variable-plan.ts';

interface Store {
  collections: { palette: VariableCollection; roles: VariableCollection };
  existing: Map<string, Variable>;
}

interface Wanted {
  collection: VariableCollection;
  name: string;
  type: VariableResolvedDataType;
}

async function findOrCreateCollection(name: string): Promise<VariableCollection> {
  const collections = await figma.variables.getLocalVariableCollectionsAsync();
  return (
    collections.find((collection) => collection.name === name) ??
    figma.variables.createVariableCollection(name)
  );
}

function upsert(store: Store, { collection, name, type }: Wanted): Variable {
  const key = `${collection.id}:${name}`;
  const found = store.existing.get(key);
  if (found?.resolvedType === type) {
    return found;
  }
  const created = figma.variables.createVariable(name, collection, type);
  store.existing.set(key, created);
  return created;
}

async function openStore(): Promise<Store> {
  const palette = await findOrCreateCollection(PALETTE_COLLECTION);
  const roles = await findOrCreateCollection(ROLE_COLLECTION);
  palette.hiddenFromPublishing = true;
  const variables = await figma.variables.getLocalVariablesAsync();
  const existing = new Map(
    variables.map((variable) => [`${variable.variableCollectionId}:${variable.name}`, variable])
  );
  return { collections: { palette, roles }, existing };
}

function writePalette(store: Store, plan: VariablePlan): Map<string, Variable> {
  const { palette } = store.collections;
  const written = new Map<string, Variable>();
  for (const { name, hex } of plan.palette) {
    const variable = upsert(store, { collection: palette, name, type: 'COLOR' });
    variable.setValueForMode(palette.defaultModeId, hexToRgb(hex));
    // An empty scope list keeps raw colours out of the fill pickers, so a designer picks a role.
    variable.scopes = [];
    written.set(name, variable);
  }
  return written;
}

function writeRoles(store: Store, plan: VariablePlan, palette: Map<string, Variable>) {
  const { roles } = store.collections;
  const written = new Map<string, Variable>();
  for (const { name, aliasOf, css } of plan.roles) {
    const target = palette.get(aliasOf);
    if (target === undefined) {
      throw new Error(`Palette has no ${aliasOf}`);
    }
    const variable = upsert(store, { collection: roles, name, type: 'COLOR' });
    variable.setValueForMode(roles.defaultModeId, figma.variables.createVariableAlias(target));
    variable.setVariableCodeSyntax('WEB', css);
    written.set(name, variable);
  }
  return written;
}

function writeNumbers(store: Store, plan: VariablePlan, written: Map<string, Variable>) {
  const { roles } = store.collections;
  for (const { name, value, scopes, css } of plan.numbers) {
    const variable = upsert(store, { collection: roles, name, type: 'FLOAT' });
    variable.setValueForMode(roles.defaultModeId, value);
    variable.scopes = [...scopes];
    variable.setVariableCodeSyntax('WEB', css);
    written.set(name, variable);
  }
}

/**
 * Writes the plan into the file's local variables, updating any that exist by name. Running it
 * again with another theme only re-points the role aliases. Returns the role and size variables
 * by name, for binding components.
 */
export async function applyVariables(plan: VariablePlan): Promise<Map<string, Variable>> {
  const store = await openStore();
  const palette = writePalette(store, plan);
  const written = writeRoles(store, plan, palette);
  writeNumbers(store, plan, written);
  return written;
}
