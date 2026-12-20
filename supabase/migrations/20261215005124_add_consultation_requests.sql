create table public.consultation_requests (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  clinic_name text not null check (char_length(btrim(clinic_name)) between 1 and 80),
  director_name text not null check (char_length(btrim(director_name)) between 1 and 40),
  phone text not null check (char_length(phone) between 9 and 20),
  consent_at timestamptz not null default now(),
  notified_at timestamptz
);

create index consultation_requests_unnotified_idx
  on public.consultation_requests (created_at, id)
  where notified_at is null;

alter table public.consultation_requests enable row level security;

revoke all on table public.consultation_requests from anon, authenticated;
revoke all on sequence public.consultation_requests_id_seq from anon, authenticated;
grant select, insert, update, delete on table public.consultation_requests to service_role;
grant usage, select on sequence public.consultation_requests_id_seq to service_role;

create extension if not exists pg_cron with schema pg_catalog;

select cron.schedule(
  'codoctor-consultation-retention',
  '0 18 * * *',
  $$delete from public.consultation_requests
      where created_at < now() - interval '90 days'$$
);
