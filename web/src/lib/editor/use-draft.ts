"use client";
import { useCallback, useEffect, useState } from "react";
import { useDrafts } from "./store";

/** An autosaved text: debounced while typing, at once on `flush()` and when the page goes away. */
export function useDraft(id: string, initial: string) {
  const saved = useDrafts((s) => s.drafts[id]) ?? initial;
  const save = useDrafts((s) => s.save);
  const discard = useDrafts((s) => s.discard);
  const [value, setValue] = useState(saved);

  const flush = useCallback(() => {
    if (value === saved) return;
    if (value === initial) discard(id);
    else save(id, value);
  }, [id, initial, saved, value, save, discard]);

  useEffect(() => {
    if (value === saved) return;
    const t = setTimeout(flush, 400);
    window.addEventListener("pagehide", flush);
    return () => {
      clearTimeout(t);
      window.removeEventListener("pagehide", flush);
    };
  }, [value, saved, flush]);

  const reset = useCallback(() => {
    setValue(initial);
    discard(id);
  }, [id, initial, discard]);

  return { value, setValue, flush, reset };
}
