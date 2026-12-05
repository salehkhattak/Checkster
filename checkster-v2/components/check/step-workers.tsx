"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  BadgeCheck,
  Bookmark,
  CheckCircle2,
  Clock,
  ExternalLink,
  Info,
  Loader2,
  MapPin as MapPinIcon,
  Megaphone,
  MessageCircle,
  Minus,
  Navigation,
  Pencil,
  Phone,
  Plus,
  Send,
  Star,
  Target,
  X,
} from "lucide-react";
import { useLang, type Tx } from "@/lib/i18n";
import { AREAS, TRADES, WORKERS, tradeLabel, type Trade, type WorkerOffer } from "@/lib/data";
import { api, type ContractorListing, type Job, type JobOffer } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { DemoTag } from "@/components/site/brand";
import { TradePicture } from "@/components/site/illustrations";
import { waLink } from "@/components/jobs/job-offers";
import { Card, CardTitle, Chip } from "./shell";
import { NeighbourhoodMap, TONE_COLOR, slotForIndex, type MapPin } from "./map";
import { rankOffers } from "@/lib/agent";
import { AgentRecommendsCard } from "./agent-recommends";
import { ChooseKaarigarGate } from "./approval-gate";

// Suggested starting offer for one visit + small repair (official day rate + parts)
export const SUGGESTED: Record<Trade, number> = {
  plumber: 4500,
  mason: 6000,
  waterproofing: 8000,
  painter: 5000,
  electrician: 2500,
  carpenter: 4000,
};

export type WhenId = "today" | "tomorrow" | "week";
const WHEN: { id: WhenId; label: { en: string; ur: string } }[] = [
  { id: "today", label: { en: "Today", ur: "آج" } },
  { id: "tomorrow", label: { en: "Tomorrow", ur: "کل" } },
  { id: "week", label: { en: "This week", ur: "اس ہفتے" } },
];

function offerToWorker(o: JobOffer, trade: Trade, idx = 0): WorkerOffer {
  const c = o.contractor;
  const slot = slotForIndex(idx);
  return {
    id: c.id,
    name: { en: c.business_name, ur: c.business_name },
    initials: c.business_name.slice(0, 2).toUpperCase(),
    trade,
    rating: c.rating ?? 4.8,
    jobs: c.review_count || 1,
    years: c.experience_years ?? 5,
    km: 1.5 + (idx % 4) * 0.8,
    eta: 14 + (idx % 4) * 5,
    extra: Math.max(0, Math.round(o.price)),
    pin: slot,
    tone: o.kind === "accept" ? "bg-leaf" : "bg-sky",
  };
}

