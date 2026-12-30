-- Supabase > SQL Editor: run once
create table public.cafes (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  slug text not null unique check (slug ~ '^[a-z0-9-]{3,40}$'),
  stamps_needed int not null default 10 check (stamps_needed between 2 and 30),
  created_at timestamptz not null default now()
);

create table public.customers (
  id uuid primary key default gen_random_uuid(),
  cafe_id uuid not null references public.cafes(id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  email text check (char_length(email) <= 120),
  birthday date,
  consent boolean not null default false,
  stamps int not null default 0,
  free_coffees int not null default 0,
  last_visit timestamptz,
  last_wished int,
  created_at timestamptz not null default now(),
  unique (cafe_id, phone)
);

alter table public.cafes enable row level security;
alter table public.customers enable row level security;

create policy "owner cafes" on public.cafes for all to authenticated
  using (owner_id = auth.uid()) with check (owner_id = auth.uid());

create policy "owner customers" on public.customers for all to authenticated
  using (exists (select 1 from public.cafes c where c.id = cafe_id and c.owner_id = auth.uid()))
  with check (exists (select 1 from public.cafes c where c.id = cafe_id and c.owner_id = auth.uid()));

grant select, insert, update, delete on public.cafes, public.customers to authenticated;
grant select, update on public.customers to service_role;
grant select on public.cafes to service_role;

-- public: cafe name for the QR page
create function public.cafe_info(p_slug text)
returns table (name text, stamps_needed int)
language sql security definer set search_path = public as
$$ select name, stamps_needed from cafes where slug = p_slug $$;

-- public: register from QR. Existing customers are NOT overwritten.
create function public.register_customer(
  p_slug text, p_name text, p_phone text, p_email text, p_birthday date, p_consent boolean)
returns text
language plpgsql security definer set search_path = public as $$
declare v_cafe uuid; v_new int;
begin
  select id into v_cafe from cafes where slug = p_slug;
  if v_cafe is null then raise exception 'Cafe not found'; end if;
  insert into customers (cafe_id, name, phone, email, birthday, consent)
  values (v_cafe, trim(p_name), p_phone, nullif(trim(p_email), ''), p_birthday, coalesce(p_consent, false))
  on conflict (cafe_id, phone) do nothing;
  get diagnostics v_new = row_count;
  return case when v_new = 1 then 'new' else 'existing' end;
end $$;

-- staff: +1 stamp, auto free coffee when card is full
create function public.add_stamp(p_customer uuid)
returns public.customers
language plpgsql security invoker set search_path = public as $$
declare r customers; need int;
begin
  select c.stamps_needed into need from cafes c
    join customers cu on cu.cafe_id = c.id where cu.id = p_customer;
  update customers set
    free_coffees = free_coffees + case when stamps + 1 >= need then 1 else 0 end,
    stamps = case when stamps + 1 >= need then 0 else stamps + 1 end,
    last_visit = now()
  where id = p_customer returning * into r;
  return r;
end $$;

create function public.redeem_coffee(p_customer uuid)
returns public.customers
language sql security invoker set search_path = public as
$$ update customers set free_coffees = free_coffees - 1
   where id = p_customer and free_coffees > 0 returning * $$;

-- used by the daily birthday email (server only)
create function public.birthdays_today()
returns table (id uuid, name text, email text, cafe text, year int)
language sql security definer set search_path = public as $$
  with t as (select (now() at time zone 'Asia/Kolkata')::date d)
  select cu.id, cu.name, cu.email, c.name, extract(year from t.d)::int
  from customers cu join cafes c on c.id = cu.cafe_id, t
  where cu.consent and cu.email is not null and cu.birthday is not null
    and to_char(cu.birthday, 'MM-DD') = to_char(t.d, 'MM-DD')
    and cu.last_wished is distinct from extract(year from t.d)::int
  limit 250
$$;

revoke execute on function public.birthdays_today() from public, anon, authenticated;
grant execute on function public.birthdays_today() to service_role;
grant execute on function public.cafe_info(text) to anon, authenticated;
grant execute on function public.register_customer(text,text,text,text,date,boolean) to anon, authenticated;
