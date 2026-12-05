"""
inDrive-style job bidding.

Flow
----
1. A homeowner posts a job with THEIR price (optionally linked to an inspection, optionally
   targeted at one specific karigar).
2. Every matching karigar (same city + trade) sees it on their live job board and can:
     - ACCEPT   -> creates an offer at the homeowner's price
     - COUNTER  -> creates an offer at their own price (+ optional message)
     - DECLINE  -> hides the job from them
3. The homeowner sees offers arrive (cheapest first), and can choose one, reject one, or raise
   their own price. Choosing an offer assigns the job, rejects the rest and reveals contacts.

Privacy: a karigar never sees the homeowner's phone until the homeowner chooses their offer;
the homeowner never sees a karigar's phone until the same moment.
"""
from __future__ import annotations

from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from app.database import db_cursor, new_id, now_iso, parse_json_field, row_to_dict
from app.services.auth import get_current_user

router = APIRouter(prefix="/api/jobs", tags=["jobs"])

TRADE_IDS = {"plumber", "mason", "waterproofing", "painter", "electrician", "carpenter"}
JOB_KEYS = [
    "id", "inspection_id", "target_contractor_id", "trade", "title", "description", "city",
    "neighbourhood", "offered_price", "preferred_time", "status", "assigned_contractor_id",
    "agreed_price", "created_at", "updated_at",
]


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------
class JobCreate(BaseModel):
    trade: str = Field(min_length=3, max_length=30)
    title: str = Field(min_length=2, max_length=200)
    description: str = Field(default="", max_length=1500)
    city: str = Field(default="peshawar", max_length=60)
    neighbourhood: str = Field(default="", max_length=120)
    offered_price: float = Field(gt=0, le=10_000_000)
    preferred_time: str = Field(default="today", max_length=40)
    inspection_id: str | None = None
    target_contractor_id: str | None = None


class OfferCreate(BaseModel):
    action: Literal["accept", "counter"]
    price: float | None = Field(default=None, gt=0, le=10_000_000)
    message: str = Field(default="", max_length=300)


class PriceUpdate(BaseModel):
    offered_price: float = Field(gt=0, le=10_000_000)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------
def _job_dict(row: dict[str, Any]) -> dict[str, Any]:
    return {k: row.get(k) for k in JOB_KEYS}


def _fetch_job(cur, job_id: str) -> dict[str, Any]:
    cur.execute("SELECT * FROM job_requests WHERE id = ?", (job_id,))
    row = row_to_dict(cur.fetchone())
    if not row:
        raise HTTPException(404, "Job not found.")
    return row


def _my_contractor(cur, user: dict[str, Any]) -> dict[str, Any] | None:
    cur.execute("SELECT * FROM contractors WHERE user_id = ?", (user["id"],))
    return row_to_dict(cur.fetchone())


def _require_contractor(cur, user: dict[str, Any]) -> dict[str, Any]:
    c = _my_contractor(cur, user)
    if not c:
        raise HTTPException(403, "Create your karigar profile first (Karigar registration) to see and bid on jobs.")
    return c


def _rating(cur, contractor_id: str) -> tuple[float | None, int]:
    cur.execute("SELECT AVG(rating) AS a, COUNT(*) AS n FROM contractor_reviews WHERE contractor_id = ?", (contractor_id,))
    r = cur.fetchone()
    n = int(r["n"] or 0)
    return (round(float(r["a"]), 1) if n else None), n


def _contractor_card(cur, c: dict[str, Any], reveal_contact: bool = False) -> dict[str, Any]:
    rating, n = _rating(cur, c["id"])
    card = {
        "id": c["id"],
        "business_name": c["business_name"],
        "owner_name": c.get("owner_name", ""),
        "city": c.get("city", ""),
        "neighbourhood": c.get("neighbourhood", ""),
        "service_categories": parse_json_field(c.get("service_categories"), []),
        "experience_years": c.get("experience_years", 1),
        "daily_rate": c.get("daily_rate", 2000),
        "description": c.get("description", ""),
        "verification_status": c.get("verification_status", "pending"),
        "listing_status": "checkster_verified" if c.get("verification_status") == "verified" else "checkster_registered",
        "rating": rating,
        "review_count": n,
    }
    lat, lng = c.get("latitude"), c.get("longitude")
    if isinstance(lat, (int, float)) and isinstance(lng, (int, float)):
        # ~1 km until the offer is accepted; exact only after reveal_contact.
        card["latitude"] = lat if reveal_contact else round(float(lat), 2)
        card["longitude"] = lng if reveal_contact else round(float(lng), 2)
    if reveal_contact:
        card["phone"] = c.get("phone", "")
        card["email"] = c.get("email", "")
    return card


