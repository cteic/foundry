import { useState } from 'react';

export function Clean({ initial }) {
  const [count, setCount] = useState(initial);
  return (
    <button
      type="button"
      onClick={() => {
        setCount(count + 1);
      }}
    >
      {count}
    </button>
  );
}
