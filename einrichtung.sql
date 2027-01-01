-- Hausprojekt: Tabellen, Zugriffsregeln und Funktionen. Kann mehrfach ausgeführt werden.
create table if not exists public.haus_berater (email text primary key);
alter table public.haus_berater enable row level security;
revoke all on public.haus_berater from anon, authenticated;
insert into public.haus_berater values ('DEINE-MAIL@beispiel.de') on conflict do nothing;

create table if not exists public.haus_projekte (
  id uuid primary key default gen_random_uuid(),
  token text unique not null default replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''),
  s jsonb not null default '{"v":1,"umbau":[]}', nr int not null default 0,
  status text not null default 'Neu', notiz text not null default '',
  dateien jsonb not null default '[]', muell jsonb not null default '[]',
  fragen jsonb not null default '[]', fraus bigint, plan jsonb,
  mit_link boolean not null default false,
  erstellt timestamptz not null default now(), geoeffnet timestamptz, zuletzt timestamptz, abgeschickt timestamptz
);
alter table public.haus_projekte enable row level security;
revoke all on public.haus_projekte from anon, authenticated;
grant select, insert, update, delete on public.haus_projekte to authenticated;

create or replace function public.haus_ist_berater() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.haus_berater b where b.email = lower(coalesce(auth.jwt() ->> 'email', ''))) $$;
drop policy if exists haus_berater_alles on public.haus_projekte;
create policy haus_berater_alles on public.haus_projekte for all to authenticated
  using ((select public.haus_ist_berater())) with check ((select public.haus_ist_berater()));

-- Kunde: nur über den geheimen Link, nur das eigene Projekt, ohne Notiz und Status
create or replace function public.haus_sicht(p public.haus_projekte) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 's', p.s, 'nr', p.nr, 'dateien', p.dateien, 'abgeschickt', p.abgeschickt,
    'fragen', case when p.fraus is null then '[]'::jsonb else coalesce((select jsonb_agg(f order by o) from jsonb_array_elements(p.fragen) with ordinality x(f, o) where coalesce(f ->> 'von', '') <> 'Berater'), '[]'::jsonb) end,
    'plan', case when p.plan ? 'raus' then p.plan end) $$;

create or replace function public.haus_oeffnen(t text) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p public.haus_projekte;
begin
  if public.haus_ist_berater() then select * into p from public.haus_projekte where token = t;
  else update public.haus_projekte set geoeffnet = coalesce(geoeffnet, now()), zuletzt = now() where token = t returning * into p; end if;
  if p.id is null then return null; end if;
  return public.haus_sicht(p);
end $$;

-- Nachgereichte Etagen: plan.zus = {"O":"dgA"} nennt je Etage eine Außenwand, die nur die neue Fassung hat.
-- Speichert der Kunde noch eine alte Fassung, bleibt die neue Etage stehen, alle anderen Etagen kommen von ihm.
create or replace function public.haus_plan_mischen(alt jsonb, neu text) returns text language plpgsql immutable set search_path = '' as $$
declare z record; n jsonb; e jsonb; r text := 'KEOPD';
begin
  if not (alt ? 'zus') then return neu; end if;
  begin n := neu::jsonb; exception when others then return alt ->> 'd'; end;
  if jsonb_typeof(n) is distinct from 'array' then return alt ->> 'd'; end if;
  for z in select key, value from jsonb_each_text(alt -> 'zus') loop
    if not exists (select 1 from jsonb_array_elements(n) f, jsonb_array_elements(case when jsonb_typeof(f -> 'w') = 'array' then f -> 'w' else '[]'::jsonb end) w where f ->> 'c' = z.key and w ->> 0 = z.value) then
      select f into e from jsonb_array_elements((alt ->> 'd')::jsonb) f where f ->> 'c' = z.key limit 1;
      if e is not null then n := coalesce((select jsonb_agg(f) from jsonb_array_elements(n) f where f ->> 'c' <> z.key), '[]'::jsonb) || jsonb_build_array(e); end if;
    end if;
  end loop;
  return (select jsonb_agg(f order by strpos(r, f ->> 'c')) from jsonb_array_elements(n) f)::text;
