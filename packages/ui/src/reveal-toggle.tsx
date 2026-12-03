import { Button, type ButtonSize } from './button.js';
import { HiddenSuffix } from './hidden-suffix.js';

export interface RevealToggleProps {
  /** What the toggle reveals, added after the visible text as hidden text. */
  label: string;
  revealLabel: string;
  isRevealed: boolean;
  onToggle: () => void;
  controls?: string | undefined;
  size?: ButtonSize | undefined;
}

/** A toggle button that shows or hides a secret. Its name stays fixed; `aria-pressed` changes. */
export function RevealToggle({
  label,
  revealLabel,
  isRevealed,
  onToggle,
  controls,
  size,
}: RevealToggleProps) {
  return (
    <Button
      variant="secondary"
      size={size}
      aria-pressed={isRevealed}
      aria-controls={controls}
      onClick={onToggle}
    >
      {revealLabel}
      <HiddenSuffix text={label} />
    </Button>
  );
}
