"use client";
import { useState } from "react";

/** One countdown digit. When it changes, the old digit slides up and out while
 *  the new one slides in from below. Unchanged digits don't move. */
export function RollDigit({ value }: { value: string }) {
  const [cur, setCur] = useState(value);
  const [prev, setPrev] = useState<string | null>(null);
  if (value !== cur) {
    setPrev(cur);
    setCur(value);
  }
  return (
    <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden [mask-image:linear-gradient(transparent,#000_18%,#000_82%,transparent)]">
      {prev !== null && (
        <span key={`out-${prev}-${cur}`} className="roll-out absolute inset-0 text-center" aria-hidden>
          {prev}
        </span>
      )}
      <span key={`in-${cur}`} className={prev !== null ? "roll-in absolute inset-0 text-center" : "absolute inset-0 text-center"}>
        {cur}
      </span>
    </span>
  );
}
