"use client";

import { useState } from "react";
import type { FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { useAuth } from "@/lib/auth-context";
import { CITIES } from "@/lib/data";
import type { Lang3 } from "@/lib/api";
import { SiteHeader } from "@/components/site/header";
import { Mascot } from "@/components/site/brand";

const input = "mt-1 w-full h-12 rounded-2xl border-2 border-line focus:border-ink outline-none px-4 font-bold bg-cream/40";

export default function UserRegisterPage() {
  const { t } = useLang();
  const { register } = useAuth();
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("peshawar");
  const [neighbourhood, setNeighbourhood] = useState("");
  const [lang, setLang] = useState<Lang3>("en");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      await register({ name, email, password, phone, city, neighbourhood, preferred_language: lang, role: "homeowner" });
      router.push("/dashboard");
    } catch (err) {
      setError((err as Error).message || "Registration failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-lg px-4 py-10">
        <div className="rounded-3xl bg-white border-2 border-ink p-6 sm:p-8 shadow-[0_6px_0_0_var(--ink)]">
          <div className="flex items-center gap-3">
            <Mascot size={48} />
            <div>
              <h1 className="text-2xl font-black text-ink ur-tight">{t({ en: "User sign up", ur: "صارف رجسٹریشن" })}</h1>
              <p className="text-sm font-bold text-ink-soft">
                {t({ en: "Inspect problems, audit quotes, and post your price for kaarigars", ur: "مسئلے چیک کریں، تخمینے جانچیں اور کاریگروں کے لیے اپنی قیمت لگائیں" })}
              </p>
            </div>
          </div>

          {error && <div className="mt-4 rounded-2xl bg-danger-soft border border-danger p-3 text-sm font-bold text-danger">{error}</div>}

          <form onSubmit={submit} className="mt-6 space-y-4">
            <div>
              <label className="block text-sm font-extrabold text-ink" htmlFor="u-name">{t({ en: "Full name", ur: "پورا نام" })}</label>
              <input id="u-name" required minLength={2} value={name} onChange={(e) => setName(e.target.value)} className={input} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-extrabold text-ink" htmlFor="u-email">{t({ en: "Email", ur: "ای میل" })}</label>
                <input id="u-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={`${input} latin`} />
              </div>
              <div>
                <label className="block text-sm font-extrabold text-ink" htmlFor="u-phone">{t({ en: "Phone", ur: "فون نمبر" })}</label>
                <input id="u-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0300 1234567" className={`${input} latin`} />
              </div>
            </div>
            <p className="-mt-2 text-xs font-semibold text-ink-soft">
              {t({ en: "Your phone is only shared with the karigar you choose.", ur: "آپ کا فون صرف اسی کاریگر کو دکھایا جاتا ہے جسے آپ منتخب کریں۔" })}
            </p>
            <div>
              <label className="block text-sm font-extrabold text-ink" htmlFor="u-pass">{t({ en: "Password (min 6 characters)", ur: "پاس ورڈ (کم از کم 6 حروف)" })}</label>
              <input id="u-pass" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} className={input} />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-sm font-extrabold text-ink" htmlFor="u-city">{t({ en: "City", ur: "شہر" })}</label>
                <select id="u-city" value={city} onChange={(e) => setCity(e.target.value)} className={input}>
                  {CITIES.map((c) => (
                    <option key={c.id} value={c.id}>{t(c.label)}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-extrabold text-ink" htmlFor="u-area">{t({ en: "Neighbourhood", ur: "علاقہ" })}</label>
                <input id="u-area" value={neighbourhood} onChange={(e) => setNeighbourhood(e.target.value)} placeholder="Hayatabad Phase 3" className={input} />
              </div>
            </div>
            <div>
              <p className="text-sm font-extrabold text-ink mb-1">{t({ en: "Preferred language", ur: "پسندیدہ زبان" })}</p>
              <div className="grid grid-cols-3 gap-2">
                {([{ id: "en", label: "English" }, { id: "ur", label: "اردو" }, { id: "roman_ur", label: "Roman Urdu" }] as const).map((l) => (
                  <button key={l.id} type="button" onClick={() => setLang(l.id)} className={`rounded-2xl border-2 py-2 text-sm font-extrabold ${lang === l.id ? "border-ink bg-ink text-white" : "border-line bg-white text-ink"}`}>
                    {l.label}
                  </button>
                ))}
              </div>
            </div>
            <button type="submit" disabled={busy} className="w-full h-14 rounded-2xl bg-brand hover:bg-brand-dark disabled:opacity-50 text-white text-lg font-black inline-flex items-center justify-center gap-2 shadow-[0_4px_0_0_var(--ink)]">
              <UserPlus className="h-5 w-5" />
              {busy ? t({ en: "Creating account…", ur: "اکاؤنٹ بن رہا ہے…" }) : t({ en: "Create user account", ur: "صارف اکاؤنٹ بنائیں" })}
            </button>
          </form>

          <p className="mt-6 text-center text-sm font-bold text-ink-soft">
            {t({ en: "Are you a plumber, mistri or painter?", ur: "کیا آپ پلمبر، مستری یا پینٹر ہیں؟" })}{" "}
            <Link href="/register/karigar" className="text-sky-dark font-extrabold underline">{t({ en: "Karigar sign up", ur: "کاریگر رجسٹریشن" })}</Link>
          </p>
        </div>
      </main>
    </div>
  );
}
