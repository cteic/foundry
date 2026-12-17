/**
 * A small stand-in for the Figma plugin API, enough to run the plugin's build code in a test.
 * It copies the rules real Figma enforces that are easy to break: text needs its font loaded,
 * FILL sizing needs an auto-layout parent, a variant name must read `property=value`, and a text
 * property reference must name a property the component has.
 */

let nextId = 0;
const newId = (prefix: string) => {
  nextId += 1;
  return `${prefix}:${String(nextId)}`;
};

export class FakeVariable {
  readonly id = newId('var');
  readonly values = new Map<string, unknown>();
  readonly codeSyntax: Record<string, string> = {};
  scopes: string[] = ['ALL_SCOPES'];

  constructor(
    public name: string,
    public variableCollectionId: string,
    public resolvedType: string
  ) {}

  setValueForMode(modeId: string, value: unknown) {
    this.values.set(modeId, value);
  }

  setVariableCodeSyntax(platform: string, value: string) {
    this.codeSyntax[platform] = value;
  }
}

export class FakeCollection {
  readonly id = newId('collection');
  readonly defaultModeId = 'mode:1';
  hiddenFromPublishing = false;

  constructor(public name: string) {}
}

export class FakeNode {
  readonly id = newId('node');
  name = '';
  parent: FakeNode | null = null;
  children: FakeNode[] = [];
  layoutMode = 'NONE';
  layoutWrap = 'NO_WRAP';
  width = 100;
  height = 100;
  x = 0;
  description = '';
  bound: Record<string, string> = {};
  properties: Record<string, string> = {};
  componentPropertyReferences: Record<string, string> = {};
  fills: unknown[] = [];
  fontName: { family: string; style: string } | null = null;
  readonly pluginData = new Map<string, string>();
  #characters = '';
  #sizing = 'HUG';
  #counterSpacing = 0;

  constructor(
    public type: string,
    private readonly world: FakeFigma
  ) {}

  get characters() {
    return this.#characters;
  }

  set characters(value: string) {
    const font = this.fontName;
    if (font === null || !this.world.loadedFonts.has(`${font.family}/${font.style}`)) {
      throw new Error('Cannot write to node with unloaded font');
    }
    this.#characters = value;
  }

  get layoutSizingHorizontal() {
    return this.#sizing;
  }

  set layoutSizingHorizontal(value: string) {
    if (value === 'FILL' && (this.parent === null || this.parent.layoutMode === 'NONE')) {
      throw new Error('FILL can only be set on children of auto-layout frames');
    }
    this.#sizing = value;
  }

  get counterAxisSpacing() {
    return this.#counterSpacing;
  }

  set counterAxisSpacing(value: number) {
    if (this.layoutWrap !== 'WRAP') {
      throw new Error('counterAxisSpacing needs layoutWrap WRAP');
    }
    this.#counterSpacing = value;
  }

  setBoundVariable(field: string, variable: FakeVariable) {
    if (!this.world.variables.includes(variable)) {
      throw new Error(`Unknown variable bound to ${field}`);
    }
    this.bound[field] = variable.name;
  }

  appendChild(child: FakeNode) {
    child.parent?.children.splice(child.parent.children.indexOf(child), 1);
    child.parent = this;
    this.children.push(child);
  }

  resize(width: number, height: number) {
    this.width = width;
    this.height = height;
  }

  addComponentProperty(name: string, type: string, value: string) {
    const key = `${name}#${String(Object.keys(this.properties).length)}:0`;
    this.properties[key] = `${type}:${value}`;
    return key;
  }

  findChild(test: (node: FakeNode) => boolean) {
    return this.children.find(test) ?? null;
  }

  setPluginData(key: string, value: string) {
    this.pluginData.set(key, value);
  }

  getPluginData(key: string) {
    return this.pluginData.get(key) ?? '';
  }

  /** The page this node sits on, or null when it is not on one. */
  get page(): FakeNode | null {
    if (this.type === 'PAGE') {
      return this;
    }
    return this.parent?.page ?? null;
  }

