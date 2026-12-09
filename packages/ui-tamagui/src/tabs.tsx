import { styled, Text, View } from '@tamagui/core';
import {
  createContext,
  use,
  useEffect,
  useId,
  useReducer,
  type ActionDispatch,
  type KeyboardEvent,
  type ReactNode,
} from 'react';

import {
  nextTabIndex,
  panelId,
  tabEntries,
  tabId,
  tabStopValue,
  type TabEntryAction,
} from './lib/tabs.js';
import { useControllableState } from './lib/use-controllable-state.js';

const TabsFrame = styled(View, { name: 'Tabs', gap: 'md' });

/** Tabs wrap onto a new line on a narrow screen, so the page never scrolls sideways. */
const TabListFrame = styled(View, {
  name: 'TabList',
  role: 'tablist',
  flexDirection: 'row',
  flexWrap: 'wrap',
  gap: 'xs',
  borderBottomWidth: 1,
  borderColor: 'border',
});

const TabFrame = styled(View, {
  name: 'Tab',
  render: 'button',
  role: 'tab',
  minHeight: 'controlMd',
  paddingHorizontal: 'md',
  alignItems: 'center',
  justifyContent: 'center',
  backgroundColor: { default: 'transparent', hover: 'secondary' },
  borderWidth: 0,
  borderBottomWidth: 3,
  borderColor: 'transparent',
  cursor: 'pointer',
  userSelect: 'none',
  outlineColor: { 'focus-visible': 'focus' },
  outlineWidth: { 'focus-visible': 2 },
  outlineStyle: { 'focus-visible': 'solid' },
  outlineOffset: { 'focus-visible': 2 },

  variants: {
    isSelected: {
      true: { borderBottomColor: 'primary' },
    },
    disabled: {
      true: {
        cursor: 'not-allowed',
        backgroundColor: { default: 'transparent', hover: 'transparent' },
        borderWidth: 1,
        borderStyle: 'dashed',
        borderColor: 'borderStrong',
      },
    },
  } as const,
});

/** The chosen tab is bold as well as underlined, so its state never rests on colour alone. */
const TabLabel = styled(Text, {
  name: 'TabLabel',
  fontFamily: 'body',
  fontSize: 'md',
  color: 'text',

  variants: {
    isSelected: {
      true: { fontWeight: '600' },
    },
    disabled: {
      true: { color: 'textMuted' },
    },
  } as const,
});

const TabPanelFrame = styled(View, {
  name: 'TabPanel',
  role: 'tabpanel',
  gap: 'md',
  outlineColor: { 'focus-visible': 'focus' },
  outlineWidth: { 'focus-visible': 2 },
  outlineStyle: { 'focus-visible': 'solid' },
  outlineOffset: { 'focus-visible': 2 },

  variants: {
    isHidden: {
      true: { display: 'none' },
    },
  } as const,
});

/** Plain text in a panel, in the theme's text colour. A bare string would be black in dark mode. */
const TabPanelText = styled(Text, {
  name: 'TabPanelText',
  fontFamily: 'body',
  fontSize: 'md',
  color: 'text',
});

interface TabsContextValue {
  baseId: string;
  value: string | undefined;
  tabStop: string | undefined;
  select: (value: string) => void;
  updateTabs: ActionDispatch<[action: TabEntryAction]>;
}

const TabsContext = createContext<TabsContextValue | undefined>(undefined);

function useTabs(component: string): TabsContextValue {
  const tabs = use(TabsContext);
  if (tabs === undefined) {
    throw new Error(`${component} must be inside Tabs`);
  }
  return tabs;
}

export interface TabsProps {
  /** The chosen tab. Leave it undefined to let the tabs keep their own state. */
  value?: string | undefined;
  /** The tab chosen at first when `value` is undefined. */
  defaultValue?: string | undefined;
  onValueChange?: ((value: string) => void) | undefined;
  /** One `TabList`, then one `TabPanel` for each tab. */
  children: ReactNode;
}

