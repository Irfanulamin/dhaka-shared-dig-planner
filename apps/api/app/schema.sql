create schema if not exists oligoli;
create extension if not exists vector;

create table if not exists organisations (
  id text primary key, name text not null, type text not null check (type in ('agency','city','admin')),
  is_private boolean not null default false, active boolean not null default true, cities text[] not null
);
create table if not exists people (
  id text primary key, name text not null, email text not null unique, org_id text not null references organisations,
  role text not null check (role in ('agency','city','admin')), active boolean not null default true,
  last_sign_in timestamptz
);
-- The official logo of an organisation is a file of the website. The picture of a person lies at Cloudinary.
alter table organisations add column if not exists logo text;
alter table people add column if not exists picture text;
-- Which sign-in account belongs to which email. It stays when the sample starts again.
create table if not exists logins (email text primary key, auth_id text not null unique);
create table if not exists merges (
  id text primary key, options jsonb not null, blocked_by jsonb not null, chosen text not null, shared_length_m int not null,
  status text not null check (status in ('proposed','accepted','declined','approved')), created_at timestamptz not null default now()
);
create table if not exists roadworks (
  id text primary key, org_id text not null references organisations, city text not null, title text not null, road text not null,
  line jsonb not null, purpose text not null check (purpose in ('water','sewer','drainage','gas','power','internet','metro','road_repair','road_safety')),
  depth_m numeric not null check (depth_m > 0), width_m numeric not null check (width_m > 0),
  lanes_closed int not null check (lanes_closed >= 0), total_lanes int not null check (total_lanes >= lanes_closed),
  start_date date not null, end_date date not null check (end_date >= start_date), earliest_start date not null, latest_end date not null,
  status text not null check (status in ('draft','in_review','approved','working','restored','closed','rejected','cancelled')),
  merge_id text references merges on delete set null, reason text, is_simulated boolean not null default true, created_at timestamptz not null default now()
);
create index if not exists roadworks_city_status on roadworks (city, status);
create index if not exists roadworks_org on roadworks (org_id);
create table if not exists roadwork_steps (id bigint generated always as identity primary key, roadwork_id text not null references roadworks on delete cascade, at date not null, what text not null, by text not null);
create index if not exists roadwork_steps_roadwork on roadwork_steps (roadwork_id);
create table if not exists merge_members (
  merge_id text not null references merges on delete cascade, roadwork_id text not null references roadworks on delete cascade, position int not null,
  response text not null default 'pending' check (response in ('pending','accepted','declined')), primary key (merge_id, roadwork_id)
);
create table if not exists notes (
  id text primary key, roadwork_id text not null references roadworks on delete cascade, org_id text references organisations,
  type text not null check (type in ('school','hospital','market','wheelchair','event')), note text not null, avoid_from date, avoid_to date,
  created_at timestamptz not null default now()
);
create table if not exists delays (id bigint generated always as identity primary key, roadwork_id text not null references roadworks on delete cascade, old_end date not null, new_end date not null, reason text not null, created_at timestamptz not null default now());
create table if not exists photos (id text primary key, roadwork_id text not null references roadworks on delete cascade, stage text not null check (stage in ('before','after')), url text not null, by_role text not null, created_at timestamptz not null default now());
-- An organisation that wants to join. The super admin answers.
create table if not exists requests (
  id text primary key, org_name text not null, type text not null check (type in ('agency','city')), is_private boolean not null default false, cities text[] not null,
  person text not null, email text not null, why text not null, status text not null default 'waiting' check (status in ('waiting','approved','rejected')), answer text not null default '', at text not null
);
create table if not exists settings (key text primary key, value jsonb not null);
-- The change log only grows.
create table if not exists audit (
  n bigint generated always as identity primary key, id text not null unique, at text not null, role text not null, who text not null, what text not null,
  entity text not null, before text not null default '', after text not null default '', roadwork_id text
);
create table if not exists ai_answers (
  id text primary key, feature text not null, input_hash text not null, roadwork_id text, merge_id text, model text not null, used_fallback boolean not null,
  answer jsonb not null, sources jsonb not null, ms int not null, human_decision text, created_at timestamptz not null default now()
);
create index if not exists ai_answers_input on ai_answers (feature, input_hash);
create table if not exists documents (id text primary key, title text not null, publisher text not null, url text, published date, kind text not null check (kind in ('rule','report','case')), is_simulated boolean not null default false);
create table if not exists pieces (
  id text primary key, document_id text not null references documents on delete cascade, heading text not null, body text not null, embedding vector(768),
  words tsvector generated always as (to_tsvector('english', heading || ' ' || body)) stored
);
create index if not exists pieces_words on pieces using gin (words);
create table if not exists limits (key text primary key, n int not null, until timestamptz not null);

-- Nobody reaches a table from the browser. Only this server does.
alter table organisations enable row level security; alter table people enable row level security; alter table logins enable row level security;
alter table merges enable row level security; alter table roadworks enable row level security; alter table roadwork_steps enable row level security;
alter table merge_members enable row level security; alter table notes enable row level security; alter table requests enable row level security;
alter table delays enable row level security; alter table photos enable row level security; alter table settings enable row level security;
alter table audit enable row level security; alter table ai_answers enable row level security; alter table documents enable row level security;
alter table pieces enable row level security; alter table limits enable row level security;
