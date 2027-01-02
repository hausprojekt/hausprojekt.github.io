-- Zugänge für Externe, Zuständigkeiten je Projekt und Verbesserungswünsche
alter table public.haus_berater add column if not exists uid uuid unique references auth.users (id) on delete set null,
  add column if not exists name text not null default '', add column if not exists rolle text not null default 'extern' check (rolle in ('admin', 'extern')),
  add column if not exists fach text not null default '', add column if not exists aktiv boolean not null default true,
  add column if not exists einladung text unique, add column if not exists einladung_bis timestamptz,
  add column if not exists angelegt timestamptz not null default now(), add column if not exists zuletzt timestamptz;
-- Wer bisher eingetragen war, bleibt Verwalter
update public.haus_berater b set uid = u.id, rolle = 'admin', name = case when b.name = '' then 'Klaus' else b.name end from auth.users u where lower(u.email) = b.email and b.uid is null;

create table if not exists public.haus_zustaendig (projekt uuid not null references public.haus_projekte (id) on delete cascade,
  email text not null references public.haus_berater (email) on delete cascade, darf text not null default 'sehen' check (darf in ('sehen', 'bearbeiten')),
  aufgabe text not null default '', primary key (projekt, email));
create index if not exists haus_zustaendig_email on public.haus_zustaendig (email);
create table if not exists public.haus_wunsch (id uuid primary key default gen_random_uuid(), erstellt timestamptz not null default now(), von text not null, rolle text not null,
  projekt uuid references public.haus_projekte (id) on delete set null, projektname text not null default '', ort text not null default '', text text not null, erledigt timestamptz);
create index if not exists haus_wunsch_projekt on public.haus_wunsch (projekt);
alter table public.haus_zustaendig enable row level security; alter table public.haus_wunsch enable row level security;
revoke all on public.haus_zustaendig, public.haus_wunsch, public.haus_berater from anon, authenticated;

create or replace function public.haus_ist_berater() returns boolean language sql stable security definer set search_path to '' as $f$
  select exists (select 1 from public.haus_berater b where b.uid = auth.uid() and b.aktiv) $f$;
create or replace function public.haus_ist_admin() returns boolean language sql stable security definer set search_path to '' as $f$
  select exists (select 1 from public.haus_berater b where b.uid = auth.uid() and b.aktiv and b.rolle = 'admin') $f$;
create or replace function public.haus_darf(p uuid, schreiben boolean) returns boolean language sql stable security definer set search_path to '' as $f$
  select exists (select 1 from public.haus_berater b left join public.haus_zustaendig z on z.email = b.email and z.projekt = p
    where b.uid = auth.uid() and b.aktiv and (b.rolle = 'admin' or z.darf = 'bearbeiten' or (z.darf = 'sehen' and not schreiben))) $f$;
create or replace function public.haus_darf_datei(n text, schreiben boolean) returns boolean language sql stable security definer set search_path to '' as $f$
  select case when split_part(n, '/', 1) ~ '^[0-9a-f]{8}-[0-9a-f-]{27}$' then public.haus_darf(split_part(n, '/', 1)::uuid, schreiben) else false end $f$;

-- Die ganze Tabelle gehört nur noch dem Verwalter. Externe lesen und schreiben ausschließlich über die Funktionen unten
drop policy if exists haus_berater_alles on public.haus_projekte;
create policy haus_berater_alles on public.haus_projekte for all to authenticated using ((select public.haus_ist_admin())) with check ((select public.haus_ist_admin()));
drop policy if exists haus_berater_dateien on storage.objects;
create policy haus_berater_dateien on storage.objects for all to authenticated using (bucket_id = 'haus' and (select public.haus_ist_admin())) with check (bucket_id = 'haus' and (select public.haus_ist_admin()));
drop policy if exists haus_extern_dateien on storage.objects;
create policy haus_extern_dateien on storage.objects for select to authenticated using (bucket_id = 'haus' and public.haus_darf_datei(name, false));
drop policy if exists haus_extern_dateien_weg on storage.objects;
create policy haus_extern_dateien_weg on storage.objects for delete to authenticated using (bucket_id = 'haus' and public.haus_darf_datei(name, true));

