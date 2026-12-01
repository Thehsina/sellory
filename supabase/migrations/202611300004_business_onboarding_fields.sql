-- Sellory Phase 4: Business Onboarding Fields & Updated Atomic Creation RPC

alter table public.businesses
  add column if not exists business_type text,
  add column if not exists description text;

drop function if exists public.create_business_with_owner(
  text,
  text,
  text,
  text,
  text,
  text,
  text
);

create or replace function public.create_business_with_owner(
  p_name text,
  p_slug text,
  p_business_type text default null,
  p_description text default null,
  p_currency text default 'USD',
  p_timezone text default 'UTC',
  p_phone text default null,
  p_email text default null,
  p_address text default null
)
returns public.businesses
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_business public.businesses;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  -- Ensure profile row exists even if user predates trigger setup
  insert into public.profiles (id, email, full_name)
  select
    u.id,
    coalesce(u.email, ''),
    coalesce(u.raw_user_meta_data ->> 'full_name', '')
  from auth.users u
  where u.id = v_user_id
  on conflict (id) do nothing;

  insert into public.businesses (
    name,
    slug,
    business_type,
    description,
    currency,
    timezone,
    phone,
    email,
    address,
    created_by
  )
  values (
    trim(p_name),
    lower(trim(p_slug)),
    nullif(trim(p_business_type), ''),
    nullif(trim(p_description), ''),
    upper(trim(p_currency)),
    trim(p_timezone),
    nullif(trim(p_phone), ''),
    nullif(trim(p_email), ''),
    nullif(trim(p_address), ''),
    v_user_id
  )
  returning * into v_business;

  insert into public.business_members (business_id, user_id, role, status)
  values (v_business.id, v_user_id, 'owner', 'active');

  return v_business;
end;
$$;

revoke all on function public.create_business_with_owner(text, text, text, text, text, text, text, text, text) from public;
grant execute on function public.create_business_with_owner(text, text, text, text, text, text, text, text, text) to authenticated;
