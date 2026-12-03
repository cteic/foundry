'use client';

import { createContext, use, useState, type ReactNode } from 'react';

/** Reads a message aloud through the shared live region. */
export type Announce = (message: string) => void;

const AnnouncerContext = createContext<Announce | undefined>(undefined);

interface Announcement {
  message: string;
  count: number;
}

export interface AnnouncerProviderProps {
  children?: ReactNode;
}

/**
 * Renders one polite live region for every component inside it, so a page with many copy buttons
 * has one region instead of one per button.
 */
export function AnnouncerProvider({ children }: AnnouncerProviderProps) {
  const [announcement, setAnnouncement] = useState<Announcement>({ message: '', count: 0 });

  function announce(message: string) {
    setAnnouncement((previous) => ({ message, count: previous.count + 1 }));
  }

  return (
    <AnnouncerContext value={announce}>
      {children}
      <span className="cteic-visually-hidden" role="status" aria-live="polite" aria-atomic="true">
        {/* A new key replaces the node, so the same message twice is announced twice. */}
        <span key={announcement.count}>{announcement.message}</span>
      </span>
    </AnnouncerContext>
  );
}

/**
 * The shared announcer from the nearest `AnnouncerProvider`, or undefined outside one. Call it from
 * an event handler with a short message, such as `announce('Saved')`.
 */
export function useAnnouncer(): Announce | undefined {
  return use(AnnouncerContext);
}
