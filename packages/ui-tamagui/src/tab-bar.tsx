import { isWeb, styled, Text, View, type GetProps } from '@tamagui/core';
import type { ReactNode } from 'react';

import { useOpenLink } from './platform.js';

/** `safe` keeps the bar clear of the home indicator at the bottom of a phone screen. */
const TabBarFrame = styled(View, {
  name: 'TabBar',
  render: 'nav',
  role: 'navigation',
  backgroundColor: 'surface',
  borderTopWidth: 1,
  borderColor: 'border',
  paddingBottom: 'safe',
});

const TabBarList = styled(View, {
  name: 'TabBarList',
  render: 'ul',
  role: 'list',
  flexDirection: 'row',
  margin: 0,
  padding: 0,
});

/** Every slot takes an equal share of the bar, however long its label is. */
const TabBarSlot = styled(View, {
  name: 'TabBarSlot',
  render: 'li',
  role: 'listitem',
  flex: 1,
  flexBasis: 0,
  minWidth: 0,
});

const TabBarItemFrame = styled(View, {
  name: 'TabBarItem',
  group: 'tabBarItem',
  flex: 1,
  alignItems: 'center',
  justifyContent: 'center',
  gap: 2,
  minWidth: 0,
  // 56 clears the 44 that WCAG gives as the larger target size.
  minHeight: 56,
  padding: 'xs',
  borderWidth: 0,
  backgroundColor: 'transparent',
  cursor: 'pointer',
  userSelect: 'none',
  textDecorationLine: 'none',
  outlineColor: { 'focus-visible': 'focus' },
  outlineWidth: { 'focus-visible': 2 },
  outlineStyle: { 'focus-visible': 'solid' },
  // The ring sits inside the item, so the edge of the screen does not clip it.
  outlineOffset: { 'focus-visible': -2 },
});

const itemColor = { default: 'textMuted', 'group-hover/tabBarItem': 'text' } as const;

const activeVariant = {
  isActive: {
    true: { color: 'accentText', fontWeight: '700' },
  },
} as const;

/** A text element on the web, so an icon drawn in `currentColor` takes the colour of the label. */
const WebTabBarIcon = styled(Text, {
  name: 'TabBarIcon',
  display: 'inline-flex',
  color: itemColor,
  variants: activeVariant,
});

/** Native has no `currentColor` and no element inside text, so the app colours its own icon. */
const NativeTabBarIcon = styled(View, {
  name: 'TabBarIcon',
  alignItems: 'center',
  justifyContent: 'center',
});

/** The active label is bold as well as coloured, so its state never rests on colour alone. */
const TabBarLabel = styled(Text, {
  name: 'TabBarLabel',
  fontFamily: 'body',
  fontSize: 'xs',
  textAlign: 'center',
  color: itemColor,
  variants: activeVariant,
});

export interface TabBarProps extends Omit<GetProps<typeof TabBarFrame>, 'children' | 'aria-label'> {
  /** Names the navigation for a screen reader, such as "Main". */
  'aria-label': string;
  /** `TabBarItem` elements. */
  children?: ReactNode;
}

/** Bottom navigation for two to five destinations. Its children are `TabBarItem`s. */
export function TabBar({ children, ...rest }: TabBarProps) {
  return (
    <TabBarFrame {...rest}>
      <TabBarList>{children}</TabBarList>
    </TabBarFrame>
  );
}

interface TabBarItemOwnProps {
  /** Decorative: it is hidden from screen readers, and the label names the item. */
  icon?: ReactNode;
  label: string;
  /** Marks the destination the reader is on. */
  isActive?: boolean | undefined;
}

type TabBarItemFrameProps = Omit<
  GetProps<typeof TabBarItemFrame>,
  'children' | 'render' | 'role' | 'aria-current' | 'aria-selected'
>;

export interface TabBarLinkItemProps extends TabBarItemOwnProps, TabBarItemFrameProps {
  /** With an `href` the item is a link. The web follows it. Native opens it with `openLink`. */
  href: string;
}

export interface TabBarButtonItemProps extends TabBarItemOwnProps, TabBarItemFrameProps {
  href?: undefined;
}

export type TabBarItemProps = TabBarLinkItemProps | TabBarButtonItemProps;

/**
 * The web element and its DOM attributes, which are spread, not typed. An anchor follows its
 * `href`. A button inside a form submits it unless told otherwise. Native ignores the element and
 * has neither attribute.
 */
function webElement(href: string | undefined): { render: 'a' | 'button'; attributes: object } {
  if (href === undefined) {
    return { render: 'button', attributes: { type: 'button' } };
  }
  return { render: 'a', attributes: { href } };
}

/**
 * The web marks the current page with `aria-current`. React Native has no such state, so a native
 * screen reader hears the item as selected.
 */
function currentAttributes(isActive: boolean): object {
  if (isWeb) {
    return isActive ? { 'aria-current': 'page' } : {};
  }
  return { 'aria-selected': isActive };
}

interface TabBarItemIconProps {
  icon: ReactNode;
  isActive: boolean;
}

function TabBarItemIcon({ icon, isActive }: TabBarItemIconProps) {
  if (!isWeb) {
    return <NativeTabBarIcon aria-hidden>{icon}</NativeTabBarIcon>;
  }
  return (
    <WebTabBarIcon aria-hidden isActive={isActive}>
      {icon}
    </WebTabBarIcon>
  );
}

/**
 * One destination. With an `href` it is a link, and without one it is a button that runs
 * `onPress`. React Native follows no `href`, so a press there hands it to `openLink` from
 * `PlatformProvider`. An item with its own `onPress` runs that, and nothing else, on native.
 */
export function TabBarItem({ icon, label, isActive = false, href, ...rest }: TabBarItemProps) {
  const { render, attributes } = webElement(href);
  const hasIcon = icon !== undefined && icon !== null;
  const openLink = useOpenLink();
  const shouldOpenOnNative =
    !isWeb && href !== undefined && rest.onPress === undefined && openLink !== undefined;
  const nativePress = shouldOpenOnNative
    ? {
        onPress: () => {
          openLink(href);
        },
      }
    : {};
  return (
    <TabBarSlot>
      <TabBarItemFrame
        render={render}
        role={href === undefined ? 'button' : 'link'}
        {...(isWeb ? attributes : {})}
        {...rest}
        {...nativePress}
        {...currentAttributes(isActive)}
      >
        {hasIcon ? <TabBarItemIcon icon={icon} isActive={isActive} /> : null}
        <TabBarLabel isActive={isActive}>{label}</TabBarLabel>
      </TabBarItemFrame>
    </TabBarSlot>
  );
}
