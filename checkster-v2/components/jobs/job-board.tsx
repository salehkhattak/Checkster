"use client";

import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, Clock, Loader2, MapPin, Minus, Phone, Plus, X, MessageCircle } from "lucide-react";
import { useLang } from "@/lib/i18n";
import { api, type Job } from "@/lib/api";
import { waLink } from "./job-offers";

/**
 * Karigar's live job board (inDrive style): every open job in your city/trade shows up with the
 * homeowner's price. Accept it, decline it, or send your own price.
 */
export function JobBoard({ active = true }: { active?: boolean }) {
  const { t, money } = useLang();
  const [jobs, setJobs] = useState<Job[]>([]);
  const [work, setWork] = useState<Job[]>([]);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState(false);

  const load = useCallback(async () => {
    try {
      const [open, mine] = await Promise.all([api.openJobs(), api.myWork()]);
      setJobs(open);
      setWork(mine);
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    load();
    if (!active) return;
    const id = setInterval(load, 5000);
    return () => clearInterval(id);
  }, [load, active]);

  const activeWork = work.filter((j) => j.status === "assigned");
  const doneWork = work.filter((j) => j.status === "completed");

  return (
    <div className="space-y-6">
      {error && <p className="rounded-xl bg-danger-soft text-danger p-3 text-sm font-bold">{error}</p>}

      {/* Jobs won */}
      {activeWork.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-xl font-black text-ink">{t({ en: "Your confirmed jobs", ur: "آپ کے طے شدہ کام" })}</h2>
          {activeWork.map((j) => (
            <WonJob key={j.id} job={j} onChanged={load} />
          ))}
        </section>
      )}

      {/* Open jobs */}
      <section className="space-y-3">
        <div className="flex items-center gap-2">
          <h2 className="text-xl font-black text-ink">{t({ en: "Jobs near you", ur: "آپ کے قریب کام" })}</h2>
          {active && (
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-leaf opacity-75 animate-ping" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-leaf" />
            </span>
          )}
          {active && <span className="text-xs font-bold text-ink-soft">{t({ en: "live", ur: "لائیو" })}</span>}
        </div>

        {!active ? (
          <div className="rounded-3xl border-2 border-dashed border-[#c5ddef] p-8 text-center font-bold text-ink-soft">
            {t({ en: "You're offline. Go online to see new jobs.", ur: "آپ آف لائن ہیں۔ نئے کام دیکھنے کے لیے آن لائن ہوں۔" })}
          </div>
        ) : !loaded ? (
          <div className="p-6 text-center">
            <Loader2 className="h-6 w-6 animate-spin text-brand mx-auto" />
          </div>
        ) : jobs.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-[#c5ddef] p-8 text-center">
            <p className="font-black text-ink">{t({ en: "No open jobs right now", ur: "ابھی کوئی کھلا کام نہیں" })}</p>
            <p className="text-sm font-semibold text-ink-soft mt-1">
              {t({
                en: "New homeowner bids in your city and trade appear here automatically.",
                ur: "آپ کے شہر اور کام کی نئی درخواستیں یہاں خود بخود آئیں گی۔",
              })}
            </p>
          </div>
        ) : (
          jobs.map((j) => <OpenJobCard key={j.id} job={j} onChanged={load} />)
        )}
      </section>

      {doneWork.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-lg font-black text-ink">{t({ en: "Completed", ur: "مکمل" })}</h2>
          {doneWork.map((j) => (
            <div key={j.id} className="rounded-2xl bg-white border border-line p-3 flex items-center justify-between gap-2">
              <p className="font-bold text-ink truncate">{j.title}</p>
              <p className="font-black text-ink latin">{money(j.agreed_price ?? j.offered_price)}</p>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}

function OpenJobCard({ job, onChanged }: { job: Job; onChanged: () => void }) {
  const { t, money } = useLang();
  const mine = job.my_offer;
  const [counter, setCounter] = useState(mine?.kind === "counter" ? mine.price : job.offered_price + 500);
  const [message, setMessage] = useState(mine?.message ?? "");
  const [showCounter, setShowCounter] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await fn();
      setShowCounter(false);
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const pending = mine?.status === "pending";
  const rejected = mine?.status === "rejected";

  return (
    <div className="rounded-3xl bg-white border-2 border-[#d6e8f6] p-4 sm:p-5 pop-in">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-extrabold uppercase text-sky-dark">{job.trade}</p>
          <p className="text-lg font-black text-ink leading-tight">{job.title}</p>
          {job.description && <p className="mt-1 text-sm font-semibold text-ink-soft line-clamp-3">{job.description}</p>}
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-xs font-bold text-ink-soft">
            <span className="inline-flex items-center gap-1">
              <MapPin className="h-3.5 w-3.5" /> {job.neighbourhood ? `${job.neighbourhood}, ` : ""}
              {job.city}
            </span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> {job.preferred_time}
            </span>
            <span>
              {t({ en: "by", ur: "از" })} {job.homeowner_first_name}
            </span>
            {(job.offer_count ?? 0) > 0 && (
              <span>
                {job.offer_count} {t({ en: "offer(s) so far", ur: "پیشکشیں آ چکی ہیں" })}
              </span>
            )}
          </div>
        </div>
        <div className="text-end shrink-0">
          <p className="text-xs font-extrabold text-ink-soft">{t({ en: "Offer", ur: "پیشکش" })}</p>
          <p className="text-2xl font-black text-ink latin">{money(job.offered_price)}</p>
        </div>
      </div>

      {error && <p className="mt-3 rounded-xl bg-danger-soft text-danger p-2 text-xs font-bold">{error}</p>}

      {pending && (
        <div className="mt-3 rounded-2xl bg-sand p-3 flex items-center justify-between gap-2">
          <p className="text-sm font-bold text-ink-soft flex items-center gap-2">
            <span className="relative flex h-2.5 w-2.5">
              <span className="absolute inline-flex h-full w-full rounded-full bg-sky opacity-75 animate-ping" />
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-sky" />
            </span>
            {t({ en: "Sent. Waiting for the homeowner…", ur: "بھیج دیا۔ گھر کے مالک کا انتظار…" })}
          </p>
          <p className="font-black text-ink latin">{money(mine!.price)}</p>
        </div>
      )}
      {rejected && (
        <p className="mt-3 rounded-2xl bg-danger-soft p-2 text-xs font-bold text-danger">
          {t({ en: "The homeowner passed on your offer. You can send a new price.", ur: "گھر کے مالک نے آپ کی پیشکش رد کر دی۔ آپ نئی قیمت بھیج سکتے ہیں۔" })}
        </p>
      )}

      {showCounter && (
        <div className="mt-3 rounded-2xl bg-sky-soft p-3 space-y-2">
          <p className="text-sm font-extrabold text-sky-dark">{t({ en: "Your price for this job", ur: "اس کام کے لیے آپ کی قیمت" })}</p>
          <div className="flex items-center justify-between gap-2">
            <button type="button" onClick={() => setCounter((c) => Math.max(500, c - 250))} className="h-11 w-11 shrink-0 rounded-full border-2 border-ink bg-white grid place-items-center" aria-label="-250">
              <Minus className="h-5 w-5" />
            </button>
            <label className="flex items-center rounded-xl border-2 border-ink bg-white px-3 h-11 max-w-[11rem] w-full">
              <span className="text-xs font-black text-ink-soft me-1.5 latin">PKR</span>
              <input
                type="text"
                inputMode="numeric"
                value={counter}
                onChange={(e) => {
                  const n = Number(e.target.value.replace(/[^0-9]/g, ""));
                  if (!Number.isNaN(n)) setCounter(n);
                }}
                className="w-full bg-transparent text-xl font-black text-ink text-center outline-none latin"
              />
            </label>
            <button type="button" onClick={() => setCounter((c) => c + 250)} className="h-11 w-11 shrink-0 rounded-full border-2 border-ink bg-white grid place-items-center" aria-label="+250">
              <Plus className="h-5 w-5" />
            </button>
          </div>
          <input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={300}
            placeholder={t({ en: "Optional note, e.g. “parts extra”", ur: "اختیاری نوٹ، مثلاً “سامان الگ”" })}
            className="w-full h-10 rounded-xl border border-line bg-white px-3 text-sm font-bold"
          />
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => api.makeOffer(job.id, "counter", counter, message))}
            className="w-full h-12 rounded-2xl bg-sky hover:bg-sky-dark text-white font-black"
          >
            {t({ en: "Send my price", ur: "اپنی قیمت بھیجیں" })}
          </button>
        </div>
      )}

      {!showCounter && (
        <div className="mt-4 grid grid-cols-[auto_1fr_1fr] gap-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => run(() => api.declineJob(job.id))}
            className="h-12 px-4 rounded-2xl bg-sand hover:bg-line font-extrabold text-ink-soft"
            aria-label={t({ en: "Decline", ur: "رد کریں" })}
            title={t({ en: "Decline", ur: "رد کریں" })}
          >
            <X className="h-5 w-5" />
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => setShowCounter(true)}
            className="h-12 rounded-2xl border-2 border-ink bg-white font-extrabold text-ink hover:bg-sky-soft"
          >
            {t({ en: "My price", ur: "میری قیمت" })}
          </button>
          <button
            type="button"
            disabled={busy || pending && mine?.kind === "accept"}
            onClick={() => run(() => api.makeOffer(job.id, "accept"))}
            className="h-12 rounded-2xl bg-leaf hover:brightness-95 disabled:opacity-50 text-white font-black"
          >
            {pending && mine?.kind === "accept"
              ? t({ en: "Accepted", ur: "قبول کیا" })
              : t({ en: `Accept ${money(job.offered_price)}`, ur: `${money(job.offered_price)} قبول` })}
          </button>
        </div>
      )}
    </div>
  );
}

function WonJob({ job, onChanged }: { job: Job; onChanged: () => void }) {
  const { t, money } = useLang();
  const [busy, setBusy] = useState(false);
  return (
    <div className="rounded-3xl bg-leaf text-white p-5 space-y-3">
      <p className="text-xl font-black flex items-center gap-2">
        <CheckCircle2 className="h-6 w-6" /> {t({ en: "You got this job!", ur: "یہ کام آپ کو مل گیا!" })}
      </p>
      <p className="font-bold text-white/90">
        {job.title} · {job.neighbourhood ? `${job.neighbourhood}, ` : ""}
        {job.city} · <span className="latin">{money(job.agreed_price ?? job.offered_price)}</span> · {job.preferred_time}
      </p>
      {job.homeowner && (
        <div className="grid grid-cols-2 gap-2">
          {job.homeowner.phone ? (
            <>
              <a href={`tel:${job.homeowner.phone}`} className="h-11 rounded-xl bg-white text-[#0f6b43] font-extrabold inline-flex items-center justify-center gap-2">
                <Phone className="h-4 w-4" /> {job.homeowner.name.split(" ")[0]}
              </a>
              <a href={waLink(job.homeowner.phone)} target="_blank" rel="noreferrer" className="h-11 rounded-xl bg-white/15 font-extrabold inline-flex items-center justify-center gap-2">
                <MessageCircle className="h-4 w-4" /> WhatsApp
              </a>
            </>
          ) : (
            <p className="col-span-2 text-sm font-semibold text-white/85">
              {t({ en: "The homeowner has not added a phone number.", ur: "گھر کے مالک نے فون نمبر نہیں دیا۔" })}
            </p>
          )}
        </div>
      )}
      <button
        type="button"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await api.completeJob(job.id);
            onChanged();
          } finally {
            setBusy(false);
          }
        }}
        className="h-11 px-4 rounded-xl bg-ink text-white font-extrabold"
      >
        {t({ en: "Mark as completed", ur: "کام مکمل ہو گیا" })}
      </button>
    </div>
  );
}
