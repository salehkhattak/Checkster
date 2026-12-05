<div align="center">

# Checkster

### An AI agent that gets a home repair fixed, fairly, without her chasing anyone.

**Pehle samjhein, phir paise dein.** · *Understand first, then pay.*

**SOFTCOM'27 · Track: Agentic AI for Humanity**

[**Live app**](https://checkster-4sj7ysskm-checkster.vercel.app/) · [**Demo video**](DEMO_VIDEO_LINK) · [**Technical deep-dive**](checkster-v2/README.md)

</div>

> **Watch our demo video first** for the fastest way to understand Checkster: [**Watch the demo**](DEMO_VIDEO_LINK). It shows the whole journey, from one photo to a chosen kaarigar, in a few minutes.

### Highlights

- **One photo in, a plan out.** AI reads the photo, finds the likely cause and asks the right follow-up questions.
- **A fair price, not a guess.** Built from official government labour rates. Plain code sets the price, never the AI.
- **An agent that acts.** It posts the job, collects live offers from kaarigars, recommends the best one with reasons, and asks for approval before anything is chosen.
- **Fair to both sides.** The homeowner is protected from overpaying. The kaarigar is protected from being underpaid.
- **For everyone.** Urdu and English, simple screens, no technical knowledge needed.

---

## 1. The problem

We tell the problem through one story. Meet **Ayesha** (a made-up character, but a real situation). She is home with her kids. There is no relative at home. A damp patch appears on the wall and keeps growing.

- She does not know what is wrong: pipe, roof, or something dangerous? Like many people, she was never taught how home repairs work.
- She does not know who to call or who to trust.
- A stranger at the door says **"500 mein ho jayega."** She cannot tell if the price is fair, or if the fix is even the right one. A coat of paint can hide damp for a while, and then it comes back.

The other side of the door has a problem too. **Imran** is a new kaarigar with no reviews. Nobody vouches for him. To get work he says yes to any price, and nobody checks that price against the official labour rates.

**Ayesha is one story. This can happen to anyone.** A family with a leaking roof. A student renting a room. A first-time homeowner. A parent who is away at work. Maybe even you, as a teenager, have watched this happen at home. Anyone who has ever said "I don't know about these things" has faced this problem.

Both Ayesha and Imran are guessing. Yet the government already publishes labour rates (Pakistan Bureau of Statistics, Finance Department Punjab). Official rates exist. Nobody uses them.

## 2. Who it is for

**Anyone who has a repair problem at home and does not know the first thing about it.** That is a very large group. We tell the story through Ayesha, but Checkster is built for all of these people:

| Who | What hurts today | What Checkster gives them |
|---|---|---|
| **Families and homeowners** | Damp, leaks and cracks are confusing. Contractors say different things. | A diagnosis from one photo, a fair price, and a kaarigar recommended with reasons |
| **Students, tenants and first-time renters or buyers** | No experience. No one to ask. Easy to overpay. | Plain-language steps in Urdu and English, and a way to check a quote before paying |
| **People with no one to ask**, such as women alone at home, elderly people, or families whose adults are away at work | Cannot judge the problem, the price or the stranger at the door | An agent that does the chasing, with their approval before anything is chosen |
| **Kaarigars, especially new and low-income ones** | Underpaid, no reviews, left out by apps | A fair score, a flag when a price is below the official day wage, and contact details kept private until chosen |

## 3. What Checkster does

The user takes **one photo**. The agent does the rest, and asks for approval before the important step.

1. **Looks at the photo** and works out the likely cause. It separates what the camera can see from what it can only suspect.
2. **Asks simple follow-up questions** and a panel of specialist views (plumber, mason, waterproofing) refine the diagnosis.
3. **Works out a fair price from official rates.** Plain code does this, never the AI.
4. **Audits a contractor quote** if she has one. Handwritten or PDF quotes are read by OCR, then checked line by line by deterministic rules.
5. **Posts the job** and collects live offers from kaarigars, inDrive-style: accept her price or counter.
6. **Recommends the best offer and says why.**
7. **Asks her to approve** before the kaarigar is chosen. The screen says what will be shared and what will not.
8. **Keeps phone numbers private** until she chooses. Then, and only then, both sides see each other's number.
9. **Gives a printable report** and a WhatsApp share, so family can follow along.

## 4. Why this is an agent, not a chatbot

Theme 2 asks: *"Does your agent act, or does it only respond?"* Checkster acts. It has a goal, uses real tools, changes real data, and keeps the human in charge.

> **Goal:** *Get this home problem fixed, fairly, without her chasing anyone.*

| Theme 2 expectation | How Checkster meets it | Where in the code |
|---|---|---|
| **Goal-oriented planning** | A fixed pipeline from photo to booked kaarigar. Each step feeds the next. | `components/check/flow.tsx` |
| **Real tool usage and execution** | Gemini vision, OCR, a pricing engine, a live job board with offers, Google Maps discovery, a database. A job posted by her appears on the kaarigar's phone, and his offer comes back. | `backend/app/main.py`, `backend/app/jobs_api.py`, `backend/app/services/` |
| **Human approval for critical actions** | Choosing a kaarigar always goes through an approval screen listing what is shared and what is not. The agent only recommends, she decides. WhatsApp messages open for her to send herself. | `components/check/approval-gate.tsx` (`ChooseKaarigarGate`) |
| **Safe and reliable operation** | Prices come from code and official rates, not from AI. Critical cases show an urgent "call a professional" warning. Contact details stay hidden until she chooses. Schema validation, retries and fallbacks protect the AI calls. | `backend/app/services/pricing.py`, `audit.py`, `jobs_api.py`, `gemini.py` |

### How the agent picks the best kaarigar

This is plain code (no AI), so the result is the same every time and can always be explained. See `checkster-v2/lib/agent.ts`.

| Signal | Points |
|---|---|
| Verified kaarigar | +3 |
| Rating (from reviews) | up to +2 |
| **New kaarigar with no reviews** | +1, so he is not buried |
| Years of experience | up to +2 (capped at 10 years) |
| Accepts her price | +2 |
| Counter-offer above her price | up to −4, growing with the gap |

Every recommendation shows its reasons in plain words, in English and Urdu, with a **Listen** button. If the offered price is below the official day wage for that trade, the card shows a red warning that the kaarigar may be underpaid.

### Humanity on both sides

- **For the homeowner:** a diagnosis they can understand, a fair price, and an agent that does the chasing.
- **For him:** official wage rates are the reference, so a very low price is flagged instead of silently accepted. A new kaarigar with no reviews gets a fair score, not zero. His phone number is private until she chooses him.

## 5. Official rates (the "government thing")

The fair-price engine uses official labour rates, labour only, per day:

| Trade | Rs per day | Source |
|---|---|---|
| Mason (raj mistri) | 1,987 | Pakistan Bureau of Statistics (PBS), Jan 2026 |
| Plumber | 1,754 | PBS, Jan 2026 |
| Painter | 1,709 | PBS, Jan 2026 |
| Skilled worker, govt. works | 2,000 | Finance Department, Punjab |

These are in `checkster-v2/lib/data.ts` and `backend/app/services/pricing.py`. Official figures are kept strictly apart from market-observed rates and sample material estimates, and each is labelled by source type.

## 6. How it works

```mermaid
flowchart LR
  A[Photo of the problem] --> B[Gemini vision<br/>cause + confidence]
  B --> C[Follow-up questions<br/>+ specialist views]
  C --> D[Pricing engine<br/>official rates, code only]
  D --> E[Job posted<br/>live offers from kaarigars]
  E --> F[Agent recommends<br/>rules + reasons]
  F --> G{She approves?}
  G -- yes --> H[Kaarigar chosen<br/>phone numbers revealed]
  G -- no --> E
  H --> I[Report + WhatsApp share]
```

**Rule we kept everywhere: the AI explains, code decides.** Gemini reads photos and documents and explains findings in plain language. Every total, variance and wage comparison is computed in Python or TypeScript.

## 7. Tech stack

| Layer | Technology |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, bilingual English and Urdu with RTL |
| Backend | FastAPI (Python 3.12), Pydantic v2, Pillow, PyPDF2, httpx |
| AI | Google Gemini through the `google-genai` SDK (vision, OCR, explanations) |
| Data | SQLite for local use, Supabase PostgreSQL via `DATABASE_URL`, migrations in `checkster-v2/supabase/migrations` |
| Maps | Google Maps Platform for contractor discovery (optional) |
| Deploy | Vercel (frontend), Render config in `render.yaml` (backend), GitHub Actions CI |
| Quality | `pytest` suite (25 tests: audit maths and API journeys), `tsc --noEmit` and `next build` in CI |

## 8. Run it locally

You need Python 3.12, Node 20, and a free [Google AI Studio](https://aistudio.google.com/) API key.

```bash
# Terminal 1: backend  (http://localhost:8000)
cd checkster-v2/backend
cp .env.example .env          # on Windows: Copy-Item .env.example .env, then add GEMINI_API_KEY
pip install -r requirements.txt
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000

# Terminal 2: frontend  (http://localhost:3000)
cd checkster-v2
cp .env.example .env.local    # on Windows: Copy-Item .env.example .env.local
npm install
npm run dev
```

| Variable | Where | Needed? |
|---|---|---|
| `GEMINI_API_KEY` | backend `.env` | Yes, for photo diagnosis and OCR. Never put it in the frontend. |
| `CHECKSTER_AUTH_SECRET` | backend `.env` | Recommended |
| `DATABASE_URL` | backend `.env` | Optional (Supabase PostgreSQL). Without it a local SQLite file is used. |
| `GOOGLE_MAPS_API_KEY` | backend `.env` | Optional, for contractor discovery |
| `NEXT_PUBLIC_API_URL` | frontend `.env.local` | Yes. Points the app to the backend. |

Run the tests:

```bash
cd checkster-v2/backend && python -m pytest tests -v
```

## 9. Try the demo (2 minutes)

> Watching the [demo video](DEMO_VIDEO_LINK) first makes this much easier to follow.

1. Open the live app and register as a homeowner.
2. Upload a photo of a damp wall. Read the diagnosis, then answer the follow-up questions.
3. Look at the fair price built from official rates.
4. Post the job. In a second browser, register as a kaarigar and send an offer.
5. Back as the homeowner, see **"The agent recommends"** with its reasons. Press **Choose**, read the approval screen, and approve.
6. Open the report and share it on WhatsApp.

## 10. Honest limits

- Diagnoses are **preliminary visual guidance**, not a certified inspection. A camera cannot see inside a wall. Major structural cracks and electrical hazards need a qualified professional on site.
- Material prices are **sample estimates**, labelled as such. Only the labour rates are official.
- WhatsApp messages open pre-filled. **She presses send.** The app does not message anyone on her behalf.
- The recommendation is advice. She can choose any offer.
- Ayesha and Imran are illustrative characters, not real people.

## 11. Repository map

```
Checkster/
├── checkster-v2/
│   ├── app/                  Next.js pages (check flow, jobs, dashboard, worker, admin)
│   ├── components/check/     The photo-to-booking flow, approval screen, agent card
│   ├── components/jobs/      Job board and live offers
│   ├── lib/agent.ts          Rule-based kaarigar recommendation
│   ├── lib/data.ts           Official rates and trade data
│   ├── backend/app/          FastAPI: main.py, jobs_api.py, services/ (gemini, pricing, audit, ocr)
│   ├── backend/tests/        pytest suite
│   ├── supabase/migrations/  Database schema
│   └── README.md             Full technical documentation
├── render.yaml               Backend deploy config
└── .github/workflows/        CI: tests, type check, build
```

## 12. Team

**Team:** Code Maverick
**Members:** Khadeeja Durrani, Saleh Khattak

Built for **SOFTCOM'27 (ACM GIKI)**, track **Agentic AI for Humanity**.