create or replace function public.haus_ich() returns jsonb language plpgsql security definer set search_path to '' as $f$
declare b public.haus_berater;
begin
  update public.haus_berater set zuletzt = now() where uid = auth.uid() and aktiv returning * into b;
  if b.email is null then return null; end if;
  return jsonb_build_object('name', b.name, 'rolle', b.rolle, 'fach', b.fach);
end $f$;
-- Projekte für Externe: ohne den persönlichen Link des Kunden, sonst könnte man damit mehr als erlaubt
create or replace function public.haus_extern_zeile(p public.haus_projekte, z public.haus_zustaendig) returns jsonb language sql stable set search_path to '' as $f$
  select (to_jsonb(p) - 'token' - 'zeig' - 'anfrage' - 'kunde' - 'muell') || jsonb_build_object('token', '', 'kunde', null, 'anfrage', null, 'muell', '[]'::jsonb, 'darf', z.darf, 'aufgabe', z.aufgabe) $f$;
create or replace function public.haus_extern_projekte(nur uuid default null) returns jsonb language sql stable security definer set search_path to '' as $f$
  select coalesce(jsonb_agg(public.haus_extern_zeile(p, z) order by p.erstellt), '[]'::jsonb) from public.haus_berater b join public.haus_zustaendig z on z.email = b.email join public.haus_projekte p on p.id = z.projekt
  where b.uid = auth.uid() and b.aktiv and p.weg is null and (nur is null or p.id = nur) $f$;
create or replace function public.haus_extern_speichern(p uuid, d jsonb) returns jsonb language plpgsql security definer set search_path to '' as $f$
begin
  if not public.haus_darf(p, true) then raise exception 'Nur Ansehen erlaubt'; end if;
  if jsonb_typeof(d) is distinct from 'object' or length(d::text) > 1500000 then raise exception 'Zu viele Daten'; end if;
  update public.haus_projekte q set
    s = case when jsonb_typeof(d -> 's') = 'object' then d -> 's' else q.s end,
    status = case when d ? 'status' then left(d ->> 'status', 40) else q.status end,
    notiz = case when d ? 'notiz' then left(coalesce(d ->> 'notiz', ''), 20000) else q.notiz end,
    dateien = case when jsonb_typeof(d -> 'dateien') = 'array' then d -> 'dateien' else q.dateien end,
    fragen = case when jsonb_typeof(d -> 'fragen') = 'array' then d -> 'fragen' else q.fragen end,
    fraus = case when d ? 'fraus' then (d ->> 'fraus')::bigint else q.fraus end,
    plan = case when jsonb_typeof(d -> 'plan') = 'object' then d -> 'plan' else q.plan end,
    einrichtung = case when jsonb_typeof(d -> 'einrichtung') = 'object' then d -> 'einrichtung' else q.einrichtung end
  where q.id = p and q.weg is null;
  return public.haus_extern_projekte(p) -> 0;
end $f$;

-- Team verwalten, nur für den Verwalter
create or replace function public.haus_team() returns jsonb language plpgsql stable security definer set search_path to '' as $f$
begin
  if not public.haus_ist_admin() then raise exception 'Nur für den Verwalter'; end if;
  return (select coalesce(jsonb_agg(jsonb_build_object('email', b.email, 'name', b.name, 'fach', b.fach, 'aktiv', b.aktiv, 'da', b.uid is not null, 'einladung', case when b.einladung_bis > now() then b.einladung end, 'bis', b.einladung_bis, 'zuletzt', b.zuletzt,
    'projekte', (select coalesce(jsonb_agg(jsonb_build_object('id', z.projekt, 'darf', z.darf, 'aufgabe', z.aufgabe)), '[]'::jsonb) from public.haus_zustaendig z where z.email = b.email)) order by b.angelegt), '[]'::jsonb)
    from public.haus_berater b where b.rolle = 'extern');
