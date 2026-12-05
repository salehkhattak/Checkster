"use client";

import { useState } from "react";
import { ShareLocation } from "@/components/check/share-location";
import type { LatLng } from "@/lib/geo";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, HardHat } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { api } from "@/lib/api";
import { CITIES, TRADES, type Trade } from "@/lib/data";
import { SiteHeader } from "@/components/site/header";
import { Mascot } from "@/components/site/brand";
import { TradePicture } from "@/components/site/illustrations";

const input = "mt-1 w-full h-12 rounded-2xl border-2 border-line focus:border-ink outline-none px-4 font-bold bg-cream/40";

export default function KarigarRegisterPage() {
  const { t } = useLang();
  const { register } = useAuth();
  const router = useRouter();

  const [name, setName] = useState("");
  const [business, setBusiness] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [trades, setTrades] = useState<Trade[]>([]);
  const [city, setCity] = useState("peshawar");
  const [neighbourhood, setNeighbourhood] = useState("");
  const [years, setYears] = useState(5);
  const [rate, setRate] = useState(2000);
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [loc, setLoc] = useState<LatLng | null>(null);
  const [busy, setBusy] = useState(false);

  const toggle = (id: Trade) => setTrades((x) => (x.includes(id) ? x.filter((y) => y !== id) : [...x, id]));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (trades.length === 0) {
      setError(t({ en: "Tap at least one kind of work you do.", ur: "کم از کم ایک کام منتخب کریں۔" }));
      return;
    }
    if (phone.replace(/\D/g, "").length < 10) {
      setError(t({ en: "Please enter a valid mobile number (10+ digits).", ur: "براہ کرم درست موبائل نمبر لکھیں۔" }));
      return;
    }
    setBusy(true);
    try {
      await register({ name, email, password, phone, city, neighbourhood, preferred_language: "en", role: "contractor" });
      try {
        await api.registerContractor({
          business_name: business.trim() || `${name.trim()} (${trades.join(", ")})`,
          owner_name: name.trim(),
          phone: phone.trim(),
          service_categories: trades,
          experience_years: years,
          daily_rate: rate,
          description: description.trim(),
          city,
          neighbourhood,
          working_areas: neighbourhood ? [neighbourhood] : [],
          is_available: true,
          latitude: loc?.lat,
          longitude: loc?.lng,
        });
      } catch {
        /* account exists; the karigar portal lets them finish the profile */
      }
      router.push("/worker");
    } catch (err) {
      setError((err as Error).message || "Registration failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#f2f8fd] flex flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-2xl px-4 py-10">
        <div className="rounded-3xl bg-white border-2 border-ink p-6 sm:p-8 shadow-[0_6px_0_0_var(--ink)]">
          <div className="flex items-center gap-3">
            <Mascot size={48} />
            <div>
              <h1 className="text-2xl font-black text-ink ur-tight flex items-center gap-2">
                <HardHat className="h-6 w-6 text-sky" /> {t({ en: "Karigar sign up", ur: "کاریگر رجسٹریشن" })}
              </h1>
              <p className="text-sm font-bold text-ink-soft">
                {t({ en: "Get live jobs from homeowners near you", ur: "اپنے قریب گھر والوں سے لائیو کام حاصل کریں" })}
              </p>
            </div>
          </div>

          {error && <div className="mt-4 rounded-2xl bg-danger-soft border border-danger p-3 text-sm font-bold text-danger">{error}</div>}

          <form onSubmit={submit} className="mt-6 space-y-5">
            <div>
              <p className="text-sm font-extrabold text-ink mb-2">{t({ en: "What work do you do? (tap one or more)", ur: "آپ کیا کام کرتے ہیں؟ (ایک یا زیادہ چنیں)" })}</p>
              <div className="grid grid-cols-3 gap-2">
                {TRADES.map((tr) => {
                  const on = trades.includes(tr.id);
                  return (
                    <button key={tr.id} type="button" onClick={() => toggle(tr.id)} aria-pressed={on} className={`relative rounded-2xl border-2 p-2 flex flex-col items-center text-center ${on ? "border-ink bg-sky-soft" : "border-line bg-white hover:border-ink"}`}>
                      {on && <CheckCircle2 className="absolute top-1.5 end-1.5 h-5 w-5 text-sky" />}
                      <TradePicture trade={tr.id} size={56} bg={on ? "#fff" : "var(--sky-soft)"} />
                      <span className="mt-1 text-xs sm:text-sm font-extrabold text-ink leading-tight ur-tight">{t(tr.label)}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-extrabold text-ink" htmlFor="k-name">{t({ en: "Your full name", ur: "آپ کا نام" })}</label>
                <input id="k-name" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} placeholder="Ustad Rahim Khan" className={input} />
              </div>
              <div>
                <label className="block text-sm font-extrabold text-ink" htmlFor="k-biz">{t({ en: "Shop / business name (optional)", ur: "دکان کا نام (اختیاری)" })}</label>
                <input id="k-biz" value={business} onChange={(e) => setBusiness(e.target.value)} placeholder="Rahim Plumbing Works" className={input} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-extrabold text-ink" htmlFor="k-phone">{t({ en: "Mobile number", ur: "موبائل نمبر" })}</label>
                <input id="k-phone" type="tel" required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0300 1234567" className={`${input} latin`} />
              </div>
              <div>
                <label className="block text-sm font-extrabold text-ink" htmlFor="k-email">{t({ en: "Email", ur: "ای میل" })}</label>
                <input id="k-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} latin`} />
              </div>
            </div>
            <p className="-mt-3 text-xs font-semibold text-ink-soft">
              {t({ en: "Homeowners only see your number after they choose your offer.", ur: "گھر والے آپ کا نمبر صرف آپ کی پیشکش منتخب کرنے کے بعد دیکھتے ہیں۔" })}
            </p>

            <div>
              <label className="block text-sm font-extrabold text-ink" htmlFor="k-pass">{t({ en: "Password (min 6 characters)", ur: "پاس ورڈ (کم از کم 6 حروف)" })}</label>
              <input id="k-pass" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-extrabold text-ink" htmlFor="k-city">{t({ en: "City you work in", ur: "آپ کس شہر میں کام کرتے ہیں" })}</label>
                <select id="k-city" value={city} onChange={(e) => setCity(e.target.value)} className={input}>
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>{t(c.label)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-extrabold text-ink" htmlFor="k-area">{t({ en: "Neighbourhood", ur: "علاقہ" })}</label>
                <input id="k-area" value={neighbourhood} onChange={(e) => setNeighbourhood(e.target.value)} placeholder="Hayatabad" className={input} />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-extrabold text-ink" htmlFor="k-years">{t({ en: "Years of experience", ur: "تجربہ (سال)" })}</label>
                <input id="k-years" type="number" min={0} max={60} value={years} onChange={(e) => setYears(Math.max(0, Math.min(60, Number(e.target.value) || 0)))} className={`${input} latin`} />
              </div>
              <div>
                <label className="block text-sm font-extrabold text-ink" htmlFor="k-rate">{t({ en: "Daily rate (Rs)", ur: "یومیہ ریٹ (روپے)" })}</label>
                <input id="k-rate" type="number" min={500} step={100} value={rate} onChange={(e) => setRate(Math.max(500, Number(e.target.value) || 500))} className={`${input} latin`} />
              </div>
            </div>

            <div>
              <label className="block text-sm font-extrabold text-ink" htmlFor="k-desc">{t({ en: "About your work", ur: "اپنے کام کے بارے میں" })}</label>
              <textarea id="k-desc" rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder={t({ en: "e.g. Pipe leak detection, bathroom seepage, pressure testing", ur: "مثلاً پائپ لیک، باتھ روم کی سیلن، پریشر ٹیسٹ" })} className="mt-1 w-full rounded-2xl border-2 border-line focus:border-ink outline-none p-3 font-bold bg-cream/40" />
            </div>

            <ShareLocation onChange={setLoc} />

            <button type="submit" disabled={busy} className="w-full h-14 rounded-2xl bg-sky hover:bg-sky-dark disabled:opacity-50 text-white text-lg font-black inline-flex items-center justify-center gap-2 shadow-[0_4px_0_0_var(--ink)]">
              <HardHat className="h-5 w-5" />
              {busy ? t({ en: "Creating account…", ur: "اکاؤنٹ بن رہا ہے…" }) : t({ en: "Create karigar account", ur: "کاریگر اکاؤنٹ بنائیں" })}
            </button>
          </form>

          <p className="mt-6 text-center text-sm font-bold text-ink-soft">
            {t({ en: "Looking for a repair instead?", ur: "کیا آپ کو مرمت چاہیے؟" })}{" "}
            <Link href="/register/user" className="text-brand-dark font-extrabold underline">{t({ en: "User sign up", ur: "صارف رجسٹریشن" })}</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
