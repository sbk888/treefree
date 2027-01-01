-- TreeGuard prototype schema (Supabase / PostgreSQL + PostGIS)
create extension if not exists postgis;

create table users (
  id bigint generated always as identity primary key,
  name text not null,
  phone text unique,
  role text not null check (role in ('citizen','vao','tahsildar','sub_collector','forest','committee','admin'))
);

-- Routing rules are data, so they can change without changing code
create table rules (
  id bigint generated always as identity primary key,
  land_type text not null,
  species text,                       -- null = any species
  outcome text not null check (outcome in ('permission','intimation','none','officer_check')),
  route_to text,
  source text,
  confirmed boolean not null default false
);

create table applications (
  id bigint generated always as identity primary key,
  applicant_id bigint not null references users(id),
  survey_no text,
  land_type text not null default 'unknown',
  location geography(point, 4326) not null,
  reason text not null,
  rule_id bigint references rules(id),
  status text not null default 'submitted' check (status in
    ('submitted','returned','inspection','review','approved','rejected','removed','closed')),
  created_at timestamptz not null default now(),
  due_at timestamptz                  -- for delay alerts
);

create table trees (
  id bigint generated always as identity primary key,
  application_id bigint not null references applications(id),
  species text,
  girth_cm numeric check (girth_cm > 0),
  height_m numeric check (height_m > 0)
);

create table inspections (
  id bigint generated always as identity primary key,
  application_id bigint not null references applications(id),
  officer_id bigint not null references users(id),
  location geography(point, 4326),
  findings text,
  recommendation text,
  inspected_at timestamptz not null default now()
);

-- Full history of every action and decision
create table history (
  id bigint generated always as identity primary key,
  application_id bigint not null references applications(id),
  user_id bigint not null references users(id),
  action text not null,
  remarks text,
  created_at timestamptz not null default now()
);

create table saplings (
  id bigint generated always as identity primary key,
  application_id bigint not null references applications(id),
  species text,
  location geography(point, 4326),
  planted_on date,
  status text not null default 'due' check (status in ('due','planted','alive','dead','verified'))
);

create table photos (
  id bigint generated always as identity primary key,
  application_id bigint not null references applications(id),
  sapling_id bigint references saplings(id),
  kind text not null check (kind in ('application','inspection','before','after','sapling')),
  file_url text not null,
  image_hash text,                    -- to flag reused images
  location geography(point, 4326),
  taken_at timestamptz
);