end $$;
revoke all on function public.haus_plan_mischen(jsonb, text) from public, anon, authenticated;
create or replace function public.haus_speichern(t text, daten jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
declare p public.haus_projekte;
begin
  if pg_column_size(daten) > 300000 then raise exception 'Zu viele Daten'; end if;
  select * into p from public.haus_projekte where token = t for update;
  if p.id is null then raise exception 'Link ungültig'; end if;
  if jsonb_typeof(daten -> 's') = 'object' then p.s := daten -> 's'; end if;
  if jsonb_typeof(daten -> 'nr') = 'number' then p.nr := least(99, greatest(0, (daten ->> 'nr')::numeric))::int; end if;
  if p.fraus is not null and jsonb_typeof(daten -> 'antworten') = 'object' then
    select coalesce(jsonb_agg(case when coalesce(f ->> 'von', '') <> 'Berater' and daten -> 'antworten' ? (f ->> 'i')
      then f || jsonb_build_object('a', left(daten -> 'antworten' ->> (f ->> 'i'), 600), 'von', case when daten -> 'antworten' ->> (f ->> 'i') = '' then '' else 'Kunde' end) else f end order by o), '[]'::jsonb)
      into p.fragen from jsonb_array_elements(p.fragen) with ordinality x(f, o);
  end if;
  if p.plan ? 'raus' and jsonb_typeof(daten -> 'plan_d') = 'string' then
    p.plan := p.plan || jsonb_build_object('d', public.haus_plan_mischen(p.plan, daten ->> 'plan_d'), 'm', coalesce(daten -> 'plan_m', '{}'::jsonb));
  end if;
  if jsonb_typeof(daten -> 'arten') = 'object' then
    select coalesce(jsonb_agg(case when daten -> 'arten' ? (f ->> 'id') then f || jsonb_build_object('art', left(daten -> 'arten' ->> (f ->> 'id'), 20)) else f end order by o), '[]'::jsonb)
      into p.dateien from jsonb_array_elements(p.dateien) with ordinality x(f, o);
  end if;
  update public.haus_projekte set s = p.s, nr = p.nr, fragen = p.fragen, plan = p.plan, dateien = p.dateien, zuletzt = now() where id = p.id;
  return true;
end $$;

create or replace function public.haus_datei(t text, datei text, name text, weg boolean default false) returns boolean language plpgsql security definer set search_path = '' as $$
declare p public.haus_projekte;
begin
  select * into p from public.haus_projekte where token = t for update;
  if p.id is null or split_part(datei, '/', 1) <> p.id::text then raise exception 'Link ungültig'; end if;
  if weg then
    update public.haus_projekte set zuletzt = now(), muell = muell || to_jsonb(datei),
      dateien = coalesce((select jsonb_agg(f order by o) from jsonb_array_elements(dateien) with ordinality x(f, o) where f ->> 'id' <> datei), '[]'::jsonb)
      where id = p.id and exists (select 1 from jsonb_array_elements(dateien) f where f ->> 'id' = datei);
  elsif jsonb_array_length(p.dateien) < 120 then
    update public.haus_projekte set zuletzt = now(), dateien = dateien || jsonb_build_object('id', left(datei, 120), 'name', left(name, 120), 'art', '', 'von', 'Kunde', 'zeit', (extract(epoch from now()) * 1000)::bigint) where id = p.id;
  else raise exception 'Zu viele Dateien'; end if;
  return true;
end $$;

create or replace function public.haus_fertig(t text, was text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if was = 'plan' then update public.haus_projekte set zuletzt = now(), plan = plan || jsonb_build_object('zurueck', (extract(epoch from now()) * 1000)::bigint) where token = t and plan ? 'raus';
  else update public.haus_projekte set zuletzt = now(), abgeschickt = now() where token = t; end if;
  return found;
end $$;

-- Ablage für Pläne und Fotos: nicht öffentlich
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
  values ('haus', 'haus', false, 33554432, array['image/jpeg','image/png','image/webp','image/gif','image/heic','image/heif','application/pdf'])
  on conflict (id) do update set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;
create or replace function public.haus_upload_ok(n text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.haus_projekte p where p.id::text = split_part(n, '/', 1))
    and (select count(*) from storage.objects o where o.bucket_id = 'haus' and o.name like split_part(n, '/', 1) || '/%') < 150 $$;
drop policy if exists haus_hochladen on storage.objects;
create policy haus_hochladen on storage.objects for insert to anon, authenticated with check (bucket_id = 'haus' and public.haus_upload_ok(name));
drop policy if exists haus_berater_dateien on storage.objects;
create policy haus_berater_dateien on storage.objects for all to authenticated
  using (bucket_id = 'haus' and (select public.haus_ist_berater())) with check (bucket_id = 'haus' and (select public.haus_ist_berater()));

revoke all on function public.haus_sicht(public.haus_projekte), public.haus_oeffnen(text), public.haus_speichern(text, jsonb), public.haus_datei(text, text, text, boolean), public.haus_fertig(text, text), public.haus_ist_berater(), public.haus_upload_ok(text) from public, anon, authenticated;
grant execute on function public.haus_oeffnen(text), public.haus_speichern(text, jsonb), public.haus_datei(text, text, text, boolean), public.haus_fertig(text, text), public.haus_ist_berater(), public.haus_upload_ok(text) to anon, authenticated;

-- Womit der Link benutzt wurde: nur Handy, Tablet oder Computer, jeweils mit dem letzten Zeitpunkt
alter table public.haus_projekte add column if not exists geraete jsonb not null default '{}';
create or replace function public.haus_geraet(t text, art text) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if art not in ('handy', 'tablet', 'computer') or public.haus_ist_berater() then return false; end if;
  update public.haus_projekte set geraete = geraete || jsonb_build_object(art, (extract(epoch from now()) * 1000)::bigint) where token = t;
  return found;
end $$;
revoke all on function public.haus_geraet(text, text) from public, anon, authenticated;
grant execute on function public.haus_geraet(text, text) to anon, authenticated;

-- Anfrage von der Startseite: legt ein Projekt an, den Link verschickt danach der Berater
alter table public.haus_projekte add column if not exists anfrage jsonb;
create or replace function public.haus_anfragen(daten jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
declare n text := btrim(coalesce(daten ->> 'name', '')); m text := lower(btrim(coalesce(daten ->> 'mail', ''))); neu boolean := coalesce(daten ->> 'start', '') = 'neu'; z jsonb;
begin
  if jsonb_typeof(daten) is distinct from 'object' or pg_column_size(daten) > 8000 then raise exception 'Zu viele Daten'; end if;
  if coalesce(daten ->> 'web', '') <> '' then return true; end if;
  if length(n) < 2 or length(n) > 200 then raise exception 'Name fehlt'; end if;
  if length(m) > 200 or m !~ '^[^@[:space:]<>",;?&]+@[^@[:space:]<>",;?&]+\.[a-z]{2,}$' then raise exception 'E-Mail stimmt nicht'; end if;
  if (select count(*) from public.haus_projekte where anfrage is not null and erstellt > now() - interval '1 day') >= 30
    or (select count(*) from public.haus_projekte where anfrage ->> 'mail' = m and erstellt > now() - interval '1 day') >= 3 then raise exception 'Zu oft angefragt'; end if;
  select coalesce(jsonb_agg(distinct v), '[]'::jsonb) into z from jsonb_array_elements_text(case when jsonb_typeof(daten -> 'ziel') = 'array' then daten -> 'ziel' else '[]'::jsonb end) v
    where v in ('bad', 'kueche', 'einr', 'energie') or (not neu and v in ('umbau', 'anbau')) or (neu and v = 'haus');
  insert into public.haus_projekte (mit_link, s, anfrage) values (true,
    jsonb_strip_nulls(jsonb_build_object('v', 1, 'umbau', '[]'::jsonb, 'name', n, 'kontakt', m, 'start', case when neu then 'neu' else 'best' end,
      'ziel', case when jsonb_array_length(z) > 0 then z end, 'plz', nullif(left(btrim(daten ->> 'plz'), 5), ''), 'ort', nullif(left(btrim(daten ->> 'ort'), 80), ''), 'farbe', nullif(left(daten ->> 'farbe', 10), ''))),
    jsonb_build_object('mail', m, 'text', left(coalesce(daten ->> 'text', ''), 1000)));
  return true;
end $$;
revoke all on function public.haus_anfragen(jsonb) from public, anon, authenticated;
grant execute on function public.haus_anfragen(jsonb) to anon, authenticated;

-- Bestätigung durch den Kunden: {antworten:ms, n:Anzahl Fragen, modell:ms}
alter table public.haus_projekte add column if not exists auftrag jsonb not null default '{}';
create or replace function public.haus_fertig(t text, was text) returns boolean language plpgsql security definer set search_path = '' as $$
declare p public.haus_projekte; j bigint := (extract(epoch from now()) * 1000)::bigint; l jsonb;
begin
  select * into p from public.haus_projekte where token = t for update;
  if p.id is null then return false; end if;
  if was = 'plan' then
    if not coalesce(p.plan ? 'raus', false) then return false; end if;
    update public.haus_projekte set zuletzt = now(), plan = plan || jsonb_build_object('zurueck', j) where id = p.id;
  elsif was in ('antworten', 'modell') then
    select coalesce(jsonb_agg(f), '[]'::jsonb) into l from jsonb_array_elements(p.fragen) f where coalesce(f ->> 'von', '') <> 'Berater';
    if p.fraus is not null and exists (select 1 from jsonb_array_elements(l) f where btrim(coalesce(f ->> 'a', '')) = '') then raise exception 'Es sind noch Rückfragen offen'; end if;
    if was = 'modell' and coalesce(p.s ->> 'start', '') <> 'neu' and coalesce((p.plan ->> 'zurueck')::bigint, 0) = 0 then raise exception 'Der Grundriss ist noch nicht geprüft'; end if;
    update public.haus_projekte set zuletzt = now(), auftrag = auftrag || jsonb_build_object(was, j, 'n', jsonb_array_length(l)) where id = p.id;
  else update public.haus_projekte set zuletzt = now(), abgeschickt = now() where id = p.id; end if;
  return true;
end $$;
create or replace function public.haus_sicht(p public.haus_projekte) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 's', p.s, 'nr', p.nr, 'dateien', p.dateien, 'abgeschickt', p.abgeschickt, 'auftrag', p.auftrag,
    'fragen', case when p.fraus is null then '[]'::jsonb else coalesce((select jsonb_agg(f order by o) from jsonb_array_elements(p.fragen) with ordinality x(f, o) where coalesce(f ->> 'von', '') <> 'Berater'), '[]'::jsonb) end,
    'plan', case when p.plan ? 'raus' then p.plan end) $$;

-- 3D-Haus: Zusatzangaben zum Grundriss, für den Kunden erst nach der Freigabe sichtbar
alter table public.haus_projekte add column if not exists modell jsonb;
create or replace function public.haus_sicht(p public.haus_projekte) returns jsonb language sql immutable set search_path = '' as $$
  select jsonb_build_object('id', p.id, 's', p.s, 'nr', p.nr, 'dateien', p.dateien, 'abgeschickt', p.abgeschickt, 'auftrag', p.auftrag, 'dreid', coalesce(p.modell ? 'raus', false),
    'fragen', case when p.fraus is null then '[]'::jsonb else coalesce((select jsonb_agg(f order by o) from jsonb_array_elements(p.fragen) with ordinality x(f, o) where coalesce(f ->> 'von', '') <> 'Berater'), '[]'::jsonb) end,
    'plan', case when p.plan ? 'raus' then p.plan end) $$;
create or replace function public.haus_modell(t text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', p.s ->> 'name', 'farbe', p.s ->> 'farbe', 'plan', p.plan ->> 'd', 'modell', p.modell) from public.haus_projekte p where p.token = t and p.modell ? 'raus' $$;
revoke all on function public.haus_modell(text) from public, anon, authenticated;
grant execute on function public.haus_modell(text) to anon, authenticated;

-- ---------- Einrichten im 3D-Haus: Möbel, Türen und Fenster. Getrennt vom geprüften Grundriss
alter table public.haus_projekte add column if not exists einrichtung jsonb;
create or replace function public.haus_modell(t text) returns jsonb language sql stable security definer set search_path = '' as $$
  select jsonb_build_object('name', p.s ->> 'name', 'farbe', p.s ->> 'farbe', 'plan', p.plan ->> 'd', 'modell', p.modell, 'einrichtung', p.einrichtung) from public.haus_projekte p where p.token = t and p.modell ? 'raus' $$;
create or replace function public.haus_einrichten(t text, d jsonb) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if jsonb_typeof(d) is distinct from 'object' or length(d::text) > 250000 then raise exception 'Das lässt sich so nicht speichern'; end if;
  update public.haus_projekte p set einrichtung = d where p.token = t and p.modell ? 'raus';
  if not found then raise exception 'Projekt nicht gefunden'; end if;
  return true;
end $$;
revoke all on function public.haus_einrichten(text, jsonb) from public, anon, authenticated;
grant execute on function public.haus_einrichten(text, jsonb) to anon, authenticated;
