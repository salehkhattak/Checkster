"use client";

import { MapPin } from "lucide-react";
import { useEffect, useRef } from "react";
import { useLang } from "@/lib/i18n";
import { useMyLocation } from "@/lib/use-location";
import type { LatLng } from "@/lib/geo";

// "Share my location" button for kaarigars. The position is read only when
// they tap, and shown to homeowners as an area (~1 km) until a job is accepted.
export function ShareLocation({ onChange }: { onChange: (p: LatLng | null) => void }) {
  const { t } = useLang();
  const { pos, state, ask } = useMyLocation();

  const cb = useRef(onChange);
  cb.current = onChange;
  useEffect(() => {
    if (pos) cb.current(pos);
  }, [pos]);

  return (
    <div className="rounded-2xl border-2 border-line p-3 space-y-1">
      <button
        type="button"
        onClick={ask}
        disabled={state === "asking"}
        className="inline-flex items-center gap-2 rounded-xl border-2 border-ink bg-white px-3 py-2 text-sm font-black text-ink disabled:opacity-50"
      >
        <MapPin className="h-4 w-4" />
        {state === "granted"
          ? t({ en: "Location saved", ur: "لوکیشن محفوظ ہو گئی" })
          : t({ en: "Share my location", ur: "میری لوکیشن شیئر کریں" })}
      </button>
      <p className="text-xs font-bold text-ink-soft">
        {state === "denied"
          ? t({ en: "Location was blocked. Your area will be used instead.", ur: "لوکیشن بند ہے۔ آپ کا علاقہ استعمال ہو گا۔" })
          : state === "unavailable"
            ? t({ en: "This device cannot share location. Your area will be used instead.", ur: "یہ ڈیوائس لوکیشن شیئر نہیں کر سکتی۔ آپ کا علاقہ استعمال ہو گا۔" })
            : t({
                en: "Customers see only your area (about 1 km). Your exact spot is shared only after you accept a job.",
                ur: "گاہک صرف آپ کا علاقہ (تقریباً 1 کلومیٹر) دیکھتے ہیں۔ درست جگہ کام قبول کرنے کے بعد ہی بتائی جاتی ہے۔",
              })}
      </p>
    </div>
  );
}