export function StepWorkers({
  trade,
  setTrade,
  offer,
  setOffer,
  when,
  setWhen,
  sent,
  setSent,
  city,
  neighbourhood,
  inspectionId,
  jobId,
  setJobId,
  jobTitle,
  jobDescription,
  onAccept,
}: {
  trade: Trade;
  setTrade: (t: Trade) => void;
  offer: number;
  setOffer: (n: number) => void;
  when: WhenId;
  setWhen: (w: WhenId) => void;
  sent: boolean;
  setSent: (b: boolean) => void;
  city: string;
  neighbourhood: string;
  inspectionId?: string;
  jobId: string;
  setJobId: (id: string) => void;
  jobTitle: string;
  jobDescription: string;
  onAccept: (w: WorkerOffer, price: number) => void;
}) {
  const { t, money } = useLang();
  const { user } = useAuth();
  const base = SUGGESTED[trade];
  const low = Math.round((base * 0.7) / 100) * 100;
  const high = Math.round((base * 1.3) / 100) * 100;
  const pct = Math.min(100, Math.max(0, ((offer - low) / (high - low)) * 100));

  const [amountInput, setAmountInput] = useState(String(offer));
  useEffect(() => {
    setAmountInput(String(offer));
  }, [offer]);

  const [checksterContractors, setChecksterContractors] = useState<ContractorListing[]>([]);
  const [gmapsListings, setGmapsListings] = useState<ContractorListing[]>([]);
  const [mapsConfigured, setMapsConfigured] = useState(false);
  const [mapsMsg, setMapsMsg] = useState("");
  const [loadingDiscovery, setLoadingDiscovery] = useState(false);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const [posting, setPosting] = useState(false);
  const [postError, setPostError] = useState("");
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [showDemoOnMap, setShowDemoOnMap] = useState(true);

  const areaLabel = useMemo(() => {
    const loc = neighbourhood ? `${neighbourhood}, ${(city || "Peshawar").toUpperCase()}` : (city || "Peshawar").toUpperCase();
    return loc || t(AREAS[0].label);
  }, [neighbourhood, city, t]);

  const runDiscovery = useCallback(
    async (lat?: number, lng?: number) => {
      setLoadingDiscovery(true);
      try {
        const res = await api.discoverContractors({ category: trade, city: city || "peshawar", neighbourhood, lat, lng });
        setChecksterContractors(res.checkster_contractors || []);
        setGmapsListings(res.google_maps_listings || []);
        setMapsConfigured(res.maps_configured);
        setMapsMsg(res.maps_setup_message || res.maps_error || "");
      } catch {
        /* ignore */
      } finally {
        setLoadingDiscovery(false);
      }
    },
    [trade, city, neighbourhood],
  );

  useEffect(() => {
    runDiscovery(coords?.lat, coords?.lng);
  }, [runDiscovery, coords]);

  const requestGeolocation = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {
        /* declined — manual city/neighbourhood stays active */
      },
    );
  };

  const handleSave = async (c: ContractorListing) => {
    if (!user) return;
    try {
      await api.saveContractor(c);
      setSavedIds((prev) => [...prev, c.id]);
    } catch {
      /* ignore */
    }
  };

  const commitCustomAmount = (raw: string) => {
    setAmountInput(raw);
    const cleaned = Number(raw.replace(/[^0-9]/g, ""));
    if (!Number.isNaN(cleaned) && cleaned >= 100) {
      setOffer(Math.min(10_000_000, cleaned));
    }
  };

  /**
   * Broadcasts the offer to nearby karigars.
   * - If logged in, posts a real live job on `/api/jobs` so registered karigars on `/worker` can accept or counter.
   * - Also transitions into the interactive live Offers & Map view (`sent = true`) so homeowners always see nearby karigar replies immediately.
   */
  const broadcast = async (targetId?: string, priceOverride?: number) => {
    const finalPrice = priceOverride ?? offer;
    setPostError("");
    if (user) {
      setPosting(true);
      try {
        const job = await api.createJob({
          trade,
          title: (jobTitle || `${trade} repair`).slice(0, 200),
          description: jobDescription.slice(0, 1500),
          city: city || "peshawar",
          neighbourhood,
          offered_price: finalPrice,
          preferred_time: when,
          inspection_id: inspectionId,
          target_contractor_id: targetId,
        });
        setJobId(job.id);
      } catch (e) {
        setPostError((e as Error).message);
      } finally {
        setPosting(false);
      }
    }
    setSent(true);
  };

  // Build pins for the pre-broadcast NeighbourhoodMap
  const discoveryPins = useMemo<MapPin[]>(() => {
    const pins: MapPin[] = [];
    checksterContractors.slice(0, 5).forEach((c, idx) => {
      const slot = slotForIndex(idx);
      pins.push({
        id: c.id,
        x: slot.x,
        y: slot.y,
        lat: c.latitude ?? undefined,
        lng: c.longitude ?? undefined,
        label: c.business_name.slice(0, 2).toUpperCase(),
        color: c.listing_status === "checkster_verified" ? "var(--leaf)" : "var(--sky)",
        name: c.business_name,
        sublabel: `${c.distance_km ?? (1.4 + idx * 0.7).toFixed(1)} km · ${money(c.daily_rate || base)}/day`,
        priceLabel: money(c.daily_rate || base),
      });
    });
    gmapsListings.slice(0, 3).forEach((g, idx) => {
      const slot = slotForIndex(checksterContractors.length + idx);
      pins.push({
        id: g.id,
        x: slot.x,
        y: slot.y,
        lat: g.latitude ?? undefined,
        lng: g.longitude ?? undefined,
        label: g.business_name.slice(0, 2).toUpperCase(),
        color: "var(--amber)",
        name: g.business_name,
        sublabel: `${g.distance_km ? `${g.distance_km} km · ` : ""}Google Maps`,
      });
    });
    if (showDemoOnMap) {
      const demoNearby = [...WORKERS]
        .sort((a, b) => (a.trade === trade ? 0 : 1) - (b.trade === trade ? 0 : 1) || a.km - b.km)
        .slice(0, 4);
      demoNearby.forEach((w) => {
        pins.push({
          id: w.id,
          x: w.pin.x,
          y: w.pin.y,
          label: w.initials,
          color: TONE_COLOR[w.tone] || "var(--brand)",
          name: `${t(w.name)} (${t({ en: "Sample", ur: "نمونہ" })})`,
          sublabel: `${w.km} km · ~${w.eta} min · ${money(offer + w.extra)}`,
          priceLabel: money(offer + w.extra),
        });
      });
    }
    return pins;
  }, [checksterContractors, gmapsListings, showDemoOnMap, trade, offer, base, money, t]);

  const selectedPin = discoveryPins.find((p) => p.id === selectedPinId) || null;

  // ---------- Live Offers + Map View (after clicking Send Offer / Broadcast) ----------
  if (sent) {
    return (
      <LiveOffersWithMap
        trade={trade}
        offer={offer}
        setOffer={setOffer}
        areaLabel={areaLabel}
        city={city}
        area={neighbourhood}
        home={coords}
        jobId={jobId}
        checksterContractors={checksterContractors}
        onEdit={() => setSent(false)}
        onResetJob={() => {
          setJobId("");
          setSent(false);
        }}
        onAccept={onAccept}
      />
    );
  }

  return (
    <div className="space-y-5">
      {/* 1. Trade & Nearby Kaarigars Map */}
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
          <CardTitle>{t({ en: "1. Who do you need & kaarigars near you", ur: "1۔ آپ کو کون چاہیے اور قریبی کاریگر کا نقشہ" })}</CardTitle>
          <button
            type="button"
            onClick={requestGeolocation}
            className="rounded-full border-2 border-line hover:border-ink bg-cream px-3 py-1.5 text-xs font-extrabold text-ink inline-flex items-center gap-1.5"
          >
            <Navigation className="h-3.5 w-3.5 text-brand" />
            {coords
              ? t({ en: "Using your GPS location", ur: "آپ کی لوکیشن استعمال ہو رہی ہے" })
              : t({ en: "Use my current location (optional)", ur: "میری موجودہ لوکیشن استعمال کریں" })}
          </button>
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-5">
          {TRADES.map((tr) => (
            <button
              key={tr.id}
              type="button"
              onClick={() => {
                setTrade(tr.id);
                setOffer(SUGGESTED[tr.id]);
              }}
              aria-pressed={trade === tr.id}
              className={`rounded-2xl border-2 p-2 flex flex-col items-center text-center ${
                trade === tr.id ? "border-ink bg-sun-soft" : "border-line bg-white hover:border-ink"
              }`}
            >
              <TradePicture trade={tr.id} size={52} bg={trade === tr.id ? "#fff" : "var(--sand)"} />
              <span className="mt-1 text-xs sm:text-sm font-extrabold text-ink leading-tight ur-tight">{t(tr.label)}</span>
            </button>
          ))}
        </div>

        {/* Live Neighbourhood Map showing karigars near homeowner's location */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-extrabold text-ink inline-flex items-center gap-1.5">
              <MapPinIcon className="h-4 w-4 text-brand" />
              {t({
                en: `Kaarigars near ${areaLabel} (${discoveryPins.length} on map — tap a pin to preview route)`,
                ur: `${areaLabel} کے قریب کاریگر (نقشے پر ${discoveryPins.length} موجود — راستہ دیکھنے کے لیے پن دبائیں)`,
              })}
            </p>
            <button
              type="button"
              onClick={() => setShowDemoOnMap((v) => !v)}
              className="text-xs font-extrabold text-sky-dark underline"
            >
              {showDemoOnMap
                ? t({ en: "Hide sample pins", ur: "نمونہ پن چھپائیں" })
                : t({ en: "Show sample pins", ur: "نمونہ پن دکھائیں" })}
            </button>
          </div>

          <NeighbourhoodMap
            pins={discoveryPins}
            selectedPinId={selectedPinId}
            onSelectPin={(p) => setSelectedPinId((prev) => (prev === p.id ? null : p.id))}
            homeLabel={t({ en: "You", ur: "آپ" })}
            areaLabel={areaLabel}
            city={city}
            area={neighbourhood}
            home={coords}
          />

          {selectedPin && (
            <div className="rounded-2xl bg-sun-soft border-2 border-ink p-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="font-black text-ink text-sm">{selectedPin.name || selectedPin.label}</p>
                {selectedPin.sublabel && <p className="text-xs font-bold text-ink-soft latin">{selectedPin.sublabel}</p>}
              </div>
              <button
                type="button"
                onClick={() => setSelectedPinId(null)}
                className="rounded-full bg-white border border-ink px-3 py-1 text-xs font-extrabold text-ink"
              >
                {t({ en: "Clear route", ur: "صاف کریں" })}
              </button>
            </div>
          )}

          {showDemoOnMap && (
            <div className="flex items-center gap-2">
              <DemoTag />
              <span className="text-xs font-bold text-ink-soft">
                {t({
                  en: "Map combines Checkster-registered kaarigars with labelled sample profiles nearby.",
                  ur: "نقشے پر رجسٹرڈ کاریگروں کے ساتھ واضح طور پر نشان زد نمونہ پروفائل دکھائے گئے ہیں۔",
                })}
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* 2. Enter Your Amount & Broadcast Offer (inDrive style) */}
      <Card className="border-ink border-2 shadow-[0_5px_0_0_var(--ink)]">
        <CardTitle
          sub={t({
            en: "Enter or adjust your amount. Nearby kaarigars see it and can directly accept your offer or reply with their own amount.",
            ur: "اپنی رقم درج کریں یا ایڈجسٹ کریں۔ قریبی کاریگر آپ کی پیشکش براہِ راست قبول کریں گے یا اپنی رقم بتائیں گے۔",
          })}
        >
          {t({ en: "2. Enter your offer amount", ur: "2۔ اپنی پیشکش کی رقم درج کریں" })}
        </CardTitle>

        <div className="flex items-center justify-center gap-3 sm:gap-4">
          <button
            type="button"
            onClick={() => setOffer(Math.max(500, offer - 500))}
            className="h-14 w-14 shrink-0 rounded-full border-2 border-ink bg-white grid place-items-center hover:bg-sand"
            aria-label="-500"
          >
            <Minus className="h-6 w-6" />
          </button>

          <label className="relative flex items-center rounded-2xl border-2 border-ink bg-cream/60 px-4 h-16 max-w-[15rem] w-full focus-within:bg-white">
            <span className="text-lg font-black text-ink-soft me-2 latin">PKR</span>
            <input
              type="text"
              inputMode="numeric"
              value={amountInput}
              onChange={(e) => commitCustomAmount(e.target.value)}
              onBlur={() => setAmountInput(String(offer))}
              aria-label={t({ en: "Your offer amount in PKR", ur: "آپ کی پیشکش روپے میں" })}
              className="w-full bg-transparent text-3xl sm:text-4xl font-black text-ink text-center outline-none latin"
            />
          </label>

          <button
            type="button"
            onClick={() => setOffer(offer + 500)}
            className="h-14 w-14 shrink-0 rounded-full border-2 border-ink bg-white grid place-items-center hover:bg-sand"
            aria-label="+500"
          >
            <Plus className="h-6 w-6" />
          </button>
        </div>

        {/* Quick preset chips */}
        <div className="mt-3 flex flex-wrap justify-center gap-2">
          {[low, base, high].map((preset, idx) => (
            <button
              key={`${preset}-${idx}`}
              type="button"
              onClick={() => setOffer(preset)}
              className={`rounded-full border px-3 py-1 text-xs font-extrabold latin ${
                offer === preset ? "bg-ink text-white border-ink" : "bg-cream border-line text-ink hover:border-ink"
              }`}
            >
              {idx === 0
                ? `${t({ en: "Low", ur: "کم" })}: ${money(preset)}`
                : idx === 1
                  ? `${t({ en: "Suggested", ur: "تجویز کردہ" })}: ${money(preset)}`
                  : `${t({ en: "Fast reply", ur: "فوری جواب" })}: ${money(preset)}`}
            </button>
          ))}
        </div>

        {/* Fair range bar */}
        <div className="mt-5">
          <div className="relative h-3 rounded-full bg-amber-soft">
            <div className="absolute inset-y-0 start-[20%] end-[20%] rounded-full bg-leaf/70" />
            <span
              className="absolute -top-1.5 h-6 w-6 rounded-full bg-ink border-4 border-white shadow"
              style={{ insetInlineStart: `calc(${pct}% - 12px)` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-xs font-bold text-ink-soft latin">
            <span>{money(low)}</span>
            <span className="text-[#0f6b43]">{t({ en: "Fair range (official day rates + parts)", ur: "مناسب حد (سرکاری ریٹ)" })}</span>
            <span>{money(high)}</span>
          </div>
          <p className="mt-2.5 text-sm font-bold text-center text-ink-soft">
            {offer < low
              ? t({ en: "Very low offers often get counter-offers instead of direct accepts.", ur: "کم پیشکش پر کاریگر اکثر اپنی قیمت بھیجتے ہیں۔" })
              : offer > high
                ? t({ en: "Higher than typical — kaarigars are likely to accept directly.", ur: "معمول سے زیادہ — کاریگر فوری قبول کر سکتے ہیں۔" })
                : t({ en: "Good starting offer. Kaarigars nearby will accept or send their counter-amount.", ur: "اچھی پیشکش۔ قریبی کاریگر قبول کریں گے یا اپنی رقم بتائیں گے۔" })}
          </p>
        </div>

        <p className="font-extrabold text-ink-soft text-sm mb-2 mt-5">{t({ en: "When?", ur: "کب؟" })}</p>
        <div className="flex flex-wrap gap-2">
          {WHEN.map((w) => (
            <Chip key={w.id} active={when === w.id} onClick={() => setWhen(w.id)}>
              {t(w.label)}
            </Chip>
          ))}
        </div>

        {postError && <p className="mt-4 rounded-xl bg-danger-soft text-danger p-3 text-sm font-bold">{postError}</p>}

        <button
          type="button"
          disabled={posting}
          onClick={() => broadcast()}
          className="mt-5 w-full h-14 rounded-2xl bg-brand hover:bg-brand-dark disabled:opacity-50 text-white text-lg font-black inline-flex items-center justify-center gap-2 shadow-[0_4px_0_0_var(--ink)]"
        >
          {posting ? <Loader2 className="h-5 w-5 animate-spin" /> : <Megaphone className="h-5 w-5" />}
          {t({
            en: `Send ${money(offer)} Offer & See Kaarigar Replies`,
            ur: `${money(offer)} پیشکش بھیجیں اور کاریگروں کے جواب دیکھیں`,
          })}
        </button>

        {!user && (
          <p className="mt-2.5 text-center text-xs font-bold text-ink-soft">
            {t({
              en: "Previewing interactive kaarigar offers. ",
              ur: "کاریگروں کی پیشکشوں کا فوری معائنہ۔ ",
            })}
            <Link href="/login" className="text-brand-dark underline font-extrabold">
              {t({ en: "Log in", ur: "لاگ ان کریں" })}
            </Link>{" "}
            {t({
              en: "to also broadcast to live registered kaarigars.",
              ur: "تاکہ لائیو رجسٹرڈ کاریگروں کو بھی اطلاع جائے۔",
            })}
          </p>
        )}
      </Card>

      {/* 3. Directory + Google Maps discovery */}
      <Card>
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <CardTitle
            sub={t({
              en: `Providers in ${neighbourhood ? `${neighbourhood}, ` : ""}${(city || "peshawar").toUpperCase()}. Checkster-Verified, Checkster-Registered and external Google Maps listings are kept clearly separate.`,
              ur: `${(city || "peshawar").toUpperCase()} میں دستیاب کاریگر۔ چیکسٹر تصدیق شدہ، رجسٹرڈ اور بیرونی گوگل میپس لسٹنگ الگ دکھائی گئی ہیں۔`,
            })}
          >
            {t({ en: "3. Or pick a kaarigar directly", ur: "3۔ یا کاریگر خود چنیں" })}
          </CardTitle>
          {loadingDiscovery && <Loader2 className="h-5 w-5 animate-spin text-brand" />}
        </div>

        <div className="flex flex-wrap gap-2 mb-4 text-xs font-extrabold">
          <span className="inline-flex items-center gap-1 rounded-full bg-leaf-soft text-[#0f6b43] px-3 py-1">
            <BadgeCheck className="h-3.5 w-3.5" /> {t({ en: "Checkster-Verified", ur: "چیکسٹر تصدیق شدہ" })}
          </span>
          <span className="rounded-full bg-sky-soft text-sky-dark px-3 py-1">{t({ en: "Checkster-Registered", ur: "چیکسٹر رجسٹرڈ" })}</span>
          <span className="rounded-full bg-amber-soft text-[#8a5a00] px-3 py-1">
            {t({ en: "Google Maps-Listed (external, unverified)", ur: "گوگل میپس لسٹنگ (بیرونی)" })}
          </span>
        </div>

        <div className="space-y-3">
          <p className="text-xs font-extrabold text-ink-soft uppercase">
            {t({ en: "Checkster worker directory", ur: "چیکسٹر کاریگر ڈائریکٹری" })} ({checksterContractors.length})
          </p>
          {checksterContractors.length === 0 ? (
            <p className="rounded-2xl bg-cream border border-line p-3 text-sm font-bold text-ink-soft">
              {t({
                en: `No registered Checkster ${trade} in ${city} yet. Kaarigars can join at /register/karigar.`,
                ur: "ابھی اس شہر میں کوئی رجسٹرڈ کاریگر موجود نہیں۔ کاریگر /register/karigar پر رجسٹر ہو سکتے ہیں۔",
              })}
            </p>
          ) : (
            checksterContractors.map((c) => (
              <div key={c.id} className="rounded-2xl border-2 border-line p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-black text-ink text-lg">{c.business_name}</p>
                    {c.listing_status === "checkster_verified" ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-leaf-soft text-[#0f6b43] text-xs font-extrabold px-2.5 py-0.5">
                        <BadgeCheck className="h-3.5 w-3.5" /> {t({ en: "Checkster-Verified", ur: "چیکسٹر تصدیق شدہ" })}
                      </span>
                    ) : (
                      <span className="rounded-full bg-sky-soft text-sky-dark text-xs font-extrabold px-2.5 py-0.5">
                        {t({ en: "Checkster-Registered", ur: "چیکسٹر رجسٹرڈ" })}
                      </span>
                    )}
                  </div>
                  <p className="text-xs font-bold text-ink-soft">
                    {c.owner_name} · {c.neighbourhood ? `${c.neighbourhood}, ` : ""}
                    {c.city} · {c.experience_years} {t({ en: "yrs exp", ur: "سال تجربہ" })} ·{" "}
                    <span className="latin">{money(c.daily_rate || 2000)}/day</span>
                  </p>
                  {c.description && <p className="text-xs text-ink font-semibold">{c.description}</p>}
                </div>
                <div className="flex items-center gap-2">
                  {user && (
                    <button
                      type="button"
                      onClick={() => handleSave(c)}
                      className="h-10 px-3 rounded-xl border border-line hover:border-ink text-xs font-extrabold inline-flex items-center gap-1"
                    >
                      <Bookmark className="h-3.5 w-3.5" />{" "}
                      {savedIds.includes(c.id) ? t({ en: "Saved", ur: "محفوظ" }) : t({ en: "Save", ur: "محفوظ کریں" })}
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={posting}
                    onClick={() => broadcast(c.id)}
                    className="h-10 px-4 rounded-xl bg-leaf text-white text-sm font-black inline-flex items-center gap-1.5"
                    title={t({ en: "Send your price to this karigar", ur: "اپنی قیمت اس کاریگر کو بھیجیں" })}
                  >
                    <Target className="h-4 w-4" /> {t({ en: "Offer to this karigar", ur: "اس کاریگر کو پیشکش بھیجیں" })}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-line space-y-3">
          <p className="text-xs font-extrabold text-ink-soft uppercase">
            {t({ en: "Google Maps Platform — external listings", ur: "گوگل میپس — بیرونی لسٹنگ" })} ({gmapsListings.length})
          </p>
          {!mapsConfigured && (
            <div className="rounded-2xl bg-cream border border-line p-3.5 text-xs font-semibold text-ink-soft flex gap-2.5 items-start">
              <Info className="h-4 w-4 text-ink shrink-0 mt-0.5" />
              <div>
                <p className="font-extrabold text-ink">{t({ en: "Google Maps setup notice:", ur: "گوگل میپس نوٹس:" })}</p>
                <p>{mapsMsg}</p>
              </div>
            </div>
          )}
          {gmapsListings.map((g) => (
            <div key={g.id} className="rounded-2xl bg-cream/60 border border-line p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="font-black text-ink">{g.business_name}</p>
                  <span className="rounded-full bg-amber-soft text-[#8a5a00] text-[11px] font-extrabold px-2.5 py-0.5">
                    {t({ en: "Google Maps-Listed (External)", ur: "گوگل میپس لسٹنگ (بیرونی)" })}
                  </span>
                </div>
                <p className="text-xs font-bold text-ink-soft flex flex-wrap items-center gap-2">
                  <span>{g.address}</span>
                  {g.rating && (
                    <span className="inline-flex items-center gap-0.5 latin">
                      <Star className="h-3.5 w-3.5 fill-sun text-sun" /> {g.rating} ({g.user_ratings_total})
                    </span>
                  )}
                  {g.distance_km !== null && g.distance_km !== undefined && <span className="latin">{g.distance_km} km</span>}
                </p>
              </div>
              <div className="flex items-center gap-2">
                {user && (
                  <button
                    type="button"
                    onClick={() => handleSave(g)}
                    className="h-9 px-3 rounded-xl border border-line bg-white text-xs font-extrabold inline-flex items-center gap-1"
                  >
                    <Bookmark className="h-3.5 w-3.5" />{" "}
                    {savedIds.includes(g.id) ? t({ en: "Saved", ur: "محفوظ" }) : t({ en: "Save", ur: "محفوظ کریں" })}
                  </button>
                )}
                {g.google_maps_url && (
                  <a
                    href={g.google_maps_url}
                    target="_blank"
                    rel="noreferrer"
                    className="h-9 px-3 rounded-xl bg-ink text-white text-xs font-extrabold inline-flex items-center gap-1"
                  >
                    Google Maps <ExternalLink className="h-3 w-3" />
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

// ============================================================================
// Live Offers + Neighbourhood Map (shows BOTH live backend JobOffers AND
// interactive nearby kaarigar accept / counter-offer replies!)
// ============================================================================
function LiveOffersWithMap({
  trade,
  offer,
  setOffer,
  areaLabel,
  city,
  area,
  home,
  jobId,
  checksterContractors,
  onEdit,
  onResetJob,
  onAccept,
}: {
  trade: Trade;
  offer: number;
  setOffer: (n: number) => void;
  areaLabel: string;
  city?: string;
  area?: string;
  home?: { lat: number; lng: number } | null;
  jobId: string;
  checksterContractors: ContractorListing[];
  onEdit: () => void;
  onResetJob: () => void;
  onAccept: (w: WorkerOffer, price: number) => void;
}) {
  const { t, money } = useLang();
  const [job, setJob] = useState<Job | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editingPrice, setEditingPrice] = useState(false);
  const [draftAmount, setDraftAmount] = useState(String(offer));
  const [showDemo, setShowDemo] = useState(true);
  const [declined, setDeclined] = useState<string[]>([]);
  const [hoveredPinId, setHoveredPinId] = useState<string | null>(null);
  // every "choose a kaarigar" path waits here until she approves
  const [pendingChoice, setPendingChoice] = useState<{ name: Tx; price: number; run: () => unknown } | null>(null);

  useEffect(() => {
    setDraftAmount(String(offer));
  }, [offer]);

  // Poll live backend job offers if a real jobId exists
  const loadJob = useCallback(async () => {
    if (!jobId) return;
    try {
      const res = await api.getJob(jobId);
      setJob(res);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [jobId]);

  useEffect(() => {
    if (!jobId) return;
    loadJob();
    const timer = setInterval(loadJob, 4000);
    return () => clearInterval(timer);
  }, [jobId, loadJob]);

  const updateOfferAmount = async (nextPrice: number) => {
    const clamped = Math.max(500, Math.min(10_000_000, Math.round(nextPrice)));
    setOffer(clamped);
    if (jobId && (!job || job.status === "open")) {
      setBusy(true);
      try {
        const updated = await api.updateJobPrice(jobId, clamped);
        setJob(updated);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setBusy(false);
      }
    }
  };

  // Convert registered Checkster directory contractors into interactive offers if they haven't sent a live JobOffer yet
  const liveOfferContractorIds = new Set((job?.offers || []).map((o) => o.contractor.id));
  const directoryPool: (WorkerOffer & { isDirectory?: boolean })[] = checksterContractors
    .filter((c) => !liveOfferContractorIds.has(c.id))
    .map((c, idx) => {
      const slot = slotForIndex(idx);
      const asksExtra = c.daily_rate && c.daily_rate > offer ? c.daily_rate - offer : 0;
      return {
        id: c.id,
        name: { en: c.business_name, ur: c.business_name },
        initials: c.business_name.slice(0, 2).toUpperCase(),
        trade,
        rating: c.rating || 4.8,
        jobs: c.review_count || 12,
        years: c.experience_years || 5,
        km: c.distance_km || Number((1.4 + idx * 0.9).toFixed(1)),
        eta: 14 + idx * 5,
        extra: asksExtra,
        pin: slot,
        tone: "bg-leaf",
        isDirectory: true,
      };
    });

  // Sample nearby kaarigars (some accept your exact offer, others send their counter-amount!)
  const demoPool: WorkerOffer[] = useMemo(() => {
    const sorted = [...WORKERS].sort((a, b) => (a.trade === trade ? 0 : 1) - (b.trade === trade ? 0 : 1) || a.km - b.km);
    return sorted.slice(0, 4);
  }, [trade]);

  const interactivePool = useMemo(
    () => [...directoryPool, ...(showDemo ? demoPool : [])],
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [checksterContractors, liveOfferContractorIds.size, showDemo, demoPool, offer],
  );

  // Staggered arrival animation so homeowner watches karigars reply on the map in real time
  const [arrivedCount, setArrivedCount] = useState(1);
  useEffect(() => {
    if (arrivedCount >= interactivePool.length) return;
    const id = setTimeout(() => setArrivedCount((c) => c + 1), 1100);
    return () => clearTimeout(id);
  }, [arrivedCount, interactivePool.length]);

  const visibleInteractive = interactivePool.slice(0, arrivedCount).filter((w) => !declined.includes(w.id));
  const liveOffers = job?.offers || [];
  const rankedLive = job?.status === "open" ? rankOffers(liveOffers, offer, trade) : [];
  const rankedFallback = useMemo(() => {
    if (rankedLive.length > 0 || (job && job.status !== "open")) return [];
    const asOffers: JobOffer[] = visibleInteractive.map((w, i) => {
      const dir = checksterContractors.find((c) => c.id === w.id);
      return {
        id: w.id,
        price: offer + w.extra,
        kind: w.extra > 0 ? "counter" : "accept",
        message: "",
        status: "pending",
        created_at: new Date(i * 1000).toISOString(),
        contractor: {
          id: w.id,
          business_name: t(w.name),
          city: "",
          service_categories: [w.trade],
          experience_years: dir ? dir.experience_years : w.years,
          verification_status: dir?.verification_status ?? "pending",
          listing_status: dir?.listing_status === "checkster_verified" ? "checkster_verified" : "checkster_registered",
          rating: dir ? (dir.rating ?? null) : w.rating,
          review_count: dir ? (dir.review_count ?? 0) : w.jobs,
        },
      };
    });
    return rankOffers(asOffers, offer, trade);
  }, [rankedLive.length, job, visibleInteractive, checksterContractors, offer, trade, t]);
  const activeRanked = rankedLive.length > 0 ? rankedLive : rankedFallback;
  const totalReplies = liveOffers.length + visibleInteractive.length;

  // Map pins combining live backend offers + visible interactive offers
  const mapPins: MapPin[] = [
    ...liveOffers.map((o, idx) => {
      const slot = slotForIndex(idx);
      return {
        id: `live_${o.id}`,
        x: slot.x,
        y: slot.y,
        lat: o.contractor.latitude ?? undefined,
        lng: o.contractor.longitude ?? undefined,
        label: o.contractor.business_name.slice(0, 2).toUpperCase(),
        color: o.kind === "accept" ? "var(--leaf)" : "var(--amber)",
        name: o.contractor.business_name,
        priceLabel: money(o.price),
      };
    }),
    ...visibleInteractive.map((w) => ({
      id: w.id,
      x: w.pin.x,
      y: w.pin.y,
      label: w.initials,
      color: w.extra > 0 ? "var(--amber)" : TONE_COLOR[w.tone] || "var(--leaf)",
      name: t(w.name),
      priceLabel: money(offer + w.extra),
    })),
  ];

  const activeRoutePin = hoveredPinId ? mapPins.find((p) => p.id === hoveredPinId) || null : null;

  const chooseLive = async (o: JobOffer, idx: number) => {
    if (!job) return;
    setBusy(true);
    try {
      const updated = await api.chooseOffer(job.id, o.id);
      setJob(updated);
      onAccept(offerToWorker(o, trade, idx), updated.agreed_price ?? o.price);
    } finally {
      setBusy(false);
    }
  };
  const askChooseLive = (o: JobOffer) => {
    const name = o.contractor.business_name;
    setPendingChoice({ name: { en: name, ur: name }, price: o.price, run: () => chooseLive(o, liveOffers.indexOf(o)) });
  };

  return (
    <div className="space-y-4">
      {/* Live Offer Header Bar with Direct Amount Editing */}
      <div className="rounded-3xl bg-ink text-white p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="relative flex h-3 w-3 shrink-0">
            {arrivedCount < interactivePool.length && (
              <span className="absolute inline-flex h-full w-full rounded-full bg-sun opacity-75 animate-ping" />
            )}
            <span className="relative inline-flex rounded-full h-3 w-3 bg-sun" />
          </span>
          <p className="font-bold flex-1 text-sm sm:text-base">
            {arrivedCount < interactivePool.length
              ? t({
                  en: `Sending your offer to kaarigars near ${areaLabel}…`,
                  ur: `${areaLabel} کے قریب کاریگروں کو آپ کی پیشکش بھیجی جا رہی ہے…`,
                })
              : t({
                  en: `${totalReplies} kaarigar replies near ${areaLabel}. Accept a direct match or counter-offer.`,
                  ur: `${areaLabel} کے قریب ${totalReplies} کاریگروں کے جواب آئے۔ جو پسند ہو قبول کریں۔`,
                })}
          </p>
          <button
            type="button"
            onClick={onEdit}
            className="rounded-full bg-white/15 hover:bg-white/25 px-3 py-1.5 text-xs font-extrabold inline-flex items-center gap-1.5"
          >
            <Pencil className="h-3.5 w-3.5" />
            {t({ en: "Back to setup", ur: "واپس" })}
          </button>
        </div>

        {/* Live Offer Price Stepper + Direct Custom Amount Input */}
        <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={() => updateOfferAmount(offer - 500)}
            className="h-11 w-11 rounded-full border-2 border-white/40 grid place-items-center hover:bg-white/10"
            aria-label="-500"
          >
            <Minus className="h-5 w-5" />
          </button>

          {editingPrice ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number(draftAmount.replace(/[^0-9]/g, ""));
                if (parsed >= 500) updateOfferAmount(parsed);
                setEditingPrice(false);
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
                {t({ en: "Update", ur: "اپڈیٹ" })}
              </button>
            </form>
          ) : (
            <button
              type="button"
              onClick={() => setEditingPrice(true)}
              className="text-center group px-3 py-1 rounded-2xl hover:bg-white/10 transition-colors"
              title={t({ en: "Click to type exact amount", ur: "رقم لکھنے کے لیے کلک کریں" })}
            >
              <p className="text-[11px] font-bold text-white/65 uppercase">
                {t({ en: "Your offer (tap to type)", ur: "آپ کی پیشکش (بدلنے کے لیے ٹیپ کریں)" })}
              </p>
              <p className="text-3xl font-black latin inline-flex items-center gap-1.5">
                {money(job?.agreed_price ?? offer)}
                <Pencil className="h-4 w-4 text-sun opacity-80 group-hover:opacity-100" />
              </p>
            </button>
          )}

          <button
            type="button"
            disabled={busy}
            onClick={() => updateOfferAmount(offer + 500)}
            className="h-11 w-11 rounded-full border-2 border-white/40 grid place-items-center hover:bg-white/10"
            aria-label="+500"
          >
            <Plus className="h-5 w-5" />
          </button>
        </div>
      </div>

      {error && <p className="rounded-xl bg-danger-soft text-danger p-3 text-sm font-bold">{error}</p>}

      {/* Neighbourhood Map showing live replying karigars around your home */}
      <NeighbourhoodMap
        pins={mapPins}
        routeTo={activeRoutePin}
        selectedPinId={hoveredPinId}
        onSelectPin={(p) => setHoveredPinId((prev) => (prev === p.id ? null : p.id))}
        homeLabel={t({ en: "You", ur: "آپ" })}
        areaLabel={areaLabel}
        city={city}
        area={area}
        home={home}
      />

      {/* Transparency bar + Demo toggle */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2">
          <DemoTag />
          <span className="text-xs font-bold text-ink-soft">
            {t({
              en: "Green = accepts your offer directly · Amber = kaarigar's counter-offer amount",
              ur: "سبز = آپ کی پیشکش قبول · سنہری = کاریگر کی اپنی تجویز کردہ رقم",
            })}
          </span>
        </div>
        <button
          type="button"
          onClick={() => setShowDemo((s) => !s)}
          className="text-xs font-extrabold text-sky-dark underline"
        >
          {showDemo
            ? t({ en: "Hide sample offers", ur: "ڈیمو پیشکشیں چھپائیں" })
            : t({ en: "Show sample offers", ur: "ڈیمو پیشکشیں دکھائیں" })}
        </button>
      </div>

      {activeRanked[0] && (
        <AgentRecommendsCard
          top={activeRanked[0]}
          total={activeRanked.length}
          busy={busy}
          onChoose={() => {
            if (rankedLive.length > 0) {
              askChooseLive(rankedLive[0].offer);
              return;
            }
            const w = visibleInteractive.find((x) => x.id === activeRanked[0].offer.id);
            if (w) {
              const p = offer + w.extra;
              setPendingChoice({ name: w.name, price: p, run: () => onAccept(w, p) });
            }
          }}
        />
      )}

      {pendingChoice && (
        <ChooseKaarigarGate
          name={t(pendingChoice.name)}
          price={pendingChoice.price}
          trade={trade}
          busy={busy}
          onCancel={() => setPendingChoice(null)}
          onApprove={async () => {
            const p = pendingChoice;
            try {
              await p.run();
            } finally {
              setPendingChoice(null);
            }
          }}
        />
      )}

      {/* 1. Real Live Backend Offers (from registered karigars on /worker) */}
      {liveOffers.map((o) => {
        const c = o.contractor;
        const chosen = o.status === "accepted";
        const diff = Math.round(o.price - offer);
        const isDirectAccept = o.kind === "accept" || diff <= 0;
        return (
          <div
            key={o.id}
            onMouseEnter={() => setHoveredPinId(`live_${o.id}`)}
            onMouseLeave={() => setHoveredPinId(null)}
            className={`rounded-3xl bg-white border-2 p-4 pop-in ${chosen ? "border-leaf" : "border-ink"}`}
          >
            <div className="flex items-start gap-3">
              <span className="h-14 w-14 shrink-0 rounded-full bg-sky text-white text-lg font-black grid place-items-center border-2 border-ink latin">
                {c.business_name.slice(0, 2).toUpperCase()}
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-black text-ink text-lg">{c.business_name}</p>
                  {c.listing_status === "checkster_verified" ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-leaf-soft text-[#0f6b43] text-xs font-extrabold px-2 py-0.5">
                      <BadgeCheck className="h-3.5 w-3.5" /> {t({ en: "Checkster-Verified", ur: "تصدیق شدہ" })}
                    </span>
                  ) : (
                    <span className="rounded-full bg-sky-soft text-sky-dark text-xs font-extrabold px-2 py-0.5">
                      {t({ en: "Live Karigar", ur: "لائیو کاریگر" })}
                    </span>
                  )}
                </div>
                <p className="text-sm text-ink-soft font-bold flex flex-wrap items-center gap-x-3">
                  {c.rating !== null && (
                    <span className="inline-flex items-center gap-1 latin">
                      <Star className="h-3.5 w-3.5 fill-sun text-sun" /> {c.rating} ({c.review_count})
                    </span>
                  )}
                  <span>
                    {c.experience_years} {t({ en: "yrs", ur: "سال" })}
                  </span>
                  <span>{c.neighbourhood || c.city}</span>
                </p>
              </div>
              <div className="text-end shrink-0">
                <p className={`text-xl font-black latin ${isDirectAccept ? "text-[#0f6b43]" : "text-amber"}`}>{money(o.price)}</p>
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-extrabold ${
                    isDirectAccept ? "bg-leaf-soft text-[#0f6b43]" : "bg-amber-soft text-[#8a5a00]"
                  }`}
                >
                  {isDirectAccept
                    ? t({ en: "Accepts your offer", ur: "آپ کی پیشکش قبول" })
                    : t({ en: `Counter: +${money(diff)}`, ur: `اپنی قیمت: +${money(diff)}` })}
                </span>
              </div>
            </div>

            {!isDirectAccept && (
              <p className="mt-2 text-sm font-bold text-[#8a5a00] bg-amber-soft rounded-xl px-3 py-1.5">
                {t({
                  en: `Kaarigar gave their own amount: ${money(o.price)} (${money(diff)} above your ${money(offer)} offer)`,
                  ur: `کاریگر نے اپنی رقم دی ہے: ${money(o.price)} (آپ کی پیشکش سے ${money(diff)} زیادہ)`,
                })}
              </p>
            )}
            {o.message && <p className="mt-2 rounded-xl bg-cream px-3 py-2 text-sm font-semibold text-ink">“{o.message}”</p>}

            {job?.status === "open" && (
              <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      setJob(await api.rejectOffer(job.id, o.id));
                    } finally {
                      setBusy(false);
                    }
                  }}
                  className="h-12 px-5 rounded-2xl bg-sand hover:bg-line font-extrabold text-ink-soft inline-flex items-center gap-1.5"
                >
                  <X className="h-4 w-4" /> {t({ en: "No thanks", ur: "نہیں شکریہ" })}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => askChooseLive(o)}
                  className="h-12 rounded-2xl bg-leaf hover:brightness-95 text-white font-black text-base sm:text-lg"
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

      {/* 2. Interactive Nearby Kaarigar Offers (Direct Accept & Counter-Offers) */}
      <div className="space-y-3">
        {visibleInteractive.map((w) => {
          const price = offer + w.extra;
          const isRealDir = Boolean((w as { isDirectory?: boolean }).isDirectory);
          const isDirectAccept = w.extra === 0;
          return (
            <div
              key={w.id}
              onMouseEnter={() => setHoveredPinId(w.id)}
              onMouseLeave={() => setHoveredPinId(null)}
              className="rounded-3xl bg-white border-2 border-line hover:border-ink p-4 pop-in transition-colors"
            >
              <div className="flex items-center gap-3">
                <span
                  className={`h-14 w-14 shrink-0 rounded-full ${w.tone} text-white text-lg font-black grid place-items-center border-2 border-ink latin`}
                >
                  {w.initials}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-black text-ink text-lg">{t(w.name)}</p>
                    {isRealDir ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-leaf-soft text-[#0f6b43] text-xs font-extrabold px-2 py-0.5">
                        <BadgeCheck className="h-3.5 w-3.5" /> {t({ en: "Checkster Directory", ur: "چیکسٹر کاریگر" })}
                      </span>
                    ) : (
                      <DemoTag />
                    )}
                  </div>
                  <p className="text-sm text-ink-soft font-bold flex flex-wrap items-center gap-x-3">
                    <span>{t(tradeLabel(w.trade))}</span>
                    <span className="inline-flex items-center gap-1 latin">
                      <Star className="h-3.5 w-3.5 fill-sun text-sun" /> {w.rating} ({w.jobs})
                    </span>
                    <span>
                      {w.years} {t({ en: "yrs", ur: "سال" })}
                    </span>
                  </p>
                </div>
                <div className="text-end shrink-0">
                  <p className={`text-xl font-black latin ${isDirectAccept ? "text-[#0f6b43]" : "text-amber"}`}>{money(price)}</p>
                  <p className="text-xs font-bold text-ink-soft inline-flex items-center gap-1">
                    <Clock className="h-3 w-3" /> {w.eta} {t({ en: "min", ur: "منٹ" })} · <span className="latin">{w.km} km</span>
                  </p>
                </div>
              </div>

              {/* Explicit Direct Accept vs Counter-Offer Banner */}
              {isDirectAccept ? (
                <p className="mt-2 text-sm font-bold text-[#0f6b43] bg-leaf-soft rounded-xl px-3 py-1.5 flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  {t({
                    en: `Directly accepts your offer of ${money(offer)}`,
                    ur: `آپ کی ${money(offer)} کی پیشکش براہِ راست قبول کر رہے ہیں`,
                  })}
                </p>
              ) : (
                <p className="mt-2 text-sm font-bold text-[#8a5a00] bg-amber-soft rounded-xl px-3 py-1.5">
                  {t({
                    en: `Counter offer: gives their price of ${money(price)} (${money(w.extra)} more than your offer)`,
                    ur: `اپنی قیمت دی ہے: ${money(price)} (آپ کی پیشکش سے ${money(w.extra)} زیادہ مانگ رہے ہیں)`,
                  })}
                </p>
              )}

              <div className="mt-3 grid grid-cols-[auto_1fr] gap-2">
                <button
                  type="button"
                  onClick={() => setDeclined((d) => [...d, w.id])}
                  className="h-12 px-5 rounded-2xl bg-sand hover:bg-line font-extrabold text-ink-soft inline-flex items-center gap-1.5"
                >
                  <X className="h-4 w-4" /> {t({ en: "No thanks", ur: "نہیں شکریہ" })}
                </button>
                <button
                  type="button"
                  onClick={() => setPendingChoice({ name: w.name, price, run: () => onAccept(w, price) })}
                  className="h-12 rounded-2xl bg-leaf hover:brightness-95 text-white font-black text-base sm:text-lg"
                >
                  {t({ en: `Accept ${money(price)}`, ur: `${money(price)} قبول کریں` })}
                </button>
              </div>
            </div>
          );
        })}

        {arrivedCount >= interactivePool.length && totalReplies === 0 && (
          <Card className="text-center">
            <p className="font-bold text-ink">
              {t({ en: "No more replies. Try raising or changing your offer.", ur: "مزید جواب نہیں۔ اپنی پیشکش بدل کر دیکھیں۔" })}
            </p>
            <button
              type="button"
              onClick={onEdit}
              className="mt-3 rounded-full border-2 border-ink px-5 py-2 font-extrabold inline-flex items-center gap-2"
            >
              <Send className="h-4 w-4" /> {t({ en: "Change my offer", ur: "پیشکش بدلیں" })}
            </button>
          </Card>
        )}
      </div>

      {/* Cancel live backend bid if posted */}
      {jobId && job?.status === "open" && (
        <div className="flex flex-wrap gap-2 pt-1">
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await api.cancelJob(jobId);
                onResetJob();
              } finally {
                setBusy(false);
              }
            }}
            className="h-10 px-4 rounded-2xl border-2 border-line hover:border-danger text-xs font-extrabold text-ink-soft hover:text-danger"
          >
            {t({ en: "Cancel live bid", ur: "لائیو بولی منسوخ کریں" })}
          </button>
        </div>
      )}
    </div>
  );
}
