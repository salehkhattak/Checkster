-- ============================================================================
-- Checkster — FastAPI Backend Compatible PostgreSQL Schema (Supabase)
-- ============================================================================
-- Creates the `checkster` schema matching `backend/app/database.py` (TEXT prefixed
-- IDs such as `usr_...`, `insp_...`, `job_...`) so it never collides with UUID
-- tables in `public` while remaining 100% compatible with the FastAPI backend
-- when `DATABASE_URL` (and optional `DATABASE_SCHEMA=checkster`) is set on Render.
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS checkster;
SET search_path TO checkster, public;

CREATE TABLE IF NOT EXISTS checkster.users (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    phone TEXT DEFAULT '',
    role TEXT NOT NULL CHECK (role IN ('homeowner', 'contractor', 'admin')) DEFAULT 'homeowner',
    preferred_language TEXT NOT NULL CHECK (preferred_language IN ('en', 'ur', 'roman_ur')) DEFAULT 'en',
    city TEXT DEFAULT 'peshawar',
    neighbourhood TEXT DEFAULT '',
    reset_token TEXT DEFAULT NULL,
    reset_expires INTEGER DEFAULT NULL,
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_users_email ON checkster.users(email);

CREATE TABLE IF NOT EXISTS checkster.inspections (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES checkster.users(id) ON DELETE SET NULL,
    property_location TEXT DEFAULT '',
    city TEXT DEFAULT 'peshawar',
    neighbourhood TEXT DEFAULT '',
    room TEXT DEFAULT 'bedroom',
    area_sqft REAL DEFAULT 40,
    issue_category TEXT NOT NULL,
    description TEXT DEFAULT '',
    image_urls TEXT NOT NULL DEFAULT '[]',
    initial_analysis_json TEXT DEFAULT '{}',
    followup_answers_json TEXT DEFAULT '{}',
    diagnosis_json TEXT DEFAULT '{}',
    estimate_json TEXT DEFAULT '{}',
    diagnosis TEXT DEFAULT '',
    severity TEXT DEFAULT 'moderate',
    confidence REAL DEFAULT 0.0,
    status TEXT NOT NULL CHECK (status IN (
        'draft', 'submitted', 'analysing', 'awaiting_answers',
        'diagnosis_ready', 'quote_uploaded', 'quote_audited',
        'repair_requested', 'completed'
    )) DEFAULT 'draft',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_inspections_user ON checkster.inspections(user_id);

CREATE TABLE IF NOT EXISTS checkster.inspection_evidence (
    id TEXT PRIMARY KEY,
    inspection_id TEXT NOT NULL REFERENCES checkster.inspections(id) ON DELETE CASCADE,
    observation TEXT NOT NULL,
    image_reference TEXT DEFAULT '',
    evidence_type TEXT DEFAULT 'visual',
    confidence REAL DEFAULT 0.0
);
CREATE INDEX IF NOT EXISTS idx_evidence_inspection ON checkster.inspection_evidence(inspection_id);

CREATE TABLE IF NOT EXISTS checkster.inspection_recommendations (
    id TEXT PRIMARY KEY,
    inspection_id TEXT NOT NULL REFERENCES checkster.inspections(id) ON DELETE CASCADE,
    repair_action TEXT NOT NULL,
    trade TEXT DEFAULT 'general',
    materials TEXT DEFAULT '[]',
    estimated_cost REAL DEFAULT 0,
    safety_level TEXT DEFAULT 'professional_recommended',
    explanation TEXT DEFAULT '',
    step_order INTEGER DEFAULT 1
);
CREATE INDEX IF NOT EXISTS idx_rec_inspection ON checkster.inspection_recommendations(inspection_id);

CREATE TABLE IF NOT EXISTS checkster.quotations (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES checkster.users(id) ON DELETE SET NULL,
    inspection_id TEXT REFERENCES checkster.inspections(id) ON DELETE SET NULL,
    contractor_name TEXT DEFAULT '',
    quote_date TEXT DEFAULT '',
    uploaded_file_url TEXT DEFAULT '',
    extracted_text TEXT DEFAULT '',
    quoted_total REAL DEFAULT NULL,
    audited_total REAL DEFAULT 0,
    audit_status TEXT NOT NULL DEFAULT 'extracted',
    findings_json TEXT DEFAULT '[]',
    ai_explanation_json TEXT DEFAULT '{}',
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_quotations_user ON checkster.quotations(user_id);
CREATE INDEX IF NOT EXISTS idx_quotations_inspection ON checkster.quotations(inspection_id);

CREATE TABLE IF NOT EXISTS checkster.quotation_line_items (
    id TEXT PRIMARY KEY,
    quotation_id TEXT NOT NULL REFERENCES checkster.quotations(id) ON DELETE CASCADE,
    description TEXT NOT NULL,
    quantity REAL DEFAULT NULL,
    unit TEXT DEFAULT '',
    unit_price REAL DEFAULT NULL,
    total_price REAL DEFAULT NULL,
    normalized_category TEXT DEFAULT 'other',
    reference_price REAL DEFAULT NULL,
    variance REAL DEFAULT NULL
);
CREATE INDEX IF NOT EXISTS idx_qitems_quotation ON checkster.quotation_line_items(quotation_id);

CREATE TABLE IF NOT EXISTS checkster.contractors (
    id TEXT PRIMARY KEY,
    user_id TEXT REFERENCES checkster.users(id) ON DELETE CASCADE,
    business_name TEXT NOT NULL,
    owner_name TEXT DEFAULT '',
    phone TEXT NOT NULL,
    email TEXT DEFAULT '',
    service_categories TEXT NOT NULL DEFAULT '[]',
    experience_years INTEGER DEFAULT 1,
    daily_rate REAL DEFAULT 2000,
    description TEXT DEFAULT '',
    city TEXT NOT NULL DEFAULT 'peshawar',
    neighbourhood TEXT DEFAULT '',
    working_areas TEXT DEFAULT '[]',
    address TEXT DEFAULT '',
    latitude REAL DEFAULT NULL,
    longitude REAL DEFAULT NULL,
    google_place_id TEXT DEFAULT NULL,
    profile_photo_url TEXT DEFAULT '',
    past_work_urls TEXT DEFAULT '[]',
    verification_doc_url TEXT DEFAULT '',
    verification_notes TEXT DEFAULT '',
    is_available INTEGER DEFAULT 1,
    registration_status TEXT NOT NULL CHECK (registration_status IN (
        'google_maps_listed', 'checkster_registered'
    )) DEFAULT 'checkster_registered',
    verification_status TEXT NOT NULL CHECK (verification_status IN (
        'pending', 'submitted', 'under_review', 'verified', 'rejected'
    )) DEFAULT 'pending',
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_contractors_city ON checkster.contractors(city);
CREATE INDEX IF NOT EXISTS idx_contractors_user ON checkster.contractors(user_id);

CREATE TABLE IF NOT EXISTS checkster.contractor_reviews (
    id TEXT PRIMARY KEY,
    contractor_id TEXT NOT NULL REFERENCES checkster.contractors(id) ON DELETE CASCADE,
    user_id TEXT NOT NULL REFERENCES checkster.users(id) ON DELETE CASCADE,
    user_name TEXT DEFAULT '',
    rating INTEGER NOT NULL CHECK (rating BETWEEN 1 AND 5),
    review TEXT DEFAULT '',
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_reviews_contractor ON checkster.contractor_reviews(contractor_id);

CREATE TABLE IF NOT EXISTS checkster.saved_contractors (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES checkster.users(id) ON DELETE CASCADE,
    contractor_id TEXT DEFAULT NULL,
    google_place_id TEXT DEFAULT NULL,
    snapshot_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_saved_user ON checkster.saved_contractors(user_id);

CREATE TABLE IF NOT EXISTS checkster.repair_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES checkster.users(id) ON DELETE CASCADE,
    inspection_id TEXT REFERENCES checkster.inspections(id) ON DELETE SET NULL,
    contractor_id TEXT REFERENCES checkster.contractors(id) ON DELETE SET NULL,
    trade TEXT NOT NULL DEFAULT 'plumber',
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    city TEXT DEFAULT 'peshawar',
    neighbourhood TEXT DEFAULT '',
    offered_price REAL NOT NULL DEFAULT 0,
    counter_price REAL DEFAULT NULL,
    status TEXT NOT NULL CHECK (status IN (
        'open', 'accepted', 'countered', 'rejected', 'scheduled', 'completed', 'cancelled'
    )) DEFAULT 'open',
    scheduled_date TEXT DEFAULT '',
    created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_requests_user ON checkster.repair_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_requests_contractor ON checkster.repair_requests(contractor_id);

CREATE TABLE IF NOT EXISTS checkster.price_references (
    id TEXT PRIMARY KEY,
    category TEXT NOT NULL CHECK (category IN ('labour', 'material', 'equipment', 'transport', 'other')),
    item_name TEXT NOT NULL,
    unit TEXT NOT NULL,
    location TEXT NOT NULL,
    rate REAL NOT NULL,
    rate_high REAL NOT NULL,
    source_name TEXT NOT NULL,
    source_url TEXT DEFAULT NULL,
    effective_date TEXT NOT NULL,
    last_verified_at TEXT NOT NULL,
    source_type TEXT NOT NULL CHECK (source_type IN ('official', 'market_observed', 'sample'))
);
CREATE INDEX IF NOT EXISTS idx_prices_category ON checkster.price_references(category, location);

CREATE TABLE IF NOT EXISTS checkster.job_requests (
    id TEXT PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES checkster.users(id) ON DELETE CASCADE,
    inspection_id TEXT REFERENCES checkster.inspections(id) ON DELETE SET NULL,
    target_contractor_id TEXT REFERENCES checkster.contractors(id) ON DELETE SET NULL,
    trade TEXT NOT NULL,
    title TEXT NOT NULL,
    description TEXT DEFAULT '',
    city TEXT NOT NULL DEFAULT 'peshawar',
    neighbourhood TEXT DEFAULT '',
    offered_price REAL NOT NULL,
    preferred_time TEXT DEFAULT 'today',
    status TEXT NOT NULL CHECK (status IN ('open', 'assigned', 'completed', 'cancelled')) DEFAULT 'open',
    assigned_contractor_id TEXT REFERENCES checkster.contractors(id) ON DELETE SET NULL,
    agreed_price REAL DEFAULT NULL,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_jobs_user ON checkster.job_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_jobs_open ON checkster.job_requests(status, city, trade);
CREATE INDEX IF NOT EXISTS idx_jobs_assigned ON checkster.job_requests(assigned_contractor_id);

CREATE TABLE IF NOT EXISTS checkster.job_offers (
    id TEXT PRIMARY KEY,
    job_id TEXT NOT NULL REFERENCES checkster.job_requests(id) ON DELETE CASCADE,
    contractor_id TEXT NOT NULL REFERENCES checkster.contractors(id) ON DELETE CASCADE,
    price REAL NOT NULL,
    kind TEXT NOT NULL CHECK (kind IN ('accept', 'counter')),
    message TEXT DEFAULT '',
    status TEXT NOT NULL CHECK (status IN ('pending', 'accepted', 'rejected', 'withdrawn')) DEFAULT 'pending',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE (job_id, contractor_id)
);
CREATE INDEX IF NOT EXISTS idx_offers_job ON checkster.job_offers(job_id);

CREATE TABLE IF NOT EXISTS checkster.job_declines (
    job_id TEXT NOT NULL REFERENCES checkster.job_requests(id) ON DELETE CASCADE,
    contractor_id TEXT NOT NULL REFERENCES checkster.contractors(id) ON DELETE CASCADE,
    created_at TEXT NOT NULL,
    PRIMARY KEY (job_id, contractor_id)
);
