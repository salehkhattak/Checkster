"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  BadgeCheck,
  Bookmark,
  ClipboardList,
  ExternalLink,
  FileText,
  HardHat,
  MapPin as MapPinIcon,
  Megaphone,
  Navigation,
  Plus,
  Settings,
  Trash2,
  Wrench,
} from "lucide-react";
import { useLang } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import {
  api,
  resolveFileUrl,
  type ContractorListing,
  type Job,
  type Lang3,
  type RepairRequestRecord,
  type SavedInspectionRecord,
} from "@/lib/api";
import { CITIES, TRADES, WORKERS, type Trade } from "@/lib/data";
import { SUGGESTED } from "@/components/check/step-workers";
import { NeighbourhoodMap, TONE_COLOR, slotForIndex, type MapPin } from "@/components/check/map";
import { JobOffersPanel } from "@/components/jobs/job-offers";
import { SiteHeader } from "@/components/site/header";
import { SiteFooter } from "@/components/site/footer";
import { DemoTag, Mascot } from "@/components/site/brand";

export default function DashboardPage() {
  const { t, money } = useLang();
  const { user, loading, logout, refreshUser } = useAuth();
  const router = useRouter();

  const [tab, setTab] = useState<"inspections" | "map" | "requests" | "quotes" | "contractors" | "account">("inspections");
  const [inspections, setInspections] = useState<SavedInspectionRecord[]>([]);
  const [quotations, setQuotations] = useState<Record<string, any>[]>([]);
  const [savedContractors, setSavedContractors] = useState<
    { id: string; contractor_id?: string; google_place_id?: string; snapshot: ContractorListing; created_at: string }[]
  >([]);
  const [requests, setRequests] = useState<RepairRequestRecord[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [fetching, setFetching] = useState(true);

  // Nearby Kaarigars Map state
  const [mapTrade, setMapTrade] = useState<Trade>("plumber");
  const [nearbyContractors, setNearbyContractors] = useState<ContractorListing[]>([]);
  const [gmapsListings, setGmapsListings] = useState<ContractorListing[]>([]);
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [selectedPinId, setSelectedPinId] = useState<string | null>(null);
  const [showSamplePins, setShowSamplePins] = useState(true);

  // Account edit state
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("peshawar");
  const [neighbourhood, setNeighbourhood] = useState("");
  const [prefLang, setPrefLang] = useState<Lang3>("en");
  const [profileMsg, setProfileMsg] = useState("");

  const loadAll = useCallback(async () => {
    setFetching(true);
    try {
      const [iRes, qRes, sRes, rRes, jRes] = await Promise.all([
        api.listInspections(),
        api.listQuotations(),
        api.listSavedContractors(),
        api.listRepairRequests(),
        api.myJobs().catch(() => [] as Job[]),
      ]);
      setInspections(iRes.inspections || []);
      setQuotations(qRes.quotations || []);
      setSavedContractors(sRes.saved || []);
      setRequests(rRes.requests || []);
      setJobs(jRes || []);
    } catch {
      /* ignore */
    } finally {
      setFetching(false);
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      router.push("/login");
      return;
    }
    if (user) {
      setName(user.name);
      setPhone(user.phone || "");
      setCity(user.city || "peshawar");
      setNeighbourhood(user.neighbourhood || "");
      setPrefLang(user.preferred_language || "en");
      loadAll();
    }
  }, [user, loading, router, loadAll]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    api
      .discoverContractors({
        category: mapTrade,
        city: city || user.city || "peshawar",
        neighbourhood: neighbourhood || user.neighbourhood || "Hayatabad",
        lat: coords?.lat,
        lng: coords?.lng,
      })
      .then((res) => {
        if (cancelled) return;
        setNearbyContractors(res.checkster_contractors || []);
        setGmapsListings(res.google_maps_listings || []);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [user, mapTrade, city, neighbourhood, coords]);

  const requestGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {},
    );
  };

  const areaLabel = `${neighbourhood || user?.neighbourhood || "Hayatabad"}, ${(city || user?.city || "peshawar").toUpperCase()}`;
  const baseOffer = SUGGESTED[mapTrade];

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
        sublabel: `${c.distance_km ?? (1.3 + idx * 0.8).toFixed(1)} km · ${money(c.daily_rate || baseOffer)}/day`,
        priceLabel: money(c.daily_rate || baseOffer),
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
        .sort((a, b) => (a.trade === mapTrade ? 0 : 1) - (b.trade === mapTrade ? 0 : 1) || a.km - b.km)
        .slice(0, 4)
        .forEach((w) => {
          pins.push({
            id: w.id,
            x: w.pin.x,
            y: w.pin.y,
            label: w.initials,
            color: TONE_COLOR[w.tone] || "var(--brand)",
            name: `${t(w.name)} (${t({ en: "Sample", ur: "نمونہ" })})`,
            sublabel: `${w.km} km · ~${w.eta} min · ${money(baseOffer + w.extra)}`,
            priceLabel: money(baseOffer + w.extra),
          });
        });
    }
    return pins;
  }, [nearbyContractors, gmapsListings, showSamplePins, mapTrade, baseOffer, money, t]);

  const selectedPin = mapPins.find((p) => p.id === selectedPinId) || null;

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    setProfileMsg("");
    try {
      await api.updateProfile({
        name,
        phone,
        city,
        neighbourhood,
        preferred_language: prefLang,
      });
      await refreshUser();
      setProfileMsg(t({ en: "Profile saved.", ur: "پروفائل محفوظ ہو گیا۔" }));
    } catch (err) {
      setProfileMsg((err as Error).message);
    }
  };

  const handleDeleteInspection = async (id: string) => {
    try {
      await api.deleteInspection(id);
      setInspections((prev) => prev.filter((x) => x.id !== id));
    } catch {
      /* ignore */
    }
  };

  const handleRemoveSaved = async (id: string) => {
    try {
      await api.deleteSavedContractor(id);
      setSavedContractors((prev) => prev.filter((x) => x.id !== id));
    } catch {
      /* ignore */
    }
  };

  const handleDeleteAccount = async () => {
    if (
      !window.confirm(
        t({
          en: "Delete your account and all uploaded photographs and quotations permanently?",
          ur: "کیا آپ واقعی اپنا اکاؤنٹ اور تمام اپ لوڈ کردہ تصاویر مستقل طور پر حذف کرنا چاہتے ہیں؟",
        }),
      )
    )
      return;
    await api.deleteAccount();
    logout();
    router.push("/");
  };

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-cream flex flex-col">
        <SiteHeader />
        <main className="flex-1 grid place-items-center p-8">
          <p className="font-extrabold text-ink-soft">{t({ en: "Loading your dashboard…", ur: "ڈیش بورڈ لوڈ ہو رہا ہے…" })}</p>
        </main>
      </div>
    );
  }

  const totalBidsAndRequests = jobs.length + requests.length;

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-5xl px-4 sm:px-6 py-8 space-y-6">
        <div className="rounded-3xl bg-white border-2 border-ink p-6 flex flex-wrap items-center gap-4">
          <Mascot size={56} />
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl sm:text-3xl font-black text-ink ur-tight">
              {t({ en: `Salaam, ${user.name}`, ur: `السلام علیکم، ${user.name}` })}
            </h1>
            <p className="text-sm font-bold text-ink-soft">
              {user.email} · {user.neighbourhood ? `${user.neighbourhood}, ` : ""}
              {user.city.toUpperCase()} ·{" "}
              <span className="rounded-full bg-sun-soft text-ink px-2.5 py-0.5 text-xs font-extrabold uppercase">
                {user.role}
              </span>
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {user.role === "contractor" && (
              <Link
                href="/worker"
                className="rounded-full bg-sky hover:bg-sky-dark text-white font-extrabold px-4 py-2.5 text-sm inline-flex items-center gap-1.5"
              >
                <HardHat className="h-4 w-4" />
                {t({ en: "Karigar Job Board", ur: "کاریگر جاب بورڈ" })}
              </Link>
            )}
            <Link
              href="/jobs"
              className="rounded-full border-2 border-ink bg-sun-soft hover:bg-sun text-ink font-extrabold px-4 py-2.5 text-sm inline-flex items-center gap-1.5"
            >
              <Megaphone className="h-4 w-4" />
              {t({ en: "Post / View Bids", ur: "بولیاں دیکھیں / لگائیں" })}
            </Link>
            <Link
              href="/check"
              className="rounded-full bg-brand hover:bg-brand-dark text-white font-extrabold px-5 py-2.5 text-sm inline-flex items-center gap-1.5"
            >
              <Plus className="h-4 w-4" />
              {t({ en: "New inspection", ur: "نیا معائنہ" })}
            </Link>
          </div>
        </div>

        {/* Always-visible Homeowner Portal Nearby Kaarigars Map Card */}
        {user.role !== "contractor" && tab !== "map" && (
          <section className="rounded-3xl bg-white border-2 border-ink p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg sm:text-xl font-black text-ink inline-flex items-center gap-1.5">
                  <MapPinIcon className="h-5 w-5 text-brand" />
                  {t({ en: `Kaarigars near ${areaLabel}`, ur: `${areaLabel} کے قریب کاریگر` })}
                </h2>
                <p className="text-xs font-bold text-ink-soft">
                  {t({
                    en: "Tap a trade or pin to preview nearby kaarigars and route, or offer your own price.",
                    ur: "قریبی کاریگر اور راستہ دیکھنے کے لیے پن دبائیں، یا اپنی قیمت کی پیشکش لگائیں۔",
                  })}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={requestGps}
                  className="rounded-full border border-line hover:border-ink bg-cream px-3 py-1.5 text-xs font-extrabold text-ink inline-flex items-center gap-1"
                >
                  <Navigation className="h-3.5 w-3.5 text-brand" />
                  {coords ? t({ en: "GPS active", ur: "GPS فعال" }) : t({ en: "Use GPS", ur: "لوکیشن" })}
                </button>
                <Link
                  href="/jobs"
                  className="rounded-full bg-brand hover:bg-brand-dark text-white px-4 py-1.5 text-xs font-extrabold inline-flex items-center gap-1"
                >
                  <Megaphone className="h-3.5 w-3.5" />
                  {t({ en: "Offer your price", ur: "اپنی قیمت لگائیں" })}
                </Link>
              </div>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {TRADES.map((tr) => (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => setMapTrade(tr.id)}
                  className={`rounded-full border px-3 py-1 text-xs font-extrabold transition-colors ${
                    mapTrade === tr.id ? "bg-ink border-ink text-white" : "bg-cream border-line text-ink hover:border-ink"
                  }`}
                >
                  {t(tr.label)}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowSamplePins((v) => !v)}
                className="ms-auto text-xs font-extrabold text-sky-dark underline"
              >
                {showSamplePins ? t({ en: "Hide sample pins", ur: "نمونہ پن چھپائیں" }) : t({ en: "Show sample pins", ur: "نمونہ پن دکھائیں" })}
              </button>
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
              <div className="rounded-2xl bg-sun-soft border border-ink p-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-black text-ink text-sm">{selectedPin.name}</p>
                  {selectedPin.sublabel && <p className="text-xs font-bold text-ink-soft latin">{selectedPin.sublabel}</p>}
                </div>
                <div className="flex items-center gap-2">
                  <Link href="/jobs" className="rounded-full bg-leaf text-white px-3 py-1 text-xs font-extrabold">
                    {t({ en: "Send offer", ur: "پیشکش بھیجیں" })}
                  </Link>
                  <button type="button" onClick={() => setSelectedPinId(null)} className="text-xs font-extrabold underline text-ink">
                    {t({ en: "Close", ur: "بند کریں" })}
                  </button>
                </div>
              </div>
            )}

            {showSamplePins && (
              <div className="flex items-center gap-2">
                <DemoTag />
                <span className="text-xs font-bold text-ink-soft">
                  {t({ en: "Showing registered Checkster kaarigars + labelled sample pins nearby", ur: "رجسٹرڈ کاریگر اور نشان زد نمونہ پن" })}
                </span>
              </div>
            )}
          </section>
        )}

        {/* Navigation tabs */}
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "inspections", icon: ClipboardList, label: { en: `Inspections (${inspections.length})`, ur: `معائنے (${inspections.length})` } },
              { id: "map", icon: MapPinIcon, label: { en: `Nearby Kaarigars (${mapPins.length})`, ur: `قریبی کاریگر (${mapPins.length})` } },
              { id: "requests", icon: Wrench, label: { en: `Bids & Requests (${totalBidsAndRequests})`, ur: `بولیاں اور درخواستیں (${totalBidsAndRequests})` } },
              { id: "quotes", icon: FileText, label: { en: `Quotations (${quotations.length})`, ur: `تخمینے (${quotations.length})` } },
              { id: "contractors", icon: Bookmark, label: { en: `Saved Kaarigars (${savedContractors.length})`, ur: `محفوظ کاریگر (${savedContractors.length})` } },
              { id: "account", icon: Settings, label: { en: "Account & Privacy", ur: "اکاؤنٹ اور رازداری" } },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-full border-2 px-4 py-2 text-sm font-extrabold inline-flex items-center gap-1.5 transition-colors ${
                  active ? "bg-ink border-ink text-white" : "bg-white border-line text-ink hover:border-ink"
                }`}
              >
                <Icon className="h-4 w-4" />
                {t(item.label)}
              </button>
            );
          })}
        </div>

        {/* Tab: Inspections */}
        {tab === "inspections" && (
          <div className="space-y-4">
            {fetching ? (
              <p className="text-ink-soft font-bold">{t({ en: "Loading inspections…", ur: "معائنے لوڈ ہو رہے ہیں…" })}</p>
            ) : inspections.length === 0 ? (
              <div className="rounded-3xl bg-white border-2 border-dashed border-line p-10 text-center">
                <p className="text-lg font-black text-ink">
                  {t({ en: "No saved inspections yet", ur: "ابھی کوئی معائنہ محفوظ نہیں" })}
                </p>
                <p className="mt-1 text-sm font-bold text-ink-soft">
                  {t({ en: "Upload a photo of a home problem to get an AI-assisted inspection.", ur: "گھر کے کسی مسئلے کی تصویر اپ لوڈ کر کے معائنہ شروع کریں۔" })}
                </p>
                <Link
                  href="/check"
                  className="mt-4 inline-flex items-center gap-2 rounded-full bg-brand text-white font-extrabold px-6 py-3"
                >
                  {t({ en: "Start your first inspection", ur: "پہلا معائنہ شروع کریں" })}
                  <ArrowRight className="h-4 w-4 flip-rtl" />
                </Link>
              </div>
            ) : (
              inspections.map((insp) => (
                <div key={insp.id} className="rounded-3xl bg-white border-2 border-line p-5 flex flex-col sm:flex-row gap-4 items-start sm:items-center">
                  {insp.image_urls?.[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={resolveFileUrl(insp.image_urls[0])}
                      alt="Inspection thumbnail"
                      className="h-24 w-32 rounded-2xl object-cover border border-ink shrink-0 bg-sand"
                    />
                  ) : (
                    <div className="h-24 w-32 rounded-2xl bg-sand border border-line grid place-items-center text-xs font-extrabold text-ink-soft shrink-0">
                      {insp.issue_category}
                    </div>
                  )}
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-sun-soft border border-ink px-2.5 py-0.5 text-xs font-extrabold text-ink uppercase">
                        {insp.issue_category}
                      </span>
                      <span className="rounded-full bg-leaf-soft text-[#0f6b43] px-2.5 py-0.5 text-xs font-extrabold">
                        {insp.status.replace(/_/g, " ")}
                      </span>
                      <span className="text-xs font-bold text-ink-soft latin">{insp.id}</span>
                    </div>
                    <h3 className="text-lg font-black text-ink">
                      {insp.diagnosis || insp.initial_analysis?.summary_en || insp.description || t({ en: "Home Inspection", ur: "گھر کا معائنہ" })}
                    </h3>
                    <p className="text-xs font-bold text-ink-soft">
                      {insp.room} · {insp.city} · {insp.area_sqft} sq ft · {new Date(insp.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 self-end sm:self-center">
                    <Link
                      href={`/check?id=${encodeURIComponent(insp.id)}`}
                      className="rounded-2xl bg-ink hover:bg-black text-white font-extrabold px-4 py-2.5 text-sm inline-flex items-center gap-1.5"
                    >
                      {t({ en: "Resume / Report", ur: "جاری رکھیں / رپورٹ" })}
                      <ArrowRight className="h-4 w-4 flip-rtl" />
                    </Link>
                    <button
                      type="button"
                      onClick={() => handleDeleteInspection(insp.id)}
                      className="h-10 w-10 rounded-xl border border-line hover:border-danger text-ink-soft hover:text-danger grid place-items-center"
                      title={t({ en: "Delete inspection", ur: "حذف کریں" })}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab: Nearby Kaarigars Map & Directory */}
        {tab === "map" && (
          <div className="space-y-4">
            <div className="rounded-3xl bg-white border-2 border-ink p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-xl font-black text-ink inline-flex items-center gap-2">
                  <MapPinIcon className="h-5 w-5 text-brand" />
                  {t({ en: `Nearby Kaarigars Map — ${areaLabel}`, ur: `${areaLabel} — قریبی کاریگروں کا نقشہ` })}
                </h2>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={requestGps}
                    className="rounded-full border border-line hover:border-ink bg-cream px-3 py-1.5 text-xs font-extrabold text-ink inline-flex items-center gap-1"
                  >
                    <Navigation className="h-3.5 w-3.5 text-brand" />
                    {coords ? t({ en: "Using GPS", ur: "GPS فعال" }) : t({ en: "Use my location", ur: "میری لوکیشن" })}
                  </button>
                  <Link
                    href="/jobs"
                    className="rounded-full bg-brand hover:bg-brand-dark text-white px-4 py-1.5 text-xs font-extrabold inline-flex items-center gap-1"
                  >
                    <Megaphone className="h-3.5 w-3.5" />
                    {t({ en: "Post offer amount", ur: "اپنی رقم لگائیں" })}
                  </Link>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {TRADES.map((tr) => (
                  <button
                    key={tr.id}
                    type="button"
                    onClick={() => setMapTrade(tr.id)}
                    className={`rounded-full border-2 px-3.5 py-1.5 text-xs font-extrabold ${
                      mapTrade === tr.id ? "bg-ink border-ink text-white" : "bg-white border-line text-ink hover:border-ink"
                    }`}
                  >
                    {t(tr.label)}
                  </button>
                ))}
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

              <div className="grid gap-3 sm:grid-cols-2">
                {nearbyContractors.map((c) => (
                  <div key={c.id} className="rounded-2xl border-2 border-line p-4 flex items-center justify-between gap-3">
                    <div>
                      <p className="font-black text-ink">{c.business_name}</p>
                      <p className="text-xs font-bold text-ink-soft">
                        {c.neighbourhood ? `${c.neighbourhood}, ` : ""}
                        {c.city} · {c.experience_years} yrs · <span className="latin">{money(c.daily_rate || 2000)}/day</span>
                      </p>
                    </div>
                    <Link href="/jobs" className="rounded-xl bg-leaf text-white px-3 py-2 text-xs font-black whitespace-nowrap">
                      {t({ en: "Offer price", ur: "پیشکش بھیجیں" })}
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Tab: Quotations */}
        {tab === "quotes" && (
          <div className="space-y-4">
            {quotations.length === 0 ? (
              <div className="rounded-3xl bg-white border-2 border-dashed border-line p-10 text-center">
                <p className="text-lg font-black text-ink">
                  {t({ en: "No uploaded contractor quotations yet", ur: "ابھی کوئی ٹھیکیدار کا تخمینہ اپ لوڈ نہیں ہوا" })}
                </p>
              </div>
            ) : (
              quotations.map((q) => (
                <div key={q.id} className="rounded-3xl bg-white border-2 border-line p-5 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-lg font-black text-ink">
                        {q.contractor_name || t({ en: "Contractor Quotation", ur: "ٹھیکیدار کا تخمینہ" })}
                      </p>
                      <p className="text-xs font-bold text-ink-soft">
                        {q.created_at ? new Date(q.created_at).toLocaleDateString() : ""} · {q.line_items?.length || 0}{" "}
                        {t({ en: "line items", ur: "آئٹمز" })}
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="text-xs font-bold text-ink-soft">{t({ en: "Audited sum", ur: "آڈٹ شدہ جوڑ" })}</p>
                      <p className="text-xl font-black text-ink latin">{money(q.audited_total || 0)}</p>
                    </div>
                  </div>
                  {q.findings?.length > 0 && (
                    <p className="text-sm font-bold text-[#8a5a00] bg-amber-soft rounded-xl px-3 py-1.5">
                      {q.findings.length} {t({ en: "audit findings recorded", ur: "آڈٹ نکات ملے" })}
                    </p>
                  )}
                  {q.inspection_id && (
                    <Link
                      href={`/check?id=${encodeURIComponent(q.inspection_id)}`}
                      className="inline-flex items-center gap-1 text-sm font-extrabold text-sky-dark hover:underline"
                    >
                      {t({ en: "Open linked inspection report", ur: "منسلک معائنہ رپورٹ کھولیں" })}
                      <ArrowRight className="h-3.5 w-3.5 flip-rtl" />
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>
        )}

        {/* Tab: Saved Contractors */}
        {tab === "contractors" && (
          <div className="space-y-3">
            {savedContractors.length === 0 ? (
              <div className="rounded-3xl bg-white border-2 border-dashed border-line p-10 text-center">
                <p className="text-lg font-black text-ink">
                  {t({ en: "No saved contractors yet", ur: "ابھی کوئی کاریگر محفوظ نہیں" })}
                </p>
              </div>
            ) : (
              savedContractors.map((item) => {
                const c = item.snapshot;
                return (
                  <div key={item.id} className="rounded-3xl bg-white border-2 border-line p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-lg font-black text-ink">{c.business_name}</p>
                        {c.listing_status === "checkster_verified" ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-leaf-soft text-[#0f6b43] text-xs font-extrabold px-2.5 py-0.5">
                            <BadgeCheck className="h-3.5 w-3.5" />
                            {t({ en: "Checkster Verified", ur: "چیکسٹر تصدیق شدہ" })}
                          </span>
                        ) : c.listing_status === "checkster_registered" ? (
                          <span className="rounded-full bg-sky-soft text-sky-dark text-xs font-extrabold px-2.5 py-0.5">
                            {t({ en: "Checkster Registered", ur: "چیکسٹر رجسٹرڈ" })}
                          </span>
                        ) : (
                          <span className="rounded-full bg-amber-soft text-[#8a5a00] text-xs font-extrabold px-2.5 py-0.5">
                            {t({ en: "Google Maps Listed (External)", ur: "گوگل میپس لسٹنگ (بیرونی)" })}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold text-ink-soft">
                        {(c.service_categories || []).join(", ")} · {c.address || c.city}
                        {c.phone ? ` · ${c.phone}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {c.google_maps_url && (
                        <a
                          href={c.google_maps_url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-xl border border-line px-3 py-1.5 text-xs font-extrabold text-ink inline-flex items-center gap-1"
                        >
                          Google Maps <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => handleRemoveSaved(item.id)}
                        className="h-9 w-9 rounded-xl border border-line hover:border-danger text-ink-soft hover:text-danger grid place-items-center"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* Tab: Live Bids & Repair Requests */}
        {tab === "requests" && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-xl font-black text-ink">
                {t({ en: "Your Live Kaarigar Bids & Offers", ur: "آپ کی لائیو بولیاں اور کاریگروں کی پیشکشیں" })}
              </h2>
              <Link
                href="/jobs"
                className="rounded-full bg-brand hover:bg-brand-dark text-white px-4 py-2 text-xs font-extrabold inline-flex items-center gap-1.5"
              >
                <Plus className="h-4 w-4" />
                {t({ en: "Post new offer", ur: "نئی پیشکش لگائیں" })}
              </Link>
            </div>

            {jobs.length === 0 && requests.length === 0 ? (
              <div className="rounded-3xl bg-white border-2 border-dashed border-line p-10 text-center space-y-3">
                <p className="text-lg font-black text-ink">
                  {t({ en: "No active bids or repair requests yet", ur: "ابھی کوئی بولی یا مرمت کی درخواست نہیں" })}
                </p>
                <Link
                  href="/jobs"
                  className="inline-flex items-center gap-2 rounded-full bg-brand text-white font-extrabold px-5 py-2.5 text-sm"
                >
                  <Megaphone className="h-4 w-4" />
                  {t({ en: "Enter your amount & find a kaarigar", ur: "اپنی رقم درج کریں اور کاریگر تلاش کریں" })}
                </Link>
              </div>
            ) : (
              <>
                {jobs.map((j) => (
                  <JobOffersPanel key={j.id} jobId={j.id} />
                ))}
                {requests.map((r) => (
                  <div key={r.id} className="rounded-3xl bg-white border-2 border-line p-4 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="rounded-full bg-sun-soft px-2.5 py-0.5 text-xs font-extrabold text-ink uppercase">
                          {r.trade}
                        </span>
                        <span className="rounded-full bg-leaf-soft text-[#0f6b43] px-2.5 py-0.5 text-xs font-extrabold uppercase">
                          {r.status}
                        </span>
                      </div>
                      <p className="mt-1 text-lg font-black text-ink">{r.title}</p>
                      <p className="text-xs font-bold text-ink-soft">
                        {r.neighbourhood ? `${r.neighbourhood}, ` : ""}
                        {r.city} · {r.scheduled_date || t({ en: "Flexible", ur: "جلد" })}
                      </p>
                    </div>
                    <div className="text-end">
                      <p className="text-xs font-bold text-ink-soft">{t({ en: "Offered price", ur: "پیشکش" })}</p>
                      <p className="text-xl font-black text-ink latin">{money(r.offered_price)}</p>
                      {r.counter_price && (
                        <p className="text-xs font-extrabold text-amber">
                          {t({ en: "Counter offer:", ur: "کاریگر کی قیمت:" })} {money(r.counter_price)}
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {/* Tab: Account & Privacy */}
        {tab === "account" && (
          <div className="grid gap-6 md:grid-cols-2">
            <form onSubmit={handleSaveProfile} className="rounded-3xl bg-white border-2 border-line p-6 space-y-4">
              <h2 className="text-xl font-black text-ink">{t({ en: "Account Settings", ur: "اکاؤنٹ کی ترتیبات" })}</h2>
              {profileMsg && (
                <p className="rounded-xl bg-leaf-soft text-[#0f6b43] px-3 py-2 text-sm font-bold">{profileMsg}</p>
              )}
              <div>
                <label className="block text-sm font-extrabold text-ink">{t({ en: "Full name", ur: "پورا نام" })}</label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-1 w-full h-11 rounded-xl border-2 border-line focus:border-ink outline-none px-3 font-bold"
                />
              </div>
              <div>
                <label className="block text-sm font-extrabold text-ink">{t({ en: "Phone", ur: "فون نمبر" })}</label>
                <input
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="mt-1 w-full h-11 rounded-xl border-2 border-line focus:border-ink outline-none px-3 font-bold latin"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-sm font-extrabold text-ink">{t({ en: "City", ur: "شہر" })}</label>
                  <select
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    className="mt-1 w-full h-11 rounded-xl border-2 border-line focus:border-ink outline-none px-3 font-bold"
                  >
                    {CITIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {t(c.label)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-extrabold text-ink">{t({ en: "Neighbourhood", ur: "علاقہ" })}</label>
                  <input
                    value={neighbourhood}
                    onChange={(e) => setNeighbourhood(e.target.value)}
                    className="mt-1 w-full h-11 rounded-xl border-2 border-line focus:border-ink outline-none px-3 font-bold"
                  />
                </div>
              </div>
              <button
                type="submit"
                className="w-full h-12 rounded-2xl bg-ink text-white font-black"
              >
                {t({ en: "Save changes", ur: "تبدیلیاں محفوظ کریں" })}
              </button>
            </form>

            <div className="rounded-3xl bg-white border-2 border-line p-6 space-y-4">
              <h2 className="text-xl font-black text-ink">{t({ en: "Privacy & Data Controls", ur: "رازداری اور ڈیٹا کنٹرول" })}</h2>
              <p className="text-sm text-ink-soft font-semibold leading-relaxed">
                {t({
                  en: "Your uploaded home photographs and contractor quotations are stored in private storage with expiring signed URLs and are stripped of GPS EXIF metadata before AI analysis.",
                  ur: "آپ کی اپ لوڈ کردہ تصاویر اور تخمینے نجی سٹوریج میں محفوظ ہوتے ہیں اور تجزیے سے پہلے ان سے GPS ڈیٹا ہٹا دیا جاتا ہے۔",
                })}
              </p>
              <button
                type="button"
                onClick={handleDeleteAccount}
                className="w-full h-12 rounded-2xl border-2 border-danger bg-danger-soft text-danger font-black hover:bg-danger hover:text-white transition-colors"
              >
                {t({ en: "Delete my account & all uploaded files", ur: "میرا اکاؤنٹ اور تمام فائلیں حذف کریں" })}
              </button>
            </div>
          </div>
        )}
      </main>
      <SiteFooter />
    </div>
  );
}
