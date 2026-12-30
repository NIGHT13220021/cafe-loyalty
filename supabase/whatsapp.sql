-- Run once, after schema.sql and admin.sql
alter table public.customers add column welcomed_at timestamptz;
alter table public.customers add column last_offer_at timestamptz;

drop function public.birthdays_today();
create function public.birthdays_today()
returns table (id uuid, name text, phone text, cafe text, year int)
language sql security definer set search_path = public as $$
  with t as (select (now() at time zone 'Asia/Kolkata')::date d)
  select cu.id, cu.name, cu.phone, c.name, extract(year from t.d)::int
  from customers cu join cafes c on c.id = cu.cafe_id, t
  where cu.consent and cu.birthday is not null
    and to_char(cu.birthday, 'MM-DD') = to_char(t.d, 'MM-DD')
    and cu.last_wished is distinct from extract(year from t.d)::int
  limit 250
$$;

-- picks customers not messaged in the last 24 hours and marks them
create function public.claim_offer_batch(p_cafe uuid, p_limit int)
returns table (id uuid, name text, phone text)
language sql security definer set search_path = public as $$
  update customers cu set last_offer_at = now()
  where cu.id in (
    select x.id from customers x
    where x.cafe_id = p_cafe and x.consent
      and (x.last_offer_at is null or x.last_offer_at < now() - interval '24 hours')
    order by x.created_at limit p_limit for update skip locked)
  returning cu.id, cu.name, cu.phone
$$;

revoke execute on function public.birthdays_today() from public, anon, authenticated;
revoke execute on function public.claim_offer_batch(uuid, int) from public, anon, authenticated;
grant execute on function public.birthdays_today() to service_role;
grant execute on function public.claim_offer_batch(uuid, int) to service_role;