def _visible_to(job: dict[str, Any], contractor: dict[str, Any]) -> bool:
    if job["status"] != "open":
        return False
    target = job.get("target_contractor_id")
    if target:
        return target == contractor["id"]
    if (job.get("city") or "").lower() != (contractor.get("city") or "").lower():
        return False
    cats = [str(x).lower() for x in parse_json_field(contractor.get("service_categories"), [])]
    return not cats or job["trade"].lower() in cats or "general" in cats


def _owner_view(cur, row: dict[str, Any]) -> dict[str, Any]:
    job = _job_dict(row)
    cur.execute(
        "SELECT * FROM job_offers WHERE job_id = ? AND status IN ('pending', 'accepted') ORDER BY price ASC, created_at ASC",
        (row["id"],),
    )
    offers = []
    for o in [dict(x) for x in cur.fetchall()]:
        cur.execute("SELECT * FROM contractors WHERE id = ?", (o["contractor_id"],))
        c = row_to_dict(cur.fetchone())
        if not c:
            continue
        offers.append({
            "id": o["id"], "price": o["price"], "kind": o["kind"], "message": o.get("message", ""),
            "status": o["status"], "created_at": o["created_at"],
            "contractor": _contractor_card(cur, c, reveal_contact=o["status"] == "accepted"),
        })
    job["offers"] = offers
    job["offer_count"] = len(offers)
    return job


def _contractor_view(cur, row: dict[str, Any], contractor: dict[str, Any], reveal_contact: bool = False) -> dict[str, Any]:
    job = _job_dict(row)
    cur.execute("SELECT name, phone FROM users WHERE id = ?", (row["user_id"],))
    u = cur.fetchone()
    name = (u["name"] if u else "Homeowner") or "Homeowner"
    job["homeowner_first_name"] = name.split()[0]
    if reveal_contact and u:
        job["homeowner"] = {"name": u["name"], "phone": u["phone"] or ""}
    cur.execute(
        "SELECT id, price, kind, message, status FROM job_offers WHERE job_id = ? AND contractor_id = ?",
        (row["id"], contractor["id"]),
    )
    job["my_offer"] = row_to_dict(cur.fetchone())
    cur.execute("SELECT COUNT(*) AS n FROM job_offers WHERE job_id = ? AND status = 'pending'", (row["id"],))
    job["offer_count"] = int(cur.fetchone()["n"])
    return job


def _owner_or_404(row: dict[str, Any], user: dict[str, Any]) -> None:
    if row["user_id"] != user["id"]:
        raise HTTPException(403, "Only the homeowner who posted this job can do that.")


# ---------------------------------------------------------------------------
# Homeowner endpoints
# ---------------------------------------------------------------------------
@router.post("")
async def create_job(body: JobCreate, user: dict[str, Any] = Depends(get_current_user)):
    trade = body.trade.lower().strip()
    if trade not in TRADE_IDS:
        raise HTTPException(400, f"trade must be one of {sorted(TRADE_IDS)}")
    jid, ts = new_id("job"), now_iso()
    with db_cursor(commit=True) as cur:
        insp = None
        if body.inspection_id:
            cur.execute("SELECT id FROM inspections WHERE id = ? AND user_id = ?", (body.inspection_id, user["id"]))
            insp = body.inspection_id if cur.fetchone() else None
        target = None
        if body.target_contractor_id:
            cur.execute("SELECT id FROM contractors WHERE id = ?", (body.target_contractor_id,))
            if not cur.fetchone():
                raise HTTPException(404, "Contractor not found.")
            target = body.target_contractor_id
        cur.execute(
            """
            INSERT INTO job_requests (
                id, user_id, inspection_id, target_contractor_id, trade, title, description, city,
                neighbourhood, offered_price, preferred_time, status, created_at, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, ?)
            """,
            (jid, user["id"], insp, target, trade, body.title.strip(), body.description.strip(),
             body.city.strip().lower() or "peshawar", body.neighbourhood.strip(), body.offered_price,
             body.preferred_time.strip() or "today", ts, ts),
        )
        if insp:
            cur.execute("UPDATE inspections SET status = 'repair_requested', updated_at = ? WHERE id = ?", (ts, insp))
        return {"job": _owner_view(cur, _fetch_job(cur, jid))}


@router.get("/mine")
async def my_jobs(user: dict[str, Any] = Depends(get_current_user)):
    with db_cursor(commit=False) as cur:
        cur.execute("SELECT * FROM job_requests WHERE user_id = ? ORDER BY created_at DESC LIMIT 50", (user["id"],))
        rows = [row_to_dict(r) for r in cur.fetchall()]
        return {"jobs": [_owner_view(cur, r) for r in rows if r]}


