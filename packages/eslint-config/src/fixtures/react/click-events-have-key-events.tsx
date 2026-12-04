export function Tab({ onSelect }: { onSelect: () => void }) {
  return (
    <div role="tab" aria-selected="true" tabIndex={0} onClick={onSelect}>
      Overview
    </div>
  );
}