  /** Every node under this one, depth first. */
  descendants(): FakeNode[] {
    return this.children.flatMap((child) => [child, ...child.descendants()]);
  }
}

export class FakeFigma {
  readonly loadedFonts = new Set<string>();
  readonly collections: FakeCollection[] = [];
  readonly variables: FakeVariable[] = [];
  readonly root: FakeNode;
  currentPage: FakeNode;
  /** Figma's free plan stops at three pages. */
  maxPages = 3;

  readonly variablesApi = {
    getLocalVariableCollectionsAsync: () => Promise.resolve([...this.collections]),
    getLocalVariablesAsync: () => Promise.resolve([...this.variables]),
    createVariableCollection: (name: string) => {
      const collection = new FakeCollection(name);
      this.collections.push(collection);
      return collection;
    },
    createVariable: (name: string, collection: FakeCollection, type: string) => {
      const variable = new FakeVariable(name, collection.id, type);
      this.variables.push(variable);
      return variable;
    },
    createVariableAlias: (variable: FakeVariable) => ({ type: 'VARIABLE_ALIAS', id: variable.id }),
    setBoundVariableForPaint: (paint: object, field: string, variable: FakeVariable) => ({
      ...paint,
      boundVariables: { [field]: { type: 'VARIABLE_ALIAS', id: variable.id } },
    }),
  };

  constructor() {
    this.root = new FakeNode('DOCUMENT', this);
    this.currentPage = this.createPage();
    this.currentPage.name = 'Page 1';
  }

  loadFontAsync = (font: { family: string; style: string }) => {
    this.loadedFonts.add(`${font.family}/${font.style}`);
    return Promise.resolve();
  };

  loadAllPagesAsync = () => Promise.resolve();

  createPage = () => {
    if (this.root.children.length >= this.maxPages) {
      throw new Error('The Starter plan allows only 3 pages');
    }
    const page = new FakeNode('PAGE', this);
    this.root.appendChild(page);
    return page;
  };

  createFrame = () => this.orphan('FRAME');
  createComponent = () => this.orphan('COMPONENT');
  createText = () => this.orphan('TEXT');

  combineAsVariants = (components: FakeNode[], parent: FakeNode) => {
    for (const component of components) {
      if (component.type !== 'COMPONENT' || !/^\w+=[\w-]+(, \w+=[\w-]+)*$/.test(component.name)) {
        throw new Error(`Cannot combine "${component.name}" as a variant`);
      }
      if (component.page !== parent.page) {
        throw new Error(
          'in combineAsVariants: Grouped nodes must be in the same page as the parent'
        );
      }
    }
    const set = new FakeNode('COMPONENT_SET', this);
    for (const component of components) {
      set.appendChild(component);
    }
    parent.appendChild(set);
    return set;
  };

  private orphan(type: string) {
    const node = new FakeNode(type, this);
    this.currentPage.appendChild(node);
    return node;
  }
}

/** Puts a fresh fake at `globalThis.figma` and returns it. */
export function installFakeFigma(): FakeFigma {
  const fake = new FakeFigma();
  const api = {
    variables: fake.variablesApi,
    root: fake.root,
    get currentPage() {
      return fake.currentPage;
    },
    loadFontAsync: fake.loadFontAsync,
    loadAllPagesAsync: fake.loadAllPagesAsync,
    createPage: fake.createPage,
    createFrame: fake.createFrame,
    createComponent: fake.createComponent,
    createText: fake.createText,
    combineAsVariants: fake.combineAsVariants,
  };
  Reflect.set(globalThis, 'figma', api);
  return fake;
}

/** Checks that every text property a component references exists on its owner. */
export function brokenReferences(owner: FakeNode): string[] {
  return owner
    .descendants()
    .flatMap((node) => Object.values(node.componentPropertyReferences))
    .filter((key) => !(key in owner.properties));
}
