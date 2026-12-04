export function Card({ onOpen }: { onOpen: () => void }) {
  return (
    <div onClick={onOpen} onKeyDown={onOpen}>
      Open
    </div>
  );
}