end $f$;
create or replace function public.haus_team_setzen(d jsonb) returns boolean language plpgsql security definer set search_path to '' as $f$
declare m text := lower(btrim(coalesce(d ->> 'email', ''))); b public.haus_berater;
begin
  if not public.haus_ist_admin() then raise exception 'Nur für den Verwalter'; end if;
  select * into b from public.haus_berater where email = m;
  if b.rolle = 'admin' then raise exception 'Diese Adresse gehört dem Verwalter'; end if;
  if b.email is null then
    if length(m) > 200 or m !~ '^[^@[:space:]<>",;?&]+@[^@[:space:]<>",;?&]+\.[a-z]{2,}$' then raise exception 'E-Mail stimmt nicht'; end if;
    insert into public.haus_berater (email, name, fach, einladung, einladung_bis) values (m, left(btrim(coalesce(d ->> 'name', '')), 80), left(btrim(coalesce(d ->> 'fach', '')), 80), replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), now() + interval '14 days');
  else update public.haus_berater set name = case when d ? 'name' then left(btrim(d ->> 'name'), 80) else name end, fach = case when d ? 'fach' then left(btrim(d ->> 'fach'), 80) else fach end, aktiv = coalesce((d ->> 'aktiv')::boolean, aktiv) where email = m; end if;
  if jsonb_typeof(d -> 'projekte') = 'array' then
    delete from public.haus_zustaendig where email = m;
    insert into public.haus_zustaendig (projekt, email, darf, aufgabe) select distinct on (p.id) p.id, m, case when x ->> 'darf' = 'bearbeiten' then 'bearbeiten' else 'sehen' end, left(btrim(coalesce(x ->> 'aufgabe', '')), 300)
      from jsonb_array_elements(d -> 'projekte') x join public.haus_projekte p on p.id::text = x ->> 'id';
  end if;
  return true;
end $f$;
create or replace function public.haus_team_link(m text) returns boolean language plpgsql security definer set search_path to '' as $f$
begin
  if not public.haus_ist_admin() then raise exception 'Nur für den Verwalter'; end if;
  update public.haus_berater set einladung = replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', ''), einladung_bis = now() + interval '14 days' where email = m and rolle = 'extern';
  return found;
end $f$;
create or replace function public.haus_team_weg(m text) returns boolean language plpgsql security definer set search_path to '' as $f$
declare u uuid;
begin
  if not public.haus_ist_admin() then raise exception 'Nur für den Verwalter'; end if;
  delete from public.haus_berater where email = m and rolle = 'extern' returning uid into u;
  if not found then return false; end if;
  if u is not null then delete from auth.users where id = u; end if;
  return true;
end $f$;
-- Nur für die Serverfunktion haus-konto: Einladung prüfen und einlösen
create or replace function public.haus_einladung(z text) returns jsonb language sql stable security definer set search_path to '' as $f$
  select jsonb_build_object('email', b.email, 'name', b.name, 'uid', coalesce(b.uid, (select u.id from auth.users u where lower(u.email) = b.email))) from public.haus_berater b where length(z) = 64 and b.einladung = z and b.einladung_bis > now() and b.aktiv and b.rolle = 'extern' $f$;
create or replace function public.haus_einladung_ein(z text, u uuid) returns boolean language plpgsql security definer set search_path to '' as $f$
begin update public.haus_berater set uid = u, einladung = null, einladung_bis = null where length(z) = 64 and einladung = z and einladung_bis > now() and aktiv and rolle = 'extern'; return found; end $f$;

