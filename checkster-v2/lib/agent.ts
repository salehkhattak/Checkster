// ============================================================
// "The agent recommends" — picks the best kaarigar offer with plain
// rules (no AI, no network). Same input always gives the same output.
// ============================================================

import type { JobOffer } from "./api";
import type { Tx } from "./i18n";
import { officialDayRange, type Trade } from "./data";

export interface RankedOffer {
  offer: JobOffer;
  score: number;
  reasons: Tx[];
  belowOfficialWage: boolean;
}

/** Rs amount as a bilingual pair, same format as useLang().money. */
export function moneyTx(n: number): Tx {
  const s = Math.round(n).toLocaleString("en-PK");
  return { en: `Rs ${s}`, ur: `${s} روپے` };
}

export const WAGE_WARNING: Tx = {
  en: "This price is under the official day wage, the kaarigar may be underpaid.",
  ur: "یہ قیمت سرکاری یومیہ اجرت سے کم ہے، کاریگر کو کم معاوضہ مل سکتا ہے۔",
};

/** True if the price is under the low end of the official labour-only day wage. */
export function isBelowOfficialWage(price: number, trade: string): boolean {
  // officialDayRange falls back to the govt. skilled rate for unknown trades
  return price < officialDayRange(trade as Trade)[0];
}

const round2 = (n: number) => Math.round(n * 100) / 100;

function scoreOffer(o: JobOffer, customerPrice: number, trade: string): RankedOffer {
  const c = o.contractor;
  const reasons: Tx[] = [];
  let score = 0;

  // price: accepting (or beating) her price +2; a counter loses up to 4 (full penalty at 50% above her price)
  const extra = Math.round(o.price - customerPrice);
  if (extra <= 0) {
    score += 2;
    reasons.push({ en: "Accepts your price", ur: "آپ کی قیمت قبول ہے" });
  } else {
    const ratio = customerPrice > 0 ? extra / customerPrice : 1;
    score -= Math.min(4, ratio * 8);
    const m = moneyTx(extra);
    reasons.push({ en: `Asks ${m.en} more than your price`, ur: `آپ کی قیمت سے ${m.ur} زیادہ مانگ رہے ہیں` });
  }

  // verified +3
  if (c.listing_status === "checkster_verified" || c.verification_status === "verified") {
    score += 3;
    reasons.push({ en: "Verified kaarigar", ur: "تصدیق شدہ کاریگر" });
  }

  // rating up to +2; a new kaarigar with no reviews gets a fair +1
  if (c.rating === null || c.rating === undefined || !c.review_count) {
    score += 1;
    reasons.push({ en: "New kaarigar, no reviews yet", ur: "نیا کاریگر، ابھی کوئی ریویو نہیں" });
  } else {
    score += Math.max(0, Math.min(2, (c.rating / 5) * 2));
    reasons.push({
      en: `Rated ${c.rating} from ${c.review_count} ${c.review_count === 1 ? "job" : "jobs"}`,
      ur: `${c.review_count} کاموں سے ${c.rating} ریٹنگ`,
    });
  }

  // experience up to +2, capped at 10 years
  const years = Math.max(0, c.experience_years ?? 0);
  score += (Math.min(years, 10) / 10) * 2;
  if (years >= 5 && reasons.length < 4) {
    reasons.push({ en: `${years} years of experience`, ur: `${years} سال کا تجربہ` });
  }

  return { offer: o, score: round2(score), reasons, belowOfficialWage: isBelowOfficialWage(o.price, trade) };
}

/** Rank pending offers, best first. Ties: lower price, then earlier offer, then id. */
export function rankOffers(offers: JobOffer[], customerPrice: number, trade: string): RankedOffer[] {
  return offers
    .filter((o) => o.status === "pending")
    .map((o) => scoreOffer(o, customerPrice, trade))
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.offer.price - b.offer.price ||
        (Date.parse(a.offer.created_at) || 0) - (Date.parse(b.offer.created_at) || 0) ||
        (a.offer.id < b.offer.id ? -1 : a.offer.id > b.offer.id ? 1 : 0),
    );
}
