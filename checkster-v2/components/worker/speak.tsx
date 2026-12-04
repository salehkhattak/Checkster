"use client";

import { useEffect, useState } from "react";
import { Square, Volume2 } from "lucide-react";
import { useLang } from "@/lib/i18n";

/** Reads text aloud with the browser's built-in speech (no network). Hidden if unsupported. */
export function SpeakButton({ text, className = "" }: { text: string; className?: string }) {
  const { t, isUrdu } = useLang();
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  useEffect(() => {
    setSupported(typeof window !== "undefined" && "speechSynthesis" in window);
    return () => {
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    };
  }, []);

  if (!supported) return null;

  const toggle = () => {
    const synth = window.speechSynthesis;
    synth.cancel();
    if (speaking) {
      setSpeaking(false);
      return;
    }
    const u = new SpeechSynthesisUtterance(text);
    u.lang = isUrdu ? "ur-PK" : "en-IN";
    u.rate = 0.95;
    u.onend = () => setSpeaking(false);
    u.onerror = () => setSpeaking(false);
    setSpeaking(true);
    synth.speak(u);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={speaking}
      className={`min-h-12 px-4 rounded-2xl border-2 border-ink bg-white hover:bg-sand font-extrabold text-ink inline-flex items-center justify-center gap-2 ${className}`}
    >
      {speaking ? <Square className="h-4 w-4" /> : <Volume2 className="h-5 w-5" />}
      {speaking ? t({ en: "Stop", ur: "روکیں" }) : t({ en: "Listen", ur: "سنیں" })}
    </button>
  );
}
