"use client";

import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, EyeOff, Loader2, Pencil, Share2, ShieldCheck } from "lucide-react";
import { useLang, type Tx } from "@/lib/i18n";
import { WAGE_WARNING, isBelowOfficialWage, moneyTx } from "@/lib/agent";
import { SpeakButton } from "@/components/worker/speak";

export interface ApprovalGateProps {
  title: Tx;
  will: Tx[];
  shared?: Tx[];
  notShared?: Tx[];
  warning?: Tx;
  approveLabel?: Tx;
  busy?: boolean;
  onApprove: () => void;
  onCancel: () => void;
}

function Section({ icon: Icon, label, items, tone }: { icon: typeof CheckCircle2; label: Tx; items: Tx[]; tone: string }) {
  const { t } = useLang();
  if (!items.length) return null;
  return (
    <div>
      <p className={`flex items-center gap-1.5 text-sm font-black ${tone}`}>
        <Icon className="h-4 w-4 shrink-0" /> {t(label)}
      </p>
      <ul className="mt-1 space-y-1 ps-6 list-disc text-[15px] font-semibold text-ink">
        {items.map((x, i) => (
          <li key={i}>{t(x)}</li>
        ))}
      </ul>
    </div>
  );
}

/** Nothing happens until she taps Approve. Shows what will happen and what is / isn't shared. */
export function ApprovalGate({ title, will, shared = [], notShared = [], warning, approveLabel, busy, onApprove, onCancel }: ApprovalGateProps) {
  const { t } = useLang();

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && !busy && onCancel();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [busy, onCancel]);

  const L = {
    will: { en: "What will happen", ur: "کیا ہوگا" },
    shared: { en: "Will be shared", ur: "یہ شیئر ہوگا" },
    notShared: { en: "Will NOT be shared", ur: "یہ شیئر نہیں ہوگا" },
  };
  const spoken = [
    t(title),
    warning ? t(warning) : "",
    t(L.will), ...will.map(t),
    shared.length ? t(L.shared) : "", ...shared.map(t),
    notShared.length ? t(L.notShared) : "", ...notShared.map(t),
  ].filter(Boolean).join(". ");

  return (
    <div className="fixed inset-0 z-50 bg-ink/60 grid place-items-end sm:place-items-center p-3" onClick={() => !busy && onCancel()}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="approval-gate-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl bg-white border-2 border-ink p-5 sm:p-6 space-y-4 shadow-[0_5px_0_0_var(--ink)]"
      >
        <h2 id="approval-gate-title" className="text-xl font-black text-ink ur-tight flex items-center gap-2">
          <ShieldCheck className="h-6 w-6 shrink-0 text-leaf" /> {t(title)}
        </h2>

        {warning && (
          <p className="rounded-2xl bg-danger-soft text-danger p-3 text-sm font-bold flex items-start gap-2">
            <AlertTriangle className="h-5 w-5 shrink-0" /> {t(warning)}
          </p>
        )}

        <Section icon={CheckCircle2} label={L.will} items={will} tone="text-ink" />
        <Section icon={Share2} label={L.shared} items={shared} tone="text-sky-dark" />
        <Section icon={EyeOff} label={L.notShared} items={notShared} tone="text-[#0f6b43]" />

        <div className="flex flex-wrap items-center gap-2 pt-1">
          <SpeakButton text={spoken} />
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className="min-h-12 px-4 rounded-2xl bg-sand hover:bg-line font-extrabold text-ink-soft inline-flex items-center justify-center gap-1.5"
          >
            <Pencil className="h-4 w-4" /> {t({ en: "Change", ur: "بدلیں" })}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={onApprove}
            className="flex-1 min-w-[10rem] min-h-12 px-5 rounded-2xl bg-leaf hover:brightness-95 text-white font-black inline-flex items-center justify-center gap-2 disabled:opacity-70"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t(approveLabel ?? { en: "Approve", ur: "منظور کریں" })}
          </button>
        </div>
      </div>
    </div>
  );
}

/** The gate used for every "choose this kaarigar" path. */
export function ChooseKaarigarGate({
  name,
  price,
  trade,
  busy,
  onApprove,
  onCancel,
}: {
  name: string;
  price: number;
  trade: string;
  busy?: boolean;
  onApprove: () => void;
  onCancel: () => void;
}) {
  const m = moneyTx(price);
  return (
    <ApprovalGate
      title={{ en: `Choose ${name} for ${m.en}?`, ur: `${name} کو ${m.ur} میں چنیں؟` }}
      will={[
        { en: `The job is assigned to ${name} at ${m.en}.`, ur: `کام ${name} کو ${m.ur} میں دے دیا جائے گا۔` },
        { en: "All other offers are declined.", ur: "باقی تمام پیشکشیں رد ہو جائیں گی۔" },
      ]}
      shared={[{ en: `Your phone number goes to ${name} only.`, ur: `آپ کا فون نمبر صرف ${name} کو جائے گا۔` }]}
      notShared={[
        { en: "Your exact address stays private until you approve.", ur: "آپ کا پورا پتہ آپ کی منظوری تک نجی رہے گا۔" },
      ]}
      warning={isBelowOfficialWage(price, trade) ? WAGE_WARNING : undefined}
      approveLabel={{ en: "Approve & choose", ur: "منظور کریں اور چنیں" }}
      busy={busy}
      onApprove={onApprove}
      onCancel={onCancel}
    />
  );
}
