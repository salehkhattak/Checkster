"use client";

import { AlertTriangle, BadgeCheck, Sparkles } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { WAGE_WARNING, type RankedOffer } from "@/lib/agent";
import { SpeakButton } from "@/components/worker/speak";
import { Card, CardTitle } from "./shell";

/** "The agent recommends" card. Advice only — choosing still goes through the approval gate. */
export function AgentRecommendsCard({ top, total, busy, onChoose }: { top: RankedOffer; total: number; busy?: boolean; onChoose: () => void }) {
  const { t, money } = useLang();
  const c = top.offer.contractor;
  const spoken = [
    t({ en: `The agent recommends ${c.business_name} for ${money(top.offer.price)}`, ur: `ایجنٹ ${c.business_name} کو ${money(top.offer.price)} میں تجویز کرتا ہے` }),
    ...top.reasons.map(t),
    top.belowOfficialWage ? t(WAGE_WARNING) : "",
  ].filter(Boolean).join(". ");

  return (
    <Card className="border-2 border-ink shadow-[0_5px_0_0_var(--ink)]">
      <CardTitle sub={t({ en: `Picked from ${total} offer${total === 1 ? "" : "s"}. You can still choose anyone below.`, ur: `${total} پیشکشوں میں سے چنا گیا۔ آپ نیچے سے کسی کو بھی چن سکتے ہیں۔` })}>
        <span className="inline-flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-sun" /> {t({ en: "The agent recommends", ur: "ایجنٹ کی تجویز" })}
        </span>
      </CardTitle>

      <div className="flex items-start justify-between gap-3">
        <p className="font-black text-ink text-lg flex flex-wrap items-center gap-2">
          {c.business_name}
          {c.listing_status === "checkster_verified" && <BadgeCheck className="h-5 w-5 text-leaf" />}
        </p>
        <p className="text-xl font-black latin text-ink shrink-0">{money(top.offer.price)}</p>
      </div>

      <ul className="mt-2 space-y-1 ps-5 list-disc text-[15px] font-semibold text-ink">
        {top.reasons.map((r, i) => (
          <li key={i}>{t(r)}</li>
        ))}
      </ul>

      {top.belowOfficialWage && (
        <p className="mt-3 rounded-2xl bg-danger-soft text-danger p-3 text-sm font-bold flex items-start gap-2">
          <AlertTriangle className="h-5 w-5 shrink-0" /> {t(WAGE_WARNING)}
        </p>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <SpeakButton text={spoken} />
        <button
          type="button"
          disabled={busy}
          onClick={onChoose}
          className="flex-1 min-w-[11rem] min-h-12 px-5 rounded-2xl bg-leaf hover:brightness-95 text-white font-black text-base sm:text-lg"
        >
          {t({ en: "Choose this kaarigar", ur: "یہ کاریگر چنیں" })}
        </button>
      </div>

      <p className="mt-3 text-xs font-bold text-ink-soft">
        {t({ en: "Worked out by simple rules, not AI.", ur: "یہ سادہ اصولوں سے نکالا گیا ہے، AI سے نہیں۔" })}
      </p>
    </Card>
  );
}