-- Verbesserungswünsche: absenden dürfen alle mit gültigem Link oder Anmeldung, lesen nur der Verwalter
create or replace function public.haus_wunsch_senden(t text, d jsonb) returns boolean language plpgsql security definer set search_path to '' as $f$
declare x text := btrim(coalesce(d ->> 'text', '')); b public.haus_berater; p public.haus_projekte; v text; r text;
begin
  if length(x) < 3 or length(x) > 3000 then raise exception 'Text fehlt'; end if;
  select * into b from public.haus_berater where uid = auth.uid() and aktiv;
  if length(coalesce(t, '')) >= 32 then select * into p from public.haus_projekte q where (q.token = t or q.zeig = t) and q.weg is null;
  elsif b.email is not null and (d ->> 'projekt') ~ '^[0-9a-f-]{36}$' and public.haus_darf((d ->> 'projekt')::uuid, false) then select * into p from public.haus_projekte q where q.id = (d ->> 'projekt')::uuid; end if;
  if b.email is null and p.id is null then raise exception 'Link ungültig'; end if;
  if (select count(*) from public.haus_wunsch w where w.erstellt > now() - interval '1 day' and (p.id is null or w.projekt = p.id)) >= 40 or (select count(*) from public.haus_wunsch w where w.erstellt > now() - interval '1 day') >= 300 then raise exception 'Zu oft'; end if;
  if b.email is not null then v := coalesce(nullif(b.name, ''), b.email); r := case when b.rolle = 'admin' then 'Berater' else 'Extern' end;
  elsif p.token = t then v := coalesce(nullif(btrim(p.s ->> 'name'), ''), 'Ohne Namen'); r := 'Kunde';
  else v := coalesce(nullif(left(btrim(d ->> 'name'), 80), ''), 'Ohne Namen'); r := 'Gast'; end if;
  insert into public.haus_wunsch (von, rolle, projekt, projektname, ort, text) values (left(v, 200), r, p.id, left(coalesce(nullif(p.titel, ''), p.s ->> 'name', ''), 200), left(coalesce(d ->> 'ort', ''), 300), x);
  return true;
end $f$;
create or replace function public.haus_wuensche() returns jsonb language plpgsql stable security definer set search_path to '' as $f$
begin
  if not public.haus_ist_admin() then raise exception 'Nur für den Verwalter'; end if;
  return (select coalesce(jsonb_agg(to_jsonb(w) order by w.erstellt desc), '[]'::jsonb) from (select * from public.haus_wunsch order by erstellt desc limit 300) w);
end $f$;
create or replace function public.haus_wunsch_setzen(w uuid, fertig boolean, weg boolean default false) returns boolean language plpgsql security definer set search_path to '' as $f$
begin
  if not public.haus_ist_admin() then raise exception 'Nur für den Verwalter'; end if;
  if weg then delete from public.haus_wunsch where id = w; else update public.haus_wunsch set erledigt = case when fertig then now() end where id = w; end if;
  return found;
end $f$;

revoke all on function public.haus_ist_admin(), public.haus_darf(uuid, boolean), public.haus_darf_datei(text, boolean), public.haus_ich(), public.haus_extern_zeile(public.haus_projekte, public.haus_zustaendig), public.haus_extern_projekte(uuid), public.haus_extern_speichern(uuid, jsonb), public.haus_team(), public.haus_team_setzen(jsonb), public.haus_team_link(text), public.haus_team_weg(text), public.haus_einladung(text), public.haus_einladung_ein(text, uuid), public.haus_wunsch_senden(text, jsonb), public.haus_wuensche(), public.haus_wunsch_setzen(uuid, boolean, boolean) from public, anon, authenticated;
grant execute on function public.haus_ist_admin(), public.haus_darf(uuid, boolean), public.haus_darf_datei(text, boolean), public.haus_ich(), public.haus_extern_projekte(uuid), public.haus_extern_speichern(uuid, jsonb), public.haus_team(), public.haus_team_setzen(jsonb), public.haus_team_link(text), public.haus_team_weg(text), public.haus_wuensche(), public.haus_wunsch_setzen(uuid, boolean, boolean) to authenticated;
grant execute on function public.haus_wunsch_senden(text, jsonb) to anon, authenticated;
grant execute on function public.haus_einladung(text), public.haus_einladung_ein(text, uuid) to service_role;
