import { useState } from 'react';

/**
 * State a parent may own. When `value` is defined the parent owns it and the setter only reports
 * the change. When it is undefined the component keeps its own copy, starting at `defaultValue`.
 */
export function useControllableState<T>(
  value: T | undefined,
  defaultValue: T,
  onChange: ((next: T) => void) | undefined
): [T, (next: T) => void] {
  const [ownValue, setOwnValue] = useState(defaultValue);
  const isControlled = value !== undefined;

  function setValue(next: T) {
    if (!isControlled) {
      setOwnValue(next);
    }
    onChange?.(next);
  }

  return [isControlled ? value : ownValue, setValue];
}
