-- Weiterleiten: eigener Link nur zum Ansehen des 3D-Hauses, jederzeit abschaltbar
alter table public.haus_projekte add column if not exists zeig text unique;
create or replace function public.haus_weiterleiten(t text, an boolean default true) returns text
language plpgsql security definer set search_path to '' as $function$
declare z text;
begin
  if length(coalesce(t, '')) < 32 then raise exception 'Link ungültig'; end if;
  if an then
    update public.haus_projekte p set zeig = coalesce(p.zeig, replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '')) where p.token = t and p.weg is null and p.modell ? 'raus' returning zeig into z;
  else
    update public.haus_projekte p set zeig = null where p.token = t;
  end if;
  if not found then raise exception 'Projekt nicht gefunden'; end if;
  return z;
end $function$;
create or replace function public.haus_zeigen(z text) returns jsonb
language sql stable security definer set search_path to '' as $function$
  select jsonb_build_object('farbe', p.s ->> 'farbe', 'plan', p.plan ->> 'd', 'modell', p.modell, 'einrichtung', p.einrichtung) from public.haus_projekte p where length(z) >= 32 and p.zeig = z and p.weg is null and p.modell ? 'raus' $function$;
create or replace function public.haus_luft_ok(n text) returns boolean
language sql stable security definer set search_path to '' as $function$
  select exists (select 1 from public.haus_projekte p
    where p.zeig = nullif(current_setting('request.headers', true), '')::json ->> 'x-hausprojekt'
      and length(p.zeig) >= 32 and p.weg is null and p.modell ? 'raus' and p.id::text = split_part(n, '/', 1)
      and coalesce(p.modell -> 'ort' -> 'luft', '[]'::jsonb) ? n) $function$;
revoke all on function public.haus_weiterleiten(text, boolean), public.haus_zeigen(text), public.haus_luft_ok(text) from public;
grant execute on function public.haus_weiterleiten(text, boolean), public.haus_zeigen(text), public.haus_luft_ok(text) to anon, authenticated;
drop policy if exists haus_gast_sieht_luftbild on storage.objects;
create policy haus_gast_sieht_luftbild on storage.objects for select to anon, authenticated using (bucket_id = 'haus' and public.haus_luft_ok(name));
