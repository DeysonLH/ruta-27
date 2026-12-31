-- Versión web: enlaces de un solo uso atados a un correo, que también sirven para cambiar una contraseña olvidada.
alter table private.invites add column if not exists email text, add column if not exists expires_at timestamptz;

create or replace function public.claim_invite(p_hash text, p_email text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update private.invites set claimed_email = lower(p_email), claimed_at = now()
  where code_hash = p_hash and used_at is null
    and (email is null or email = lower(p_email)) and (expires_at is null or expires_at > now());
  return found;
end $$;

-- Solo un enlace atado a un correo puede tocar una cuenta que ya existe.
create or replace function public.invite_account(p_hash text) returns uuid
language sql security definer set search_path = '' as $$
  select u.id from private.invites i join auth.users u on u.email = i.email
  where i.code_hash = p_hash and i.used_at is null and i.claimed_email = i.email;
$$;
revoke all on function public.invite_account(text) from public, anon, authenticated;
grant execute on function public.invite_account(text) to service_role;

-- La clave del horario cifrado: la lee solo su dueño, con la sesión abierta.
create table public.plan_access (
  email text primary key check (email = lower(email)),
  key text not null,
  v integer not null check (v > 0)
);
alter table public.plan_access enable row level security;
revoke all on public.plan_access from anon, authenticated;
grant select on public.plan_access to authenticated;
create policy "solo mi horario" on public.plan_access for select to authenticated using (email = (select auth.jwt() ->> 'email'));
