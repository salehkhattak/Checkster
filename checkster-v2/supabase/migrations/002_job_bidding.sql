-- ============================================================================
-- Checkster — inDrive-style job bidding (homeowner posts price; karigars accept / counter / decline)
-- ============================================================================

create table if not exists public.job_requests (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null references public.users(id) on delete cascade,
    inspection_id uuid references public.inspections(id) on delete set null,
    target_contractor_id uuid references public.contractors(id) on delete set null,
    trade text not null,
    title text not null,
    description text default '',
    city text not null default 'peshawar',
    neighbourhood text default '',
    offered_price numeric not null check (offered_price > 0),
    preferred_time text default 'today',
    status text not null check (status in ('open', 'assigned', 'completed', 'cancelled')) default 'open',
    assigned_contractor_id uuid references public.contractors(id) on delete set null,
    agreed_price numeric,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now()
);
create index if not exists idx_jobs_user on public.job_requests(user_id);
create index if not exists idx_jobs_open on public.job_requests(status, city, trade);

create table if not exists public.job_offers (
    id uuid primary key default gen_random_uuid(),
    job_id uuid not null references public.job_requests(id) on delete cascade,
    contractor_id uuid not null references public.contractors(id) on delete cascade,
    price numeric not null check (price > 0),
    kind text not null check (kind in ('accept', 'counter')),
    message text default '',
    status text not null check (status in ('pending', 'accepted', 'rejected', 'withdrawn')) default 'pending',
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (job_id, contractor_id)
);
create index if not exists idx_offers_job on public.job_offers(job_id);

create table if not exists public.job_declines (
    job_id uuid not null references public.job_requests(id) on delete cascade,
    contractor_id uuid not null references public.contractors(id) on delete cascade,
    created_at timestamptz not null default now(),
    primary key (job_id, contractor_id)
);

alter table public.job_requests enable row level security;
alter table public.job_offers enable row level security;
alter table public.job_declines enable row level security;

create policy "Owner manages own jobs" on public.job_requests
    for all using (auth.uid() = user_id);
create policy "Karigars read open jobs" on public.job_requests
    for select using (status = 'open');
create policy "Karigar manages own offers" on public.job_offers
    for all using (exists (select 1 from public.contractors c where c.id = contractor_id and c.user_id = auth.uid()));
create policy "Job owner reads offers" on public.job_offers
    for select using (exists (select 1 from public.job_requests j where j.id = job_id and j.user_id = auth.uid()));
create policy "Karigar manages own declines" on public.job_declines
    for all using (exists (select 1 from public.contractors c where c.id = contractor_id and c.user_id = auth.uid()));
