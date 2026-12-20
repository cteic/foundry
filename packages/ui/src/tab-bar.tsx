import type { ComponentPropsWithRef, ReactNode } from 'react';

import { joinDefined } from './lib/join-defined.js';

export interface TabBarProps extends Omit<ComponentPropsWithRef<'nav'>, 'aria-label'> {
  /** Names the navigation for a screen reader, such as "Main". */
  'aria-label': string;
}

/** Bottom navigation for two to five destinations. Its children are `TabBarItem`s. */
export function TabBar({ className, children, ...rest }: TabBarProps) {
  const classes = joinDefined(['cteic-tab-bar', className]);
  return (
    <nav className={classes} {...rest}>
      <ul className="cteic-tab-bar__list">{children}</ul>
    </nav>
  );
}

interface TabBarItemOwnProps {
  /** Decorative: it is hidden from screen readers, and the label names the item. */
  icon?: ReactNode;
  label: string;
  /** Marks the destination the reader is on. */
  isActive?: boolean | undefined;
}

export interface TabBarLinkItemProps
  extends
    TabBarItemOwnProps,
    Omit<ComponentPropsWithRef<'a'>, 'children' | 'href' | 'aria-current'> {
  /** With an `href` the item is a link. */
  href: string;
}

export interface TabBarButtonItemProps
  extends
    TabBarItemOwnProps,
    Omit<ComponentPropsWithRef<'button'>, 'children' | 'type' | 'aria-current'> {
  href?: undefined;
}

export type TabBarItemProps = TabBarLinkItemProps | TabBarButtonItemProps;

type TabBarItemFaceProps = Pick<TabBarItemOwnProps, 'icon' | 'label'>;

function TabBarItemFace({ icon, label }: TabBarItemFaceProps) {
  return (
    <>
      <span className="cteic-tab-bar__icon" aria-hidden="true">
        {icon}
      </span>
      <span className="cteic-tab-bar__label">{label}</span>
    </>
  );
}

export function TabBarItem({ icon, label, isActive = false, className, ...rest }: TabBarItemProps) {
  const classes = joinDefined(['cteic-tab-bar__item', className]);
  const current = isActive ? 'page' : undefined;
  if (rest.href !== undefined) {
    return (
      <li className="cteic-tab-bar__slot">
        <a className={classes} {...rest} aria-current={current}>
          <TabBarItemFace icon={icon} label={label} />
        </a>
      </li>
    );
  }
  return (
    <li className="cteic-tab-bar__slot">
      <button type="button" className={classes} {...rest} aria-current={current}>
        <TabBarItemFace icon={icon} label={label} />
      </button>
    </li>
  );
}