# ---------------------------------------------------------------------------
# Karigar endpoints (declared before /{job_id} so they are not shadowed)
# ---------------------------------------------------------------------------
@router.get("/open")
async def open_jobs(user: dict[str, Any] = Depends(get_current_user)):
    with db_cursor(commit=False) as cur:
        c = _require_contractor(cur, user)
        cur.execute("SELECT * FROM job_requests WHERE status = 'open' ORDER BY created_at DESC LIMIT 100")
        rows = [row_to_dict(r) for r in cur.fetchall()]
        cur.execute("SELECT job_id FROM job_declines WHERE contractor_id = ?", (c["id"],))
        declined = {r["job_id"] for r in cur.fetchall()}
        out = [
            _contractor_view(cur, r, c)
            for r in rows
            if r and r["id"] not in declined and r["user_id"] != user["id"] and _visible_to(r, c)
        ]
        return {"jobs": out}


@router.get("/my-work")
async def my_work(user: dict[str, Any] = Depends(get_current_user)):
    with db_cursor(commit=False) as cur:
        c = _require_contractor(cur, user)
        cur.execute(
            "SELECT * FROM job_requests WHERE assigned_contractor_id = ? ORDER BY updated_at DESC LIMIT 50", (c["id"],)
        )
        rows = [row_to_dict(r) for r in cur.fetchall()]
        return {"jobs": [_contractor_view(cur, r, c, reveal_contact=True) for r in rows if r]}


@router.post("/{job_id}/offers")
async def make_offer(job_id: str, body: OfferCreate, user: dict[str, Any] = Depends(get_current_user)):
    with db_cursor(commit=True) as cur:
        c = _require_contractor(cur, user)
        row = _fetch_job(cur, job_id)
        if row["user_id"] == user["id"]:
            raise HTTPException(400, "You cannot bid on your own job.")
        if not _visible_to(row, c):
            raise HTTPException(404, "This job is no longer available to you.")
        if body.action == "accept":
            price, kind = float(row["offered_price"]), "accept"
        else:
            if body.price is None:
                raise HTTPException(400, "Enter your price to send a counter offer.")
            price, kind = float(body.price), "counter"
        ts = now_iso()
        cur.execute("SELECT id FROM job_offers WHERE job_id = ? AND contractor_id = ?", (job_id, c["id"]))
        existing = row_to_dict(cur.fetchone())
        if existing:
            oid = existing["id"]
            cur.execute(
                "UPDATE job_offers SET price = ?, kind = ?, message = ?, status = 'pending', updated_at = ? WHERE id = ?",
                (price, kind, body.message.strip(), ts, oid),
            )
        else:
            oid = new_id("off")
            cur.execute(
                """
                INSERT INTO job_offers (id, job_id, contractor_id, price, kind, message, status, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, ?)
                """,
                (oid, job_id, c["id"], price, kind, body.message.strip(), ts, ts),
            )
        cur.execute("DELETE FROM job_declines WHERE job_id = ? AND contractor_id = ?", (job_id, c["id"]))
        return {"offer": {"id": oid, "price": price, "kind": kind, "status": "pending"}}


@router.post("/{job_id}/decline")
async def decline_job(job_id: str, user: dict[str, Any] = Depends(get_current_user)):
    with db_cursor(commit=True) as cur:
        c = _require_contractor(cur, user)
        _fetch_job(cur, job_id)
        cur.execute(
            "DELETE FROM job_offers WHERE job_id = ? AND contractor_id = ? AND status = 'pending'", (job_id, c["id"])
        )
        cur.execute(
            """
            INSERT INTO job_declines (job_id, contractor_id, created_at)
            VALUES (?, ?, ?)
            ON CONFLICT (job_id, contractor_id) DO UPDATE SET created_at = EXCLUDED.created_at
            """,
            (job_id, c["id"], now_iso()),
        )
    return {"status": "declined"}


# ---------------------------------------------------------------------------
# Shared / owner actions
# ---------------------------------------------------------------------------
@router.get("/{job_id}")
async def get_job(job_id: str, user: dict[str, Any] = Depends(get_current_user)):
    with db_cursor(commit=False) as cur:
        row = _fetch_job(cur, job_id)
        if row["user_id"] == user["id"] or user.get("role") == "admin":
            return {"job": _owner_view(cur, row)}
        c = _my_contractor(cur, user)
        if c and row.get("assigned_contractor_id") == c["id"]:
            return {"job": _contractor_view(cur, row, c, reveal_contact=True)}
        raise HTTPException(403, "You do not have access to this job.")


