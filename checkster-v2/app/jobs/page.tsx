"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MapPin as MapPinIcon, Megaphone, Minus, Navigation, Plus } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { api, type ContractorListing, type Job } from "@/lib/api";
import { CITIES, TRADES, WORKERS, type Trade } from "@/lib/data";
import { SUGGESTED } from "@/components/check/step-workers";
import { NeighbourhoodMap, TONE_COLOR, slotForIndex, type MapPin } from "@/components/check/map";
import { JobOffersPanel } from "@/components/jobs/job-offers";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { DemoTag } from "@/components/site/brand";
import { Chip } from "@/components/check/shell";

const WHEN = [
  { id: "today", label: { en: "Today", ur: "آج" } },
  { id: "tomorrow", label: { en: "Tomorrow", ur: "کل" } },
  { id: "this week", label: { en: "This week", ur: "اس ہفتے" } },
];

export default function JobsPage() {
  const { t, money } = useLang();
  const { user, loading } = useAuth();
  const router = useRouter();

  const [jobs, setJobs] = useState<Job[]>([]);
  const [fetching, setFetching] = useState(true);
  const [trade, setTrade] = useState<Trade>("plumber");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [price, setPrice] = useState(SUGGESTED.plumber);
  const [priceInput, setPriceInput] = useState(String(SUGGESTED.plumber));
  const [city, setCity] = useState("peshawar");
  const [neighbourhood, setNeighbourhood] = useState("Hayatabad");
  const [when, setWhen] = useState("today");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const [nearbyContractors, setNearbyContractors] = useState<ContractorListing[]>([]);
  const [gmapsListings, setGmapsListings] = useState<ContractorListing[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [showSamplePins, setShowSamplePins] = useState(true);

  useEffect(() => {
    setPriceInput(String(price));
  }, [price]);

  const load = useCallback(async () => {
    try {
      setJobs(await api.myJobs());
    } catch {
      /* ignore */
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    if (loading) return;
    if (!user) {
      router.push("/login");
      return;
    }
    setCity(user.city || "peshawar");
    setNeighbourhood(user.neighbourhood || "Hayatabad");
    load();
  }, [user, loading, router, load]);

  useEffect(() => {
    let cancelled = false;
    api
      .discoverContractors({ category: trade, city: city || "peshawar", neighbourhood, lat: coords?.lat, lng: coords?.lng })
      .then((res) => {
        if (cancelled) return;
        setNearbyContractors(res.checkster_contractors || []);
        setGmapsListings(res.google_maps_listings || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [trade, city, neighbourhood, coords]);

  const requestGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {},
    );
  };

  const base = SUGGESTED[trade];
  const low = Math.round((base * 0.7) / 100) * 100;
  const high = Math.round((base * 1.3) / 100) * 100;
  const pct = Math.min(100, Math.max(0, ((price - low) / (high - low)) * 100));
  const areaLabel = `${neighbourhood ? `${neighbourhood}, ` : ""}${city.toUpperCase()}`;

  const mapPins = useMemo<MapPin[]>(() => {
    const pins: MapPin[] = [];
    nearbyContractors.slice(0, 5).forEach((c, idx) => {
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
        sublabel: `${c.distance_km ?? (1.3 + idx * 0.7).toFixed(1)} km · ${money(c.daily_rate || base)}/day`,
        priceLabel: money(c.daily_rate || base),
      });
    });
    gmapsListings.slice(0, 3).forEach((g, idx) => {
      const slot = slotForIndex(nearbyContractors.length + idx);
      pins.push({
        id: g.id,
        x: slot.x,
        y: slot.y,
        lat: g.latitude ?? undefined,
        lng: g.longitude ?? undefined,
        label: g.business_name.slice(0, 2).toUpperCase(),
        color: "var(--amber)",
        name: g.business_name,
        sublabel: "Google Maps",
      });
    });
    if (showSamplePins) {
      [...WORKERS]
        .sort((a, b) => (a.trade === trade ? 0 : 1) - (b.trade === trade ? 0 : 1) || a.km - b.km)
        .slice(0, 4)
        .forEach((w) => {
          pins.push({
            id: w.id,
            x: w.pin.x,
            y: w.pin.y,
            label: w.initials,
            color: TONE_COLOR[w.tone] || "var(--brand)",
            name: `${t(w.name)} (${t({ en: "Sample", ur: "نمونہ" })})`,
            sublabel: `${w.km} km · ~${w.eta} min`,
            priceLabel: money(price + w.extra),
          });
        });
    }
    return pins;
  }, [nearbyContractors, gmapsListings, showSamplePins, trade, price, base, money, t]);

  const selectedPin = mapPins.find((p) => p.id === selectedPinId) || null;

  const post = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const job = await api.createJob({
        trade,
        title: title.trim() || `${trade} repair`,
        description,
        city,
        neighbourhood,
        offered_price: price,
        preferred_time: when,
      });
      setJobs((prev) => [job, ...prev]);
      setTitle("");
      setDescription("");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-cream flex flex-col">
        <SiteHeader />
        <main className="flex-1 grid place-items-center">
          <Loader2 className="h-8 w-8 animate-spin text-brand" />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-3xl px-4 sm:px-6 py-8 space-y-8">
        <div>
          <h1 className="text-3xl font-black text-ink ur-tight flex items-center gap-2">
            <Megaphone className="h-7 w-7 text-brand" /> {t({ en: "Find Kaarigar & Post Your Price", ur: "کاریگر تلاش کریں اور اپنی قیمت لگائیں" })}
          </h1>
          <p className="mt-1 font-semibold text-ink-soft">
            {t({
              en: "See kaarigars near your location on the map, enter your amount, and watch kaarigars accept directly or send their counter-offer.",
              ur: "نقشے پر قریبی کاریگر دیکھیں، اپنی رقم درج کریں، اور کاریگروں کی منظوری یا جوابی قیمت دیکھیں۔",
            })}
          </p>
        </div>

        {/* Nearby Kaarigars Map */}
        <section className="rounded-3xl bg-white border-2 border-ink p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-black text-ink inline-flex items-center gap-1.5">
              <MapPinIcon className="h-5 w-5 text-brand" />
              {t({ en: `Kaarigars near ${areaLabel}`, ur: `${areaLabel} کے قریب کاریگر` })}
            </p>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={requestGps}
                className="rounded-full border border-line hover:border-ink bg-cream px-3 py-1 text-xs font-extrabold text-ink inline-flex items-center gap-1"
              >
                <Navigation className="h-3.5 w-3.5 text-brand" />
                {coords ? t({ en: "GPS active", ur: "GPS فعال" }) : t({ en: "Use GPS", ur: "لوکیشن" })}
              </button>
              <button
                type="button"
                onClick={() => setShowSamplePins((s) => !s)}
                className="text-xs font-extrabold text-sky-dark underline"
              >
                {showSamplePins ? t({ en: "Hide sample pins", ur: "نمونہ پن چھپائیں" }) : t({ en: "Show sample pins", ur: "نمونہ پن دکھائیں" })}
              </button>
            </div>
          </div>

          <NeighbourhoodMap
            pins={mapPins}
            selectedPinId={selectedPinId}
            onSelectPin={(p) => setSelectedPinId((prev) => (prev === p.id ? null : p.id))}
            homeLabel={t({ en: "You", ur: "آپ" })}
            areaLabel={areaLabel}
            city={city}
            area={neighbourhood}
            home={coords}
          />

          {selectedPin && (
            <div className="rounded-2xl bg-sun-soft border border-ink p-3 flex items-center justify-between gap-2">
              <div>
                <p className="font-black text-ink text-sm">{selectedPin.name}</p>
                {selectedPin.sublabel && <p className="text-xs font-bold text-ink-soft latin">{selectedPin.sublabel}</p>}
              </div>
              <button type="button" onClick={() => setSelectedPinId(null)} className="text-xs font-extrabold underline text-ink">
                {t({ en: "Close", ur: "بند کریں" })}
              </button>
            </div>
          )}

          {showSamplePins && (
            <div className="flex items-center gap-2">
              <DemoTag />
              <span className="text-xs font-bold text-ink-soft">
                {t({ en: "Registered Checkster kaarigars + labelled sample pins nearby", ur: "رجسٹرڈ کاریگر اور نشان زد نمونہ پن" })}
              </span>
            </div>
          )}
        </section>

        <form onSubmit={post} className="rounded-3xl bg-white border-2 border-ink p-5 sm:p-6 space-y-5 shadow-[0_6px_0_0_var(--ink)]">
          {error && <p className="rounded-xl bg-danger-soft text-danger p-3 text-sm font-bold">{error}</p>}

          <div>
            <p className="text-sm font-extrabold text-ink-soft mb-2">{t({ en: "Who do you need?", ur: "آپ کو کون چاہیے؟" })}</p>
            <div className="flex flex-wrap gap-2">
              {TRADES.map((tr) => (
                <Chip
                  key={tr.id}
                  active={trade === tr.id}
                  onClick={() => {
                    setTrade(tr.id);
                    setPrice(SUGGESTED[tr.id]);
                  }}
                >
                  {t(tr.label)}
                </Chip>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-extrabold text-ink-soft" htmlFor="j-title">
              {t({ en: "What needs fixing?", ur: "کیا ٹھیک کروانا ہے؟" })}
            </label>
            <input
              id="j-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={200}
              placeholder={t({ en: "e.g. Leaking pipe behind bathroom wall", ur: "مثلاً باتھ روم کی دیوار کے پیچھے پائپ لیک" })}
              className="mt-1 w-full h-12 rounded-2xl border-2 border-line focus:border-ink outline-none px-4 font-bold"
            />
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
              maxLength={1500}
              placeholder={t({ en: "More details (optional)", ur: "مزید تفصیل (اختیاری)" })}
              className="mt-2 w-full rounded-2xl border-2 border-line focus:border-ink outline-none p-3 font-semibold"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-sm font-extrabold text-ink-soft" htmlFor="j-city">
                {t({ en: "City", ur: "شہر" })}
              </label>
              <select
                id="j-city"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="mt-1 w-full h-12 rounded-2xl border-2 border-line px-3 font-bold"
              >
                {CITIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {t(c.label)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-extrabold text-ink-soft" htmlFor="j-area">
                {t({ en: "Neighbourhood", ur: "علاقہ" })}
              </label>
              <input
                id="j-area"
                value={neighbourhood}
                onChange={(e) => setNeighbourhood(e.target.value)}
                className="mt-1 w-full h-12 rounded-2xl border-2 border-line focus:border-ink outline-none px-4 font-bold"
              />
            </div>
          </div>

          <div>
            <p className="text-sm font-extrabold text-ink-soft mb-2">{t({ en: "When?", ur: "کب؟" })}</p>
            <div className="flex flex-wrap gap-2">
              {WHEN.map((w) => (
                <Chip key={w.id} active={when === w.id} onClick={() => setWhen(w.id)}>
                  {t(w.label)}
                </Chip>
              ))}
            </div>
          </div>

          {/* Direct Custom Amount Input + Fair Range */}
          <div className="rounded-2xl bg-cream border-2 border-line p-4 space-y-4">
            <p className="text-sm font-extrabold text-ink-soft text-center">
              {t({ en: "Enter your offer amount", ur: "اپنی پیشکش کی رقم درج کریں" })}
            </p>
            <div className="flex items-center justify-center gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => setPrice((p) => Math.max(500, p - 500))}
                className="h-12 w-12 shrink-0 rounded-full border-2 border-ink bg-white grid place-items-center"
                aria-label="-500"
              >
                <Minus className="h-5 w-5" />
              </button>
              <label className="flex items-center rounded-2xl border-2 border-ink bg-white px-4 h-14 max-w-[14rem] w-full">
                <span className="text-base font-black text-ink-soft me-2 latin">PKR</span>
                <input
                  type="text"
                  inputMode="numeric"
                  value={priceInput}
                  onChange={(e) => {
                    setPriceInput(e.target.value);
                    const n = Number(e.target.value.replace(/[^0-9]/g, ""));
                    if (!Number.isNaN(n) && n >= 100) setPrice(Math.min(10_000_000, n));
                  }}
                  onBlur={() => setPriceInput(String(price))}
                  className="w-full bg-transparent text-3xl font-black text-ink text-center outline-none latin"
                />
              </label>
              <button
                type="button"
                onClick={() => setPrice((p) => p + 500)}
                className="h-12 w-12 shrink-0 rounded-full border-2 border-ink bg-white grid place-items-center"
                aria-label="+500"
              >
                <Plus className="h-5 w-5" />
              </button>
            </div>

            <div>
              <div className="relative h-2.5 rounded-full bg-amber-soft">
                <div className="absolute inset-y-0 start-[20%] end-[20%] rounded-full bg-leaf/70" />
                <span
                  className="absolute -top-1.5 h-5 w-5 rounded-full bg-ink border-2 border-white shadow"
                  style={{ insetInlineStart: `calc(${pct}% - 10px)` }}
                />
              </div>
              <div className="mt-1.5 flex justify-between text-xs font-bold text-ink-soft latin">
                <span>{money(low)}</span>
                <span className="text-[#0f6b43]">{t({ en: "Fair range", ur: "مناسب حد" })}</span>
                <span>{money(high)}</span>
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={busy}
            className="w-full h-14 rounded-2xl bg-brand hover:bg-brand-dark disabled:opacity-50 text-white text-lg font-black inline-flex items-center justify-center gap-2 shadow-[0_4px_0_0_var(--ink)]"
          >
            {busy ? <Loader2 className="h-5 w-5 animate-spin" /> : <Megaphone className="h-5 w-5" />}
            {t({ en: `Send ${money(price)} to nearby kaarigars`, ur: `${money(price)} قریبی کاریگروں کو بھیجیں` })}
          </button>
        </form>

        <section className="space-y-4">
          <h2 className="text-xl font-black text-ink">{t({ en: "Your live bids & kaarigar offers", ur: "آپ کی لائیو بولیاں اور کاریگروں کی پیشکشیں" })}</h2>
          {fetching ? (
            <Loader2 className="h-6 w-6 animate-spin text-brand" />
          ) : jobs.length === 0 ? (
            <div className="rounded-3xl bg-white border-2 border-dashed border-line p-8 text-center font-bold text-ink-soft">
              {t({ en: "No bids yet. Post your first one above.", ur: "ابھی کوئی بولی نہیں۔ اوپر پہلی بولی لگائیں۔" })}
            </div>
          ) : (
            jobs.slice(0, 10).map((j) => <JobOffersPanel key={j.id} jobId={j.id} />)
          )}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
