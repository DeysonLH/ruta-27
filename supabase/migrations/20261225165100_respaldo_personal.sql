-- Respaldo por registro: cada gasto, meta o sesión es una fila del dueño.
create table public.records (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null check (kind in ('account','category','tx','recurring','goal','goalMove','debt','day','custom','settings')),
  id text not null check (char_length(id) between 1 and 80),
  data jsonb not null,
  deleted boolean not null default false,
  updated_at bigint not null check (updated_at > 0),
  synced_at timestamptz not null default clock_timestamp(),
  primary key (user_id, kind, id),
  check (pg_column_size(data) < 400000)
);
create index records_pull on public.records (user_id, synced_at);
alter table public.records enable row level security;
revoke all on public.records from anon, authenticated;
grant select on public.records to authenticated;
create policy "solo mis registros" on public.records for select to authenticated using (user_id = (select auth.uid()));

-- Escritura única: gana el cambio más reciente, así dos celulares no se pisan.
create or replace function public.push_records(items jsonb) returns integer
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); n integer;
begin
  if uid is null then raise exception 'sin sesion' using errcode = '42501'; end if;
  if jsonb_typeof(items) <> 'array' or jsonb_array_length(items) > 500 then raise exception 'lote invalido' using errcode = '22023'; end if;
  insert into public.records as r (user_id, kind, id, data, deleted, updated_at)
  select uid, i->>'kind', i->>'id', i->'data', coalesce((i->>'deleted')::boolean, false), (i->>'updated_at')::bigint
  from jsonb_array_elements(items) i
  on conflict (user_id, kind, id) do update
    set data = excluded.data, deleted = excluded.deleted, updated_at = excluded.updated_at, synced_at = clock_timestamp()
    where r.updated_at < excluded.updated_at;
  get diagnostics n = row_count;
  return n;
end $$;
revoke all on function public.push_records(jsonb) from public, anon;
grant execute on function public.push_records(jsonb) to authenticated;

-- Registro cerrado: solo entra quien tiene un código de activación de un solo uso.
create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table private.invites (
  code_hash text primary key,
  claimed_email text,
  claimed_at timestamptz,
  used_at timestamptz
);
alter table private.invites enable row level security;

create or replace function public.claim_invite(p_hash text, p_email text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update private.invites set claimed_email = lower(p_email), claimed_at = now()
  where code_hash = p_hash and used_at is null;
  return found;
end $$;
create or replace function public.finish_invite(p_hash text) returns void
language sql security definer set search_path = '' as $$
  update private.invites set used_at = now() where code_hash = p_hash;
$$;
revoke all on function public.claim_invite(text, text) from public, anon, authenticated;
revoke all on function public.finish_invite(text) from public, anon, authenticated;
grant execute on function public.claim_invite(text, text) to service_role;
grant execute on function public.finish_invite(text) to service_role;

create or replace function private.only_invited() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from private.invites
                 where claimed_email = lower(new.email) and used_at is null
                   and claimed_at > now() - interval '2 minutes') then
    raise exception 'registro cerrado' using errcode = '42501';
  end if;
  return new;
end $$;
revoke all on function private.only_invited() from public, anon, authenticated;
create trigger only_invited before insert on auth.users for each row execute function private.only_invited();
