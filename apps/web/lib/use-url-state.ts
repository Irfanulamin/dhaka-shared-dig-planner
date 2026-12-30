"use client";
import { useSearchParams } from "next/navigation";
import { useCallback } from "react";

/** Search, filters, page and the open row live in the address, so back and reload keep them. */
export function useUrlState(): [URLSearchParams, (change: Record<string, string | null>, push?: boolean) => void] {
  const params = useSearchParams();
  const change = useCallback((values: Record<string, string | null>, push = false) => {
    const next = new URLSearchParams(window.location.search);
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    const url = next.size ? `?${next}` : window.location.pathname;
    window.history[push ? "pushState" : "replaceState"](null, "", url);
  }, []);
  return [params, change];
}
