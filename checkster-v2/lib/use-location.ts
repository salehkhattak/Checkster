"use client";

import { useCallback, useState } from "react";
import type { LatLng } from "./geo";

export type LocationState = "idle" | "asking" | "granted" | "denied" | "unavailable";

// Asks the phone/browser for the real position, only when the person taps.
// The position stays in the browser; it is never sent anywhere by this hook.
export function useMyLocation() {
  const [pos, setPos] = useState<LatLng | null>(null);
  const [state, setState] = useState<LocationState>("idle");

  const ask = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setState("unavailable");
      return;
    }
    setState("asking");
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setPos({ lat: p.coords.latitude, lng: p.coords.longitude });
        setState("granted");
      },
      () => setState("denied"),
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }, []);

  return { pos, state, ask };
}
