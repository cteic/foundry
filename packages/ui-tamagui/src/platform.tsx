import { isWeb } from '@tamagui/core';
import { createContext, use, useState, type ReactNode } from 'react';

import { VisuallyHidden } from './visually-hidden.js';

export type Announce = (message: string) => void;
export type CopyText = (text: string) => Promise<void>;
/** Opens a destination on native. It gets the `href` of the link or item that was pressed. */
export type OpenLink = (href: string) => void;

export interface SelectOption {
  value: string;
  label: string;
}

export interface PickOptionRequest {
  /** The field label, for the picker's title. */
  title: string;
  options: readonly SelectOption[];
  /** The value selected now, if any. */
  value: string | undefined;
}

/** Shows a native picker and resolves to the chosen value, or undefined when the person cancels. */
export type PickOption = (request: PickOptionRequest) => Promise<string | undefined>;

const AnnouncerContext = createContext<Announce | undefined>(undefined);
const CopyTextContext = createContext<CopyText | undefined>(undefined);
const PickOptionContext = createContext<PickOption | undefined>(undefined);
const OpenLinkContext = createContext<OpenLink | undefined>(undefined);

interface Announcement {
  message: string;
  count: number;
}

export interface PlatformProviderProps {
  children?: ReactNode;
  /**
   * Speaks a message on native, where iOS has no live regions. Pass
   * `AccessibilityInfo.announceForAccessibility` from React Native. The web needs nothing.
   */
  announce?: Announce | undefined;
  /** Writes text to the clipboard on native, for example `Clipboard.setStringAsync` from Expo. */
  copyText?: CopyText | undefined;
  /**
   * Shows a native picker for a select field on native, for example `ActionSheetIOS` from React
   * Native on iOS. Without one, a select field opens a list of options under itself. The web
   * always uses the browser's own select.
   */
  pickOption?: PickOption | undefined;
  /**
   * Opens the `href` of a pressed link on native, where nothing follows an `href`. Pass a function
   * that calls `Linking.openURL` from React Native, or the app router's `push`. The web needs
   * nothing: the browser follows the anchor.
   */
  openLink?: OpenLink | undefined;
}

/**
 * Gives components the two things each platform does differently: speaking a status message and
 * writing to the clipboard. On the web it renders one polite live region for every component
 * inside it, so a page with many copy buttons has one region, not one per button.
 */
export function PlatformProvider({
  children,
  announce,
  copyText,
  pickOption,
  openLink,
}: PlatformProviderProps) {
  const [announcement, setAnnouncement] = useState<Announcement>({ message: '', count: 0 });

  function announceOnWeb(message: string) {
    setAnnouncement((previous) => ({ message, count: previous.count + 1 }));
  }

  return (
    <AnnouncerContext value={isWeb ? announceOnWeb : announce}>
      <CopyTextContext value={copyText}>
        <PickOptionContext value={pickOption}>
          <OpenLinkContext value={openLink}>{children}</OpenLinkContext>
        </PickOptionContext>
        {isWeb && (
          <VisuallyHidden role="status" aria-live="polite" aria-atomic>
            {/* A new key replaces the node, so the same message twice is announced twice. */}
            <VisuallyHidden key={announcement.count}>{announcement.message}</VisuallyHidden>
          </VisuallyHidden>
        )}
      </CopyTextContext>
    </AnnouncerContext>
  );
}

/** The shared announcer from the nearest `PlatformProvider`, or undefined outside one. */
export function useAnnouncer(): Announce | undefined {
  return use(AnnouncerContext);
}

async function writeWithClipboardApi(text: string): Promise<void> {
  // Undefined on native, and on a web page served over plain HTTP. The call then throws.
  await globalThis.navigator.clipboard.writeText(text);
}

/** The clipboard writer from the nearest `PlatformProvider`, or the browser Clipboard API. */
export function useCopyText(): CopyText {
  return use(CopyTextContext) ?? writeWithClipboardApi;
}

/** The native picker from the nearest `PlatformProvider`, or undefined when the app gives none. */
export function usePickOption(): PickOption | undefined {
  return use(PickOptionContext);
}

/** The link opener from the nearest `PlatformProvider`, or undefined when the app gives none. */
export function useOpenLink(): OpenLink | undefined {
  return use(OpenLinkContext);
}