/** The group a page shows one part of at a time. It links each tab to its panel. */
export function Tabs({ value, defaultValue, onValueChange, children }: TabsProps) {
  const baseId = useId();
  const [selected, setSelected] = useControllableState(value, defaultValue, (next) => {
    if (next !== undefined) {
      onValueChange?.(next);
    }
  });

  const [entries, updateTabs] = useReducer(tabEntries, []);

  return (
    <TabsContext
      value={{
        baseId,
        value: selected,
        tabStop: tabStopValue(selected, entries),
        select: setSelected,
        updateTabs,
      }}
    >
      <TabsFrame>{children}</TabsFrame>
    </TabsContext>
  );
}

export interface TabListProps {
  /** Names the set of tabs for screen readers, for example "Account sections". */
  label: string;
  /** `Tab` elements. */
  children: ReactNode;
}

/** Moves focus between the tabs with the arrow keys, Home and End. Focus on a tab chooses it. */
function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  const tabs = Array.from(event.currentTarget.querySelectorAll('[role="tab"]')).filter(
    (tab): tab is HTMLElement => tab instanceof HTMLElement && !tab.hasAttribute('disabled')
  );
  const next = nextTabIndex(
    event.key,
    tabs.findIndex((tab) => tab === event.target),
    tabs.length
  );
  if (next === undefined) {
    return;
  }
  event.preventDefault();
  tabs[next]?.focus();
}

/**
 * The row of tabs. On the web the arrow keys move between tabs and Home and End jump to the ends.
 * Tab leaves the row for the open panel, as the WAI-ARIA tabs pattern sets out.
 */
export function TabList({ label, children }: TabListProps) {
  useTabs('TabList');
  return (
    <TabListFrame aria-label={label} onKeyDown={moveFocus}>
      {children}
    </TabListFrame>
  );
}

/**
 * On the web a button inside a form submits it unless told otherwise. Native has no such attribute
 * and ignores it.
 */
const webButtonAttributes: object = { type: 'button' };

export interface TabProps {
  /** Matches the `value` of the panel this tab opens. */
  value: string;
  disabled?: boolean | undefined;
  /** The label. A string, so the same text reaches a screen reader on every platform. */
  children: string;
}

/**
 * One tab. Only the chosen tab is in the page's Tab order. Moving focus onto a tab chooses it, so
 * the arrow keys open each panel in turn.
 */
export function Tab({ value, disabled = false, children }: TabProps) {
  const tabs = useTabs('Tab');
  const isSelected = tabs.value === value;
  const isTabStop = tabs.tabStop === undefined || tabs.tabStop === value;
  const { updateTabs } = tabs;

  useEffect(() => {
    updateTabs({ type: 'add', value });
    return () => {
      updateTabs({ type: 'remove', value });
    };
  }, [updateTabs, value]);

  useEffect(() => {
    updateTabs({ type: 'disable', value, disabled });
  }, [updateTabs, value, disabled]);

  function choose() {
    if (!disabled && !isSelected) {
      tabs.select(value);
    }
  }

  return (
    <TabFrame
      {...webButtonAttributes}
      id={tabId(tabs.baseId, value)}
      aria-selected={isSelected}
      aria-controls={panelId(tabs.baseId, value)}
      aria-disabled={disabled}
      tabIndex={isTabStop ? 0 : -1}
      isSelected={isSelected}
      disabled={disabled}
      onPress={choose}
      onFocus={choose}
    >
      <TabLabel isSelected={isSelected} disabled={disabled}>
        {children}
      </TabLabel>
    </TabFrame>
  );
}

export interface TabPanelProps {
  /** Matches the `value` of the tab that opens this panel. */
  value: string;
  children?: ReactNode;
}

/** The content for one tab, named by that tab. Panels for other tabs stay hidden. */
export function TabPanel({ value, children }: TabPanelProps) {
  const tabs = useTabs('TabPanel');
  const isSelected = tabs.value === value;
  return (
    <TabPanelFrame
      id={panelId(tabs.baseId, value)}
      aria-labelledby={tabId(tabs.baseId, value)}
      tabIndex={0}
      isHidden={!isSelected}
    >
      {typeof children === 'string' ? <TabPanelText>{children}</TabPanelText> : children}
    </TabPanelFrame>
  );
}
