-- Happen: Tabellen und Zugriffsregeln. Im Supabase SQL Editor einmal komplett ausführen.
-- Grundregel: Jede Person sieht und ändert ausschließlich ihre eigenen Zeilen (Row Level Security).

create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  goal int not null default 2000 check (goal between 1400 and 4500),
  created_at timestamptz not null default now()
);

create table public.entries (
  id uuid primary key,
  user_id uuid not null references auth.users on delete cascade,
  day date not null,
  meal text not null check (meal in ('fruehstueck','mittag','abend','snack')),
  title text not null check (char_length(title) between 1 and 80),
  kcal int not null check (kcal between 0 and 50000),
  protein numeric not null default 0 check (protein between 0 and 5000),
  carbs numeric not null default 0 check (carbs between 0 and 5000),
  fat numeric not null default 0 check (fat between 0 and 5000),
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array' and pg_column_size(items) < 20000),
  photo_path text check (photo_path is null or photo_path = user_id::text || '/' || id::text || '.jpg'),
  created_at timestamptz not null default now()
);
create index entries_user_day on public.entries (user_id, day);

create table public.widget_tokens (
  user_id uuid primary key references auth.users on delete cascade,
  token_hash text not null unique check (token_hash ~ '^[0-9a-f]{64}$')
);

-- Zähler gegen Missbrauch (nur der Server kommt heran)
create table public.rate_limits (
  bucket text not null,
  day date not null default current_date,
  n int not null default 0,
  primary key (bucket, day)
);

alter table public.profiles enable row level security;
alter table public.entries enable row level security;
alter table public.widget_tokens enable row level security;
alter table public.rate_limits enable row level security;

revoke all on public.profiles, public.entries, public.widget_tokens, public.rate_limits from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (goal) on public.profiles to authenticated;
grant select, insert, delete on public.entries to authenticated;
grant select, insert, update on public.widget_tokens to authenticated;
grant all on public.profiles, public.entries, public.widget_tokens, public.rate_limits to service_role;

create policy "eigenes Profil lesen" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "eigenes Ziel ändern" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
create policy "eigene Einträge" on public.entries for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "eigener Widget-Schlüssel" on public.widget_tokens for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

-- Erhöht einen Tageszähler und sagt, ob das Limit noch eingehalten ist.
create function public.hit_limit(p_bucket text, p_max int) returns boolean
language plpgsql security definer set search_path = '' as $$
declare v int;
begin
  insert into public.rate_limits (bucket, day, n) values (p_bucket, current_date, 1)
  on conflict (bucket, day) do update set n = public.rate_limits.n + 1
  returning n into v;
  return v <= p_max;
end $$;
revoke all on function public.hit_limit(text, int) from public, anon, authenticated;
grant execute on function public.hit_limit(text, int) to service_role;

-- Privater Foto-Speicher: nur JPEG, höchstens 1 MB, jede Person nur im eigenen Ordner.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('food', 'food', false, 1048576, array['image/jpeg']);

create policy "eigene Fotos lesen" on storage.objects for select to authenticated
  using (bucket_id = 'food' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "eigene Fotos hochladen" on storage.objects for insert to authenticated
  with check (bucket_id = 'food' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "eigene Fotos löschen" on storage.objects for delete to authenticated
  using (bucket_id = 'food' and (storage.foldername(name))[1] = (select auth.uid())::text);
