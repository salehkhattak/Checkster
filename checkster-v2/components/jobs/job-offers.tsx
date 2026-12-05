"use client";

import { useCallback, useEffect, useState } from "react";
import { BadgeCheck, CheckCircle2, Loader2, MessageCircle, Minus, Pencil, Phone, Plus, Star, X } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { api, type Job, type JobOffer } from "@/lib/api";
import { NeighbourhoodMap, slotForIndex, type MapPin } from "@/components/check/map";
import { rankOffers } from "@/lib/agent";
import { AgentRecommendsCard } from "@/components/check/agent-recommends";
import { ChooseKaarigarGate } from "@/components/check/approval-gate";

export function waLink(phone: string): string {
  let d = phone.replace(/\D/g, "");
  if (d.startsWith("0")) d = `92${d.slice(1)}`;
  else if (d.length === 10) d = `92${d}`;
  return `https://wa.me/${d}`;
}

/**
 * Homeowner's live bidding room (inDrive style).
 * Polls for karigar offers, renders replying karigars on NeighbourhoodMap,
 * lets the homeowner type or adjust their price, choose / reject an offer, cancel,
 * and — once someone is chosen — shows the karigar's contact details and route.
 */
export function JobOffersPanel({
  jobId,
  onChosen,
  onDone,
}: {
  jobId: string;
  onChosen?: (job: Job, offer: JobOffer) => void;
  onDone?: () => void;
}) {
  const { t, money } = useLang();
  const [job, setJob] = useState<Job | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [editingAmount, setEditingAmount] = useState(false);
  const [draftAmount, setDraftAmount] = useState("");
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [pendingChoice, setPendingChoice] = useState<JobOffer | null>(null);

  const load = useCallback(async () => {
    try {
      const data = await api.getJob(jobId);
      setJob(data);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [jobId]);

  const live = !job || job.status === "open";
  useEffect(() => {
    load();
    if (!live) return;
    const id = setInterval(load, 4000);
    return () => clearInterval(id);
  }, [load, live]);

  const act = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      await load();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (!job) {
    return (
      <div className="rounded-3xl bg-white border-2 border-line p-6 text-center font-bold text-ink-soft">
        {error || t({ en: "Loading your bid…", ur: "آپ کی بولی لوڈ ہو رہی ہے…" })}
      </div>
    );
  }

  const offers = job.offers ?? [];
  const accepted = offers.find((o) => o.status === "accepted");
  const areaLabel = `${job.neighbourhood ? `${job.neighbourhood}, ` : ""}${job.city.toUpperCase()}`;
  const ranked = job.status === "open" ? rankOffers(offers, job.offered_price, job.trade) : [];

  const mapPins: MapPin[] = offers.map((o, idx) => {
    const slot = slotForIndex(idx);
    const isDirect = o.kind === "accept" || o.price <= job.offered_price;
    return {
      id: o.id,
      x: slot.x,
      y: slot.y,
      lat: o.contractor.latitude ?? undefined,
      lng: o.contractor.longitude ?? undefined,
      label: o.contractor.business_name.slice(0, 2).toUpperCase(),
      color: isDirect ? "var(--leaf)" : "var(--amber)",
      name: o.contractor.business_name,
      priceLabel: money(o.price),
    };
  });

  const routePin = accepted
    ? mapPins.find((p) => p.id === accepted.id) || null
    : selectedPinId
      ? mapPins.find((p) => p.id === selectedPinId) || null
      : null;

  return (
    <div className="space-y-4">
      {/* Bid header */}
      <div className="rounded-3xl bg-ink text-white p-5 space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-xs font-extrabold uppercase text-white/60">
              {job.trade} · {areaLabel}
            </p>
            <p className="text-lg font-black leading-tight">{job.title}</p>
          </div>
          <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-extrabold uppercase whitespace-nowrap">{job.status}</span>
        </div>

        <div className="flex items-center justify-center gap-4">
          {job.status === "open" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => api.updateJobPrice(job.id, Math.max(500, job.offered_price - 500)))}
              className="h-11 w-11 rounded-full border-2 border-white/40 grid place-items-center hover:bg-white/10"
              aria-label="-500"
            >
              <Minus className="h-5 w-5" />
            </button>
          )}

          {editingAmount && job.status === "open" ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number(draftAmount.replace(/[^0-9]/g, ""));
                setEditingAmount(false);
                if (parsed >= 500) {
                  act(() => api.updateJobPrice(job.id, parsed));
                }
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                value={draftAmount}
                onChange={(e) => setDraftAmount(e.target.value)}
                className="w-32 h-11 rounded-xl bg-white text-ink text-center text-xl font-black px-2 outline-none latin"
              />
              <button type="submit" className="h-11 px-3 rounded-xl bg-sun text-ink text-xs font-black">
                {t({ en: "Save", ur: "محفوظ" })}
              </button>
            </form>
          ) : (
            <button
              type="button"
              disabled={job.status !== "open"}
              onClick={() => {
                setDraftAmount(String(job.offered_price));
                setEditingAmount(true);
              }}
              className="text-center px-3 py-1 rounded-2xl hover:bg-white/10 disabled:hover:bg-transparent transition-colors"
            >
              <p className="text-xs font-bold text-white/60">
                {job.status === "assigned" || job.status === "completed"
                  ? t({ en: "Agreed price", ur: "طے شدہ قیمت" })
                  : t({ en: "Your offer (tap to edit)", ur: "آپ کی پیشکش (بدلنے کے لیے ٹیپ کریں)" })}
              </p>
              <p className="text-3xl font-black latin inline-flex items-center gap-1.5">
                {money(job.agreed_price ?? job.offered_price)}
                {job.status === "open" && <Pencil className="h-4 w-4 text-sun" />}
              </p>
            </button>
          )}

          {job.status === "open" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => act(() => api.updateJobPrice(job.id, job.offered_price + 500))}
              className="h-11 w-11 rounded-full border-2 border-white/40 grid place-items-center hover:bg-white/10"
              aria-label="+500"
            >
              <Plus className="h-5 w-5" />
            </button>
          )}
        </div>
        {job.status === "open" && (
          <p className="text-center text-xs font-bold text-white/70">
            {t({
              en: "Raise or edit your offer anytime. Kaarigars nearby can directly accept your offer or send their own counter-amount.",
              ur: "کسی بھی وقت اپنی پیشکش بدلیں۔ قریبی کاریگر قبول، رد یا اپنی قیمت بھیج سکتے ہیں۔",
            })}
          </p>
        )}
      </div>

      {/* Neighbourhood Map for this Bid */}
      <NeighbourhoodMap
        pins={mapPins}
        routeTo={routePin}
        selectedPinId={selectedPinId}
        onSelectPin={(p) => setSelectedPinId((prev) => (prev === p.id ? null : p.id))}
        homeLabel={t({ en: "You", ur: "آپ" })}
        areaLabel={areaLabel}
        city={job.city}
        area={job.neighbourhood}
      />

      {error && <p className="rounded-xl bg-danger-soft text-danger p-3 text-sm font-bold">{error}</p>}

      {/* Waiting state */}
      {job.status === "open" && offers.length === 0 && (
        <div className="rounded-3xl bg-white border-2 border-dashed border-line p-6 text-center">
          <span className="relative inline-flex h-3 w-3">
            <span className="absolute inline-flex h-full w-full rounded-full bg-brand opacity-75 animate-ping" />
            <span className="relative inline-flex h-3 w-3 rounded-full bg-brand" />
          </span>
          <p className="mt-2 font-black text-ink">
            {t({ en: "Waiting for kaarigars near your location to reply…", ur: "قریبی کاریگروں کے جواب کا انتظار…" })}
          </p>
          <p className="text-sm font-semibold text-ink-soft">
            {t({
              en: "Live — as kaarigars accept your price or send their own amount, they appear on the map above.",
              ur: "لائیو — جیسے ہی کاریگر جواب دیں گے، اوپر نقشے پر نظر آئیں گے۔",
            })}
          </p>
        </div>
      )}

      {ranked[0] && <AgentRecommendsCard top={ranked[0]} total={ranked.length} busy={busy} onChoose={() => setPendingChoice(ranked[0].offer)} />}

      {pendingChoice && (
        <ChooseKaarigarGate
          name={pendingChoice.contractor.business_name}
          price={pendingChoice.price}
          trade={job.trade}
          busy={busy}
          onCancel={() => setPendingChoice(null)}
          onApprove={async () => {
            const o = pendingChoice;
            await act(async () => {
              const updated = await api.chooseOffer(job.id, o.id);
              setJob(updated);
              onChosen?.(updated, o);
            });
            setPendingChoice(null);
          }}
        />
      )}

      {/* Offers */}
      {offers.map((o) => {
        const c = o.contractor;
        const chosen = o.status === "accepted";
        const diff = Math.round(o.price - job.offered_price);
        const isDirect = o.kind === "accept" || diff <= 0;
        return (
          <div
            key={o.id}
            onMouseEnter={() => setSelectedPinId(o.id)}
            onMouseLeave={() => setSelectedPinId(null)}
            className={`rounded-3xl bg-white border-2 p-4 ${chosen ? "border-leaf" : "border-line hover:border-ink"}`}
          >
            <div className="flex items-start gap-3">
              <span className="h-12 w-12 shrink-0 rounded-full bg-sky text-white font-black grid place-items-center border-2 border-ink latin">
                {c.business_name.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-black text-ink">{c.business_name}</p>
                  {c.listing_status === "checkster_verified" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-leaf-soft text-[#0f6b43] text-[11px] font-extrabold px-2 py-0.5">
                      <BadgeCheck className="h-3 w-3" /> {t({ en: "Verified", ur: "تصدیق شدہ" })}
                    </span>
                  ) : (
                    <span className="rounded-full bg-sky-soft text-sky-dark text-[11px] font-extrabold px-2 py-0.5">
                      {t({ en: "Registered", ur: "رجسٹرڈ" })}
                    </span>
                  )}
                </div>
                <p className="text-xs font-bold text-ink-soft flex flex-wrap items-center gap-x-3">
                  {c.rating !== null ? (
                    <span className="inline-flex items-center gap-1 latin">
                      <Star className="h-3 w-3 fill-sun text-sun" /> {c.rating} ({c.review_count})
                    </span>
                  ) : (
                    <span>{t({ en: "New", ur: "نیا" })}</span>
                  )}
                  <span>
                    {c.experience_years} {t({ en: "yrs", ur: "سال" })}
                  </span>
                  <span>{c.neighbourhood || c.city}</span>
                </p>
              </div>
              <div className="text-end shrink-0">
                <p className={`text-xl font-black latin ${isDirect ? "text-[#0f6b43]" : "text-amber"}`}>{money(o.price)}</p>
                <p className={`text-[11px] font-extrabold ${isDirect ? "text-[#0f6b43]" : "text-[#8a5a00]"}`}>
                  {isDirect
                    ? t({ en: "Accepts your offer", ur: "آپ کی پیشکش قبول" })
                    : t({ en: `Counter: +${money(diff)}`, ur: `اپنی قیمت: +${money(diff)}` })}
                </p>
              </div>
            </div>

            {isDirect ? (
              <p className="mt-2 rounded-xl bg-leaf-soft px-3 py-1.5 text-xs font-extrabold text-[#0f6b43]">
                {t({
                  en: `Directly accepts your offer of ${money(o.price)}`,
                  ur: `آپ کی ${money(o.price)} کی پیشکش براہِ راست قبول کی ہے`,
                })}
              </p>
            ) : (
              <p className="mt-2 rounded-xl bg-amber-soft px-3 py-1.5 text-xs font-extrabold text-[#8a5a00]">
                {t({
                  en: `Counter offer: kaarigar gave their own amount of ${money(o.price)}`,
                  ur: `کاریگر نے اپنی رقم دی ہے: ${money(o.price)}`,
                })}
              </p>
            )}

            {o.message && <p className="mt-2 rounded-xl bg-cream px-3 py-2 text-sm font-semibold text-ink">“{o.message}”</p>}

            {job.status === "open" && (
              <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => act(() => api.rejectOffer(job.id, o.id))}
                  className="h-11 px-4 rounded-2xl bg-sand hover:bg-line font-extrabold text-ink-soft inline-flex items-center gap-1.5"
                >
                  <X className="h-4 w-4" /> {t({ en: "Reject", ur: "رد کریں" })}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setPendingChoice(o)}
                  className="h-11 rounded-2xl bg-leaf hover:brightness-95 text-white font-black"
                >
                  {t({ en: `Accept ${money(o.price)}`, ur: `${money(o.price)} قبول کریں` })}
                </button>
              </div>
            )}

            {chosen && c.phone && (
              <div className="mt-3 rounded-2xl bg-leaf-soft p-3 space-y-2">
                <p className="flex items-center gap-1.5 text-sm font-black text-[#0f6b43]">
                  <CheckCircle2 className="h-4 w-4" />{" "}
                  {t({ en: "Karigar confirmed — contact them now", ur: "کاریگر طے ہو گیا — ابھی رابطہ کریں" })}
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={`tel:${c.phone}`}
                    className="h-11 rounded-xl bg-ink text-white font-extrabold inline-flex items-center justify-center gap-2"
                  >
                    <Phone className="h-4 w-4" /> {c.phone}
                  </a>
                  <a
                    href={waLink(c.phone)}
                    target="_blank"
                    rel="noreferrer"
                    className="h-11 rounded-xl bg-[#1fa855] text-white font-extrabold inline-flex items-center justify-center gap-2"
                  >
                    <MessageCircle className="h-4 w-4" /> WhatsApp
                  </a>
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Footer actions */}
      <div className="flex flex-wrap gap-2">
        {job.status === "open" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => act(() => api.cancelJob(job.id))}
            className="h-11 px-4 rounded-2xl border-2 border-line hover:border-danger text-ink-soft hover:text-danger font-extrabold"
          >
            {t({ en: "Cancel this bid", ur: "بولی منسوخ کریں" })}
          </button>
        )}
        {job.status === "assigned" && accepted && (
          <button
            type="button"
            disabled={busy}
            onClick={() => act(() => api.completeJob(job.id))}
            className="h-11 px-4 rounded-2xl bg-ink text-white font-extrabold inline-flex items-center gap-2"
          >
            {busy && <Loader2 className="h-4 w-4 animate-spin" />}
            {t({ en: "Mark job as completed", ur: "کام مکمل ہو گیا" })}
          </button>
        )}
        {(job.status === "cancelled" || job.status === "completed") && onDone && (
          <button type="button" onClick={onDone} className="h-11 px-4 rounded-2xl bg-brand text-white font-extrabold">
            {t({ en: "Post a new bid", ur: "نئی بولی لگائیں" })}
          </button>
        )}
      </div>
    </div>
  );
}
