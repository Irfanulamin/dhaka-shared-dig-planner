"use client";
import { useEffect, useState } from "react";

/** For content that changes in place. The old value stays while it fades out (`on` is false), then the new one fades in. Several quick changes become one. */
export function useFade<T>(value: T, ms = 170) {
  const [shown, setShown] = useState(value);
  useEffect(() => { const wait = setTimeout(() => setShown(value), ms); return () => clearTimeout(wait); }, [value, ms]);
  const on = Object.is(shown, value);
  return { shown, on, fade: `transition-opacity ease-out ${on ? "opacity-100 duration-450" : "opacity-0 duration-170"}` };
}
