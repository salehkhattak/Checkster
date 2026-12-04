"use client";

import Link from "next/link";
import { ArrowRight, HardHat, Home } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { SiteHeader } from "@/components/site/header";
import { Mascot } from "@/components/site/brand";

export default function RegisterChooserPage() {
  const { t } = useLang();
  return (
    <div className="min-h-screen bg-cream flex flex-col">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-3xl px-4 py-10">
        <div className="flex items-center gap-3">
          <Mascot size={52} />
          <div>
            <h1 className="text-2xl sm:text-3xl font-black text-ink ur-tight">
              {t({ en: "Join Checkster", ur: "چیکسٹر میں شامل ہوں" })}
            </h1>
            <p className="text-sm font-bold text-ink-soft">
              {t({ en: "Choose how you will use Checkster", ur: "بتائیں آپ چیکسٹر کیسے استعمال کریں گے" })}
            </p>
          </div>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2">
          <Link
            href="/register/user"
            className="group rounded-3xl bg-white border-2 border-ink p-6 shadow-[0_6px_0_0_var(--ink)] hover:-translate-y-0.5 transition-transform"
          >
            <span className="h-14 w-14 rounded-full bg-brand text-white grid place-items-center">
              <Home className="h-7 w-7" />
            </span>
            <h2 className="mt-4 text-xl font-black text-ink ur-tight">{t({ en: "I need a repair", ur: "مجھے مرمت چاہیے" })}</h2>
            <p className="mt-1 font-semibold text-ink-soft">
              {t({
                en: "Homeowner account. Get an AI inspection, audit quotes, and post your own price — kaarigars reply with offers.",
                ur: "گھر کے مالک کا اکاؤنٹ۔ اے آئی معائنہ کروائیں، تخمینے چیک کریں اور اپنی قیمت لگائیں — کاریگر پیشکش بھیجیں گے۔",
              })}
            </p>
            <span className="mt-4 inline-flex items-center gap-2 font-extrabold text-brand-dark">
              {t({ en: "Sign up as a user", ur: "صارف کے طور پر رجسٹر کریں" })} <ArrowRight className="h-4 w-4 flip-rtl" />
            </span>
          </Link>

          <Link
            href="/register/karigar"
            className="group rounded-3xl bg-white border-2 border-ink p-6 shadow-[0_6px_0_0_var(--ink)] hover:-translate-y-0.5 transition-transform"
          >
            <span className="h-14 w-14 rounded-full bg-sky text-white grid place-items-center">
              <HardHat className="h-7 w-7" />
            </span>
            <h2 className="mt-4 text-xl font-black text-ink ur-tight">{t({ en: "I am a karigar", ur: "میں کاریگر ہوں" })}</h2>
            <p className="mt-1 font-semibold text-ink-soft">
              {t({
                en: "Plumber, mistri, painter or electrician. See live jobs near you, accept the price or send your own.",
                ur: "پلمبر، مستری، پینٹر یا الیکٹریشن۔ اپنے قریب لائیو کام دیکھیں، قیمت قبول کریں یا اپنی بھیجیں۔",
              })}
            </p>
            <span className="mt-4 inline-flex items-center gap-2 font-extrabold text-sky-dark">
              {t({ en: "Sign up as a karigar", ur: "کاریگر کے طور پر رجسٹر کریں" })} <ArrowRight className="h-4 w-4 flip-rtl" />
            </span>
          </Link>
        </div>

        <p className="mt-8 text-center text-sm font-bold text-ink-soft">
          {t({ en: "Already have an account?", ur: "پہلے سے اکاؤنٹ ہے؟" })}{" "}
          <Link href="/login" className="text-brand-dark font-extrabold underline">
            {t({ en: "Log in", ur: "لاگ ان کریں" })}
          </Link>
        </p>
      </main>
    </div>
  );
}