@router.patch("/{job_id}/price")
async def update_price(job_id: str, body: PriceUpdate, user: dict[str, Any] = Depends(get_current_user)):
    with db_cursor(commit=True) as cur:
        row = _fetch_job(cur, job_id)
        _owner_or_404(row, user)
        if row["status"] != "open":
            raise HTTPException(409, "Only open jobs can change price.")
        cur.execute(
            "UPDATE job_requests SET offered_price = ?, updated_at = ? WHERE id = ?", (body.offered_price, now_iso(), job_id)
        )
        return {"job": _owner_view(cur, _fetch_job(cur, job_id))}


@router.post("/{job_id}/offers/{offer_id}/choose")
async def choose_offer(job_id: str, offer_id: str, user: dict[str, Any] = Depends(get_current_user)):
    with db_cursor(commit=True) as cur:
        row = _fetch_job(cur, job_id)
        _owner_or_404(row, user)
        if row["status"] != "open":
            raise HTTPException(409, "This job already has a karigar or was closed.")
        cur.execute("SELECT * FROM job_offers WHERE id = ? AND job_id = ?", (offer_id, job_id))
        offer = row_to_dict(cur.fetchone())
        if not offer or offer["status"] != "pending":
            raise HTTPException(404, "That offer is no longer available.")
        ts = now_iso()
        cur.execute(
            "UPDATE job_requests SET status = 'assigned', assigned_contractor_id = ?, agreed_price = ?, updated_at = ? WHERE id = ?",
            (offer["contractor_id"], offer["price"], ts, job_id),
        )
        cur.execute("UPDATE job_offers SET status = 'accepted', updated_at = ? WHERE id = ?", (ts, offer_id))
        cur.execute(
            "UPDATE job_offers SET status = 'rejected', updated_at = ? WHERE job_id = ? AND id != ? AND status = 'pending'",
            (ts, job_id, offer_id),
        )
        return {"job": _owner_view(cur, _fetch_job(cur, job_id))}


@router.post("/{job_id}/offers/{offer_id}/reject")
async def reject_offer(job_id: str, offer_id: str, user: dict[str, Any] = Depends(get_current_user)):
    with db_cursor(commit=True) as cur:
        row = _fetch_job(cur, job_id)
        _owner_or_404(row, user)
        cur.execute(
            "UPDATE job_offers SET status = 'rejected', updated_at = ? WHERE id = ? AND job_id = ? AND status = 'pending'",
            (now_iso(), offer_id, job_id),
        )
        return {"job": _owner_view(cur, _fetch_job(cur, job_id))}


@router.post("/{job_id}/cancel")
async def cancel_job(job_id: str, user: dict[str, Any] = Depends(get_current_user)):
    with db_cursor(commit=True) as cur:
        row = _fetch_job(cur, job_id)
        _owner_or_404(row, user)
        if row["status"] not in ("open", "assigned"):
            raise HTTPException(409, "This job is already closed.")
        ts = now_iso()
        cur.execute("UPDATE job_requests SET status = 'cancelled', updated_at = ? WHERE id = ?", (ts, job_id))
        cur.execute("UPDATE job_offers SET status = 'withdrawn', updated_at = ? WHERE job_id = ? AND status = 'pending'", (ts, job_id))
        return {"job": _owner_view(cur, _fetch_job(cur, job_id))}


@router.post("/{job_id}/complete")
async def complete_job(job_id: str, user: dict[str, Any] = Depends(get_current_user)):
    with db_cursor(commit=True) as cur:
        row = _fetch_job(cur, job_id)
        c = _my_contractor(cur, user)
        is_assigned_karigar = bool(c and row.get("assigned_contractor_id") == c["id"])
        if row["user_id"] != user["id"] and not is_assigned_karigar:
            raise HTTPException(403, "Only the homeowner or the assigned karigar can complete this job.")
        if row["status"] != "assigned":
            raise HTTPException(409, "Only an assigned job can be marked complete.")
        ts = now_iso()
        cur.execute("UPDATE job_requests SET status = 'completed', updated_at = ? WHERE id = ?", (ts, job_id))
        if row.get("inspection_id"):
            cur.execute("UPDATE inspections SET status = 'completed', updated_at = ? WHERE id = ?", (ts, row["inspection_id"]))
        return {"job": _owner_view(cur, _fetch_job(cur, job_id)) if row["user_id"] == user["id"] else _contractor_view(cur, _fetch_job(cur, job_id), c, reveal_contact=True)}
