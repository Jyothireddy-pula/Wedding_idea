-- Phase 1 foundation. All user-facing access is subject to RLS; privileged
-- provisioning, payment, moderation, and erasure operations belong on servers.

create type public.app_user_status as enum ('active', 'banned', 'deleted');
create type public.event_status as enum ('draft', 'payment_pending', 'active', 'closed', 'expired');
create type public.plan_name as enum ('basic', 'premium', 'custom');
create type public.member_status as enum ('pending', 'approved', 'rejected', 'removed');
create type public.event_side as enum ('bride', 'groom', 'both');
create type public.photo_status as enum ('pending', 'approved', 'rejected', 'hidden');
create type public.report_status as enum ('open', 'reviewing', 'resolved', 'dismissed');
create type public.payment_status as enum ('created', 'paid', 'failed', 'refunded');

create table public.users (
  id uuid primary key references auth.users (id) on delete cascade,
  phone_hash text unique,
  status public.app_user_status not null default 'active',
  is_admin boolean not null default false,
  created_at timestamptz not null default now(),
  constraint users_phone_hash_format check (phone_hash is null or phone_hash ~ '^[0-9a-f]{64}$')
);

create table public.organisers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.users (id) on delete restrict,
  display_name text not null check (length(btrim(display_name)) between 1 and 120),
  created_at timestamptz not null default now()
);

create table public.events (
  id uuid primary key default gen_random_uuid(),
  organiser_id uuid not null references public.organisers (id) on delete restrict,
  couple_names text not null check (length(btrim(couple_names)) between 1 and 160),
  venue text not null check (length(btrim(venue)) between 1 and 240),
  wedding_date date not null,
  expires_at timestamptz not null,
  plan public.plan_name not null,
  guest_limit integer not null check (guest_limit > 0),
  status public.event_status not null default 'draft',
  daily_like_limit integer not null default 30 check (daily_like_limit between 1 and 500),
  qr_token_version integer not null default 1 check (qr_token_version > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint events_expiry_window check (
    expires_at >= wedding_date::timestamptz
    and expires_at <= (wedding_date + interval '30 days')::timestamptz
  ),
  constraint events_plan_capacity check (
    (plan = 'basic' and guest_limit <= 200)
    or (plan = 'premium' and guest_limit <= 600)
    or plan = 'custom'
  )
);

create index events_organiser_status_idx on public.events (organiser_id, status);
create index events_status_expiry_idx on public.events (status, expires_at);

create table public.event_members (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  user_id uuid not null references public.users (id) on delete restrict,
  role text not null default 'guest' check (role = 'guest'),
  status public.member_status not null default 'pending',
  side public.event_side not null default 'both',
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  unique (event_id, user_id),
  unique (event_id, id)
);

create index event_members_user_status_idx on public.event_members (user_id, status, event_id);
create index event_members_event_status_idx on public.event_members (event_id, status, created_at);

create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  member_id uuid not null,
  first_name text not null check (length(btrim(first_name)) between 1 and 80),
  date_of_birth date not null,
  gender text not null check (length(btrim(gender)) between 1 and 40),
  interested_in text[] not null check (cardinality(interested_in) between 1 and 10),
  min_age integer not null default 18 check (min_age between 18 and 100),
  max_age integer not null default 100 check (max_age between 18 and 100),
  city text not null check (length(btrim(city)) between 1 and 120),
  profession text check (profession is null or length(profession) <= 120),
  bio text check (bio is null or length(bio) <= 500),
  instagram_handle text check (instagram_handle is null or instagram_handle ~ '^[A-Za-z0-9._]{1,30}$'),
  is_visible boolean not null default false,
  is_paused boolean not null default false,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (event_id, id),
  unique (event_id, member_id),
  foreign key (event_id, member_id) references public.event_members (event_id, id) on delete cascade,
  constraint profiles_age_range check (min_age <= max_age),
  constraint profiles_adult check (date_of_birth <= (current_date - interval '18 years')::date)
);

create index profiles_discovery_idx on public.profiles (event_id, is_visible, is_paused)
  where deleted_at is null;

create table public.photos (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  profile_id uuid not null references public.profiles (id) on delete cascade,
  storage_path text not null unique check (storage_path !~ '(^/|\\.\\.)'),
  status public.photo_status not null default 'pending',
  sort_order smallint not null default 0 check (sort_order between 0 and 2),
  created_at timestamptz not null default now(),
  foreign key (event_id, profile_id) references public.profiles (event_id, id) on delete cascade,
  unique (profile_id, sort_order)
);

create index photos_profile_status_idx on public.photos (profile_id, status, sort_order);

create table public.guest_list (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete cascade,
  phone_hash text not null check (phone_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  unique (event_id, phone_hash)
);

create table public.hidden_contacts (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  owner_member_id uuid not null,
  phone_hash text not null check (phone_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  unique (event_id, owner_member_id, phone_hash),
  foreign key (event_id, owner_member_id) references public.event_members (event_id, id) on delete cascade
);

create index hidden_contacts_owner_idx on public.hidden_contacts (event_id, owner_member_id);

create table public.likes (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  from_member_id uuid not null,
  to_member_id uuid not null,
  created_at timestamptz not null default now(),
  foreign key (event_id, from_member_id) references public.event_members (event_id, id) on delete cascade,
  foreign key (event_id, to_member_id) references public.event_members (event_id, id) on delete cascade,
  unique (event_id, from_member_id, to_member_id),
  check (from_member_id <> to_member_id)
);

create index likes_incoming_idx on public.likes (event_id, to_member_id, from_member_id);
create index likes_daily_limit_idx on public.likes (from_member_id, created_at);

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  member_low_id uuid not null,
  member_high_id uuid not null,
  created_at timestamptz not null default now(),
  continued_by_low boolean not null default false,
  continued_by_high boolean not null default false,
  retained_until timestamptz,
  foreign key (event_id, member_low_id) references public.event_members (event_id, id) on delete cascade,
  foreign key (event_id, member_high_id) references public.event_members (event_id, id) on delete cascade,
  unique (event_id, member_low_id, member_high_id),
  unique (event_id, id),
  check (member_low_id < member_high_id)
);

create index matches_low_idx on public.matches (event_id, member_low_id, created_at desc);
create index matches_high_idx on public.matches (event_id, member_high_id, created_at desc);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  match_id uuid not null references public.matches (id) on delete cascade,
  sender_member_id uuid not null references public.event_members (id) on delete cascade,
  body text not null check (length(btrim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create index messages_match_created_idx on public.messages (match_id, created_at);

create table public.contact_shares (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  match_id uuid not null,
  owner_member_id uuid not null,
  contact_type text not null check (contact_type in ('phone', 'instagram')),
  shared_handle text,
  created_at timestamptz not null default now(),
  foreign key (event_id, match_id) references public.matches (event_id, id) on delete cascade,
  foreign key (event_id, owner_member_id) references public.event_members (event_id, id) on delete cascade,
  unique (match_id, owner_member_id, contact_type),
  check (
    (contact_type = 'phone' and shared_handle is null)
    or (contact_type = 'instagram' and shared_handle ~ '^[A-Za-z0-9._]{1,30}$')
  )
);

create index contact_shares_match_idx on public.contact_shares (match_id, created_at);

create table public.blocks (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  blocker_member_id uuid not null,
  blocked_member_id uuid not null,
  created_at timestamptz not null default now(),
  foreign key (event_id, blocker_member_id) references public.event_members (event_id, id) on delete cascade,
  foreign key (event_id, blocked_member_id) references public.event_members (event_id, id) on delete cascade,
  unique (event_id, blocker_member_id, blocked_member_id),
  check (blocker_member_id <> blocked_member_id)
);

create index blocks_pair_idx on public.blocks (event_id, blocker_member_id, blocked_member_id);
create index blocks_reverse_pair_idx on public.blocks (event_id, blocked_member_id, blocker_member_id);

create table public.reports (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null,
  reporter_member_id uuid not null,
  subject_member_id uuid not null,
  reason text not null check (length(btrim(reason)) between 1 and 100),
  details text check (details is null or length(details) <= 2000),
  status public.report_status not null default 'open',
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  foreign key (event_id, reporter_member_id) references public.event_members (event_id, id) on delete cascade,
  foreign key (event_id, subject_member_id) references public.event_members (event_id, id) on delete cascade,
  check (reporter_member_id <> subject_member_id)
);

create index reports_queue_idx on public.reports (status, created_at);

create table public.consents (
  id bigint generated always as identity primary key,
  event_id uuid not null,
  member_id uuid not null,
  consent_type text not null check (consent_type in ('privacy_notice', 'matchmaking', 'photo_processing', 'continued_chat')),
  policy_version text not null check (length(btrim(policy_version)) between 1 and 40),
  granted boolean not null,
  recorded_at timestamptz not null default now(),
  foreign key (event_id, member_id) references public.event_members (event_id, id) on delete cascade
);

create index consents_member_type_idx on public.consents (event_id, member_id, consent_type, recorded_at desc);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  event_id uuid not null references public.events (id) on delete restrict,
  organiser_id uuid not null references public.organisers (id) on delete restrict,
  provider_order_id text unique,
  provider_payment_id text unique,
  provider_event_id text unique,
  amount_paise bigint not null check (amount_paise > 0),
  currency text not null default 'INR' check (currency = 'INR'),
  status public.payment_status not null default 'created',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index payments_organiser_created_idx on public.payments (organiser_id, created_at desc);

create table public.audit_logs (
  id bigint generated always as identity primary key,
  actor_user_id uuid references public.users (id) on delete set null,
  event_id uuid references public.events (id) on delete set null,
  action text not null check (length(btrim(action)) between 1 and 120),
  target_type text check (target_type is null or length(target_type) <= 80),
  target_id text check (target_id is null or length(target_id) <= 120),
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index audit_logs_created_idx on public.audit_logs (created_at desc);
create index audit_logs_actor_idx on public.audit_logs (actor_user_id, created_at desc);

-- Predicate helpers run as the table owner so RLS policies can safely query
-- memberships without recursive policy evaluation. They disclose booleans only.
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select exists (
    select 1 from public.users u
    where u.id = auth.uid() and u.is_admin and u.status = 'active'
  );
$$;

create function public.is_approved_member(p_event_id uuid, p_member_id uuid, p_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select exists (
    select 1
    from public.event_members em
    join public.users u on u.id = em.user_id
    join public.events e on e.id = em.event_id
    where em.event_id = p_event_id
      and em.id = p_member_id
      and (p_user_id is null or em.user_id = p_user_id)
      and em.status = 'approved'
      and u.status = 'active'
      and e.status = 'active'
      and e.expires_at > now()
  );
$$;

create function public.owns_event(p_event_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select exists (
    select 1
    from public.events e
    join public.organisers o on o.id = e.organiser_id
    where e.id = p_event_id and o.user_id = auth.uid()
  );
$$;

create function public.has_block(p_event_id uuid, p_first_member uuid, p_second_member uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select exists (
    select 1 from public.blocks b
    where b.event_id = p_event_id
      and ((b.blocker_member_id = p_first_member and b.blocked_member_id = p_second_member)
        or (b.blocker_member_id = p_second_member and b.blocked_member_id = p_first_member))
  );
$$;

create function public.is_hidden_from(p_event_id uuid, p_owner_member_id uuid, p_viewer_user_id uuid default auth.uid())
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select exists (
    select 1
    from public.hidden_contacts h
    join public.event_members owner_member
      on owner_member.event_id = h.event_id and owner_member.id = h.owner_member_id
    join public.users viewer on viewer.id = p_viewer_user_id
    where h.event_id = p_event_id
      and h.owner_member_id = p_owner_member_id
      and h.phone_hash = viewer.phone_hash
  );
$$;

create function public.has_active_consent(p_event_id uuid, p_member_id uuid, p_consent_type text)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select coalesce((
    select c.granted
    from public.consents c
    where c.event_id = p_event_id
      and c.member_id = p_member_id
      and c.consent_type = p_consent_type
    order by c.recorded_at desc, c.id desc
    limit 1
  ), false);
$$;

create function public.can_access_match(p_match_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select exists (
    select 1
    from public.matches m
    join public.event_members low_member
      on low_member.event_id = m.event_id and low_member.id = m.member_low_id
    join public.event_members high_member
      on high_member.event_id = m.event_id and high_member.id = m.member_high_id
    where m.id = p_match_id
      and (low_member.user_id = auth.uid() or high_member.user_id = auth.uid())
      and low_member.status = 'approved'
      and high_member.status = 'approved'
      and exists (
        select 1 from public.users low_user, public.users high_user, public.events e
        where low_user.id = low_member.user_id and low_user.status = 'active'
          and high_user.id = high_member.user_id and high_user.status = 'active'
          and e.id = m.event_id
          and public.has_active_consent(m.event_id, low_member.id, 'privacy_notice')
          and public.has_active_consent(m.event_id, high_member.id, 'privacy_notice')
          and (
            (
              e.status = 'active' and e.expires_at > now()
              and public.has_active_consent(m.event_id, low_member.id, 'matchmaking')
              and public.has_active_consent(m.event_id, high_member.id, 'matchmaking')
            )
            or (
              m.continued_by_low and m.continued_by_high and m.retained_until > now()
              and public.has_active_consent(m.event_id, low_member.id, 'continued_chat')
              and public.has_active_consent(m.event_id, high_member.id, 'continued_chat')
            )
          )
      )
      and not public.has_block(m.event_id, low_member.id, high_member.id)
  );
$$;

create function public.can_discover_profile(p_event_id uuid, p_member_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, pg_temp
set row_security = off
as $$
  select exists (
    select 1
    from public.profiles candidate
    join public.event_members viewer
      on viewer.event_id = candidate.event_id
     and viewer.user_id = auth.uid()
     and viewer.status = 'approved'
    join public.profiles viewer_profile
      on viewer_profile.event_id = viewer.event_id
     and viewer_profile.member_id = viewer.id
    where candidate.event_id = p_event_id
      and candidate.member_id = p_member_id
      and candidate.is_visible and not candidate.is_paused and candidate.deleted_at is null
      and viewer_profile.is_visible and not viewer_profile.is_paused and viewer_profile.deleted_at is null
      and exists (
        select 1 from public.photos candidate_photo
        where candidate_photo.profile_id = candidate.id and candidate_photo.status = 'approved'
      )
      and exists (
        select 1 from public.photos viewer_photo
        where viewer_photo.profile_id = viewer_profile.id and viewer_photo.status = 'approved'
      )
      and public.has_active_consent(candidate.event_id, candidate.member_id, 'privacy_notice')
      and public.has_active_consent(candidate.event_id, candidate.member_id, 'matchmaking')
      and public.has_active_consent(viewer.event_id, viewer.id, 'privacy_notice')
      and public.has_active_consent(viewer.event_id, viewer.id, 'matchmaking')
      and candidate.gender = any(viewer_profile.interested_in)
      and viewer_profile.gender = any(candidate.interested_in)
      and date_part('year', age(current_date, candidate.date_of_birth))
        between viewer_profile.min_age and viewer_profile.max_age
      and date_part('year', age(current_date, viewer_profile.date_of_birth))
        between candidate.min_age and candidate.max_age
      and public.is_approved_member(candidate.event_id, candidate.member_id, null)
      and public.is_approved_member(viewer.event_id, viewer.id, auth.uid())
      and not public.has_block(candidate.event_id, candidate.member_id, viewer.id)
      and not public.is_hidden_from(candidate.event_id, candidate.member_id, auth.uid())
  );
$$;

create function public.create_match_for_mutual_like()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $$
declare
  v_low uuid;
  v_high uuid;
begin
  -- Serialize a member's concurrent likes so the per-day cap cannot be raced.
  perform pg_advisory_xact_lock(hashtextextended(new.from_member_id::text, 0));

  if not public.is_approved_member(new.event_id, new.from_member_id)
     or new.from_member_id = new.to_member_id
     or not public.can_discover_profile(new.event_id, new.to_member_id) then
    raise exception 'Like is not permitted';
  end if;

  if (select count(*) from public.likes l
      where l.event_id = new.event_id and l.from_member_id = new.from_member_id
        and l.created_at >= date_trunc('day', now())) >=
     (select e.daily_like_limit from public.events e where e.id = new.event_id) then
    raise exception 'Daily like limit reached';
  end if;

  if exists (
    select 1 from public.likes l
    where l.event_id = new.event_id
      and l.from_member_id = new.to_member_id and l.to_member_id = new.from_member_id
  ) then
    v_low := least(new.from_member_id, new.to_member_id);
    v_high := greatest(new.from_member_id, new.to_member_id);
    insert into public.matches (event_id, member_low_id, member_high_id)
    values (new.event_id, v_low, v_high)
    on conflict (event_id, member_low_id, member_high_id) do nothing;
  end if;

  return new;
end;
$$;

create function public.enforce_event_guest_limit()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $$
declare
  v_limit integer;
begin
  perform pg_advisory_xact_lock(hashtextextended(new.event_id::text, 1));
  select e.guest_limit into v_limit from public.events e where e.id = new.event_id;
  if (select count(*) from public.event_members em
      where em.event_id = new.event_id and em.status in ('pending', 'approved')) >= v_limit then
    raise exception 'Event guest limit reached';
  end if;
  return new;
end;
$$;

create function public.validate_contact_share()
returns trigger
language plpgsql
security definer
set search_path = public, pg_temp
set row_security = off
as $$
begin
  if not exists (
    select 1 from public.matches m
    where m.id = new.match_id and m.event_id = new.event_id
      and new.owner_member_id in (m.member_low_id, m.member_high_id)
  ) then
    raise exception 'Contact share owner must be a match participant';
  end if;

  if new.contact_type = 'instagram' and not exists (
    select 1 from public.profiles p
    where p.event_id = new.event_id and p.member_id = new.owner_member_id
      and p.instagram_handle = new.shared_handle
  ) then
    raise exception 'Instagram handle must match the owner profile';
  end if;

  return new;
end;
$$;

create trigger likes_validate_and_match
before insert on public.likes
for each row execute function public.create_match_for_mutual_like();

create trigger event_members_enforce_guest_limit
before insert on public.event_members
for each row execute function public.enforce_event_guest_limit();

create trigger contact_shares_validate_owner
before insert on public.contact_shares
for each row execute function public.validate_contact_share();

alter table public.users enable row level security;
alter table public.organisers enable row level security;
alter table public.events enable row level security;
alter table public.event_members enable row level security;
alter table public.profiles enable row level security;
alter table public.photos enable row level security;
alter table public.guest_list enable row level security;
alter table public.hidden_contacts enable row level security;
alter table public.likes enable row level security;
alter table public.matches enable row level security;
alter table public.messages enable row level security;
alter table public.contact_shares enable row level security;
alter table public.blocks enable row level security;
alter table public.reports enable row level security;
alter table public.consents enable row level security;
alter table public.payments enable row level security;
alter table public.audit_logs enable row level security;

create policy users_read_self_or_admin on public.users
for select to authenticated using (id = auth.uid() or public.is_admin());

create policy organisers_read_self_or_admin on public.organisers
for select to authenticated using (user_id = auth.uid() or public.is_admin());

create policy events_read_member_or_owner on public.events
for select to authenticated using (
  public.owns_event(id)
  or exists (
    select 1 from public.event_members em
    where em.event_id = events.id and em.user_id = auth.uid()
  )
  or public.is_admin()
);

create policy event_members_read_self_owner_or_admin on public.event_members
for select to authenticated using (
  user_id = auth.uid() or public.owns_event(event_id) or public.is_admin()
);

create policy profiles_read_visible_members on public.profiles
for select to authenticated using (
  exists (
    select 1 from public.event_members owner_member
    where owner_member.event_id = profiles.event_id
      and owner_member.id = profiles.member_id
      and owner_member.user_id = auth.uid()
  )
  or (
    public.can_discover_profile(event_id, member_id)
  )
);

create policy photos_read_visible_profile on public.photos
for select to authenticated using (
  exists (
    select 1 from public.profiles p
    where p.event_id = photos.event_id and p.id = photos.profile_id
      and photos.status = 'approved'
      and public.can_discover_profile(p.event_id, p.member_id)
  )
  or exists (
    select 1 from public.profiles p
    join public.event_members em on em.event_id = p.event_id and em.id = p.member_id
    where p.event_id = photos.event_id and p.id = photos.profile_id
      and em.user_id = auth.uid()
  )
);

-- Deliberately no guest_list policy: hashed invite lists are server-only.
-- Deliberately no likes policy: likes can be inserted but never selected by clients.
create policy likes_insert_own on public.likes
for insert to authenticated with check (
  exists (
    select 1 from public.event_members em
    where em.event_id = likes.event_id and em.id = likes.from_member_id
      and em.user_id = auth.uid() and em.status = 'approved'
  )
);

create policy matches_read_participants on public.matches
for select to authenticated using (public.can_access_match(id));

create policy messages_read_match_participants on public.messages
for select to authenticated using (public.can_access_match(match_id));

create policy messages_insert_match_participant on public.messages
for insert to authenticated with check (
  public.can_access_match(match_id)
  and exists (
    select 1 from public.matches m
    join public.event_members em
      on em.event_id = m.event_id and em.id = messages.sender_member_id
    where m.id = messages.match_id and em.user_id = auth.uid()
  )
);

create policy contact_shares_read_match_participants on public.contact_shares
for select to authenticated using (public.can_access_match(match_id));

create policy contact_shares_insert_owner on public.contact_shares
for insert to authenticated with check (
  public.can_access_match(match_id)
  and exists (
    select 1 from public.event_members em
    where em.event_id = contact_shares.event_id
      and em.id = contact_shares.owner_member_id
      and em.user_id = auth.uid()
  )
);

create policy contact_shares_delete_owner on public.contact_shares
for delete to authenticated using (
  exists (
    select 1 from public.event_members em
    where em.event_id = contact_shares.event_id
      and em.id = contact_shares.owner_member_id
      and em.user_id = auth.uid()
  )
);

create policy blocks_read_owner on public.blocks
for select to authenticated using (
  exists (
    select 1 from public.event_members em
    where em.event_id = blocks.event_id and em.id = blocks.blocker_member_id
      and em.user_id = auth.uid()
  )
);

create policy blocks_insert_owner on public.blocks
for insert to authenticated with check (
  exists (
    select 1 from public.event_members em
    where em.event_id = blocks.event_id and em.id = blocks.blocker_member_id
      and em.user_id = auth.uid() and em.status = 'approved'
  )
);

create policy hidden_contacts_read_owner on public.hidden_contacts
for select to authenticated using (
  exists (
    select 1 from public.event_members em
    where em.event_id = hidden_contacts.event_id
      and em.id = hidden_contacts.owner_member_id and em.user_id = auth.uid()
  )
);

create policy hidden_contacts_insert_owner on public.hidden_contacts
for insert to authenticated with check (
  exists (
    select 1 from public.event_members em
    where em.event_id = hidden_contacts.event_id
      and em.id = hidden_contacts.owner_member_id
      and em.user_id = auth.uid() and em.status = 'approved'
  )
);

create policy hidden_contacts_delete_owner on public.hidden_contacts
for delete to authenticated using (
  exists (
    select 1 from public.event_members em
    where em.event_id = hidden_contacts.event_id
      and em.id = hidden_contacts.owner_member_id and em.user_id = auth.uid()
  )
);

create policy reports_insert_self on public.reports
for insert to authenticated with check (
  exists (
    select 1 from public.event_members reporter
    join public.event_members subject
      on subject.event_id = reporter.event_id
    where reporter.event_id = reports.event_id
      and reporter.id = reports.reporter_member_id
      and reporter.user_id = auth.uid()
      and reporter.status = 'approved'
      and subject.id = reports.subject_member_id
      and subject.status = 'approved'
  )
);

create policy reports_read_admin on public.reports
for select to authenticated using (public.is_admin());

create policy consents_read_self_or_admin on public.consents
for select to authenticated using (
  exists (
    select 1 from public.event_members em
    where em.event_id = consents.event_id and em.id = consents.member_id
      and em.user_id = auth.uid()
  ) or public.is_admin()
);

create policy consents_insert_self on public.consents
for insert to authenticated with check (
  exists (
    select 1 from public.event_members em
    where em.event_id = consents.event_id and em.id = consents.member_id
      and em.user_id = auth.uid()
  )
);

create policy payments_read_organiser_or_admin on public.payments
for select to authenticated using (
  exists (
    select 1 from public.organisers o
    where o.id = payments.organiser_id and o.user_id = auth.uid()
  ) or public.is_admin()
);

create policy audit_logs_read_admin on public.audit_logs
for select to authenticated using (public.is_admin());

-- Only authenticated clients may invoke predicates used by RLS. The trigger
-- function is invoked by PostgreSQL and is not an application RPC.
revoke all on function public.create_match_for_mutual_like() from public, anon, authenticated;
revoke all on function public.enforce_event_guest_limit() from public, anon, authenticated;
revoke all on function public.validate_contact_share() from public, anon, authenticated;
revoke all on function public.is_approved_member(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.has_block(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.is_hidden_from(uuid, uuid, uuid) from public, anon, authenticated;
revoke all on function public.has_active_consent(uuid, uuid, text) from public, anon, authenticated;
revoke all on function public.is_admin() from public, anon;
revoke all on function public.owns_event(uuid) from public, anon;
revoke all on function public.can_access_match(uuid) from public, anon;
revoke all on function public.can_discover_profile(uuid, uuid) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.owns_event(uuid) to authenticated;
grant execute on function public.can_access_match(uuid) to authenticated;
grant execute on function public.can_discover_profile(uuid, uuid) to authenticated;

-- Clients may read and submit only the data allowed by RLS. No client-side
-- provisioning, lifecycle, payment, moderation, or audit writes are granted.
revoke all on table public.users, public.organisers, public.events, public.event_members,
  public.profiles, public.photos, public.guest_list, public.hidden_contacts, public.likes,
  public.matches, public.messages, public.contact_shares, public.blocks, public.reports,
  public.consents, public.payments, public.audit_logs from public, anon, authenticated;
grant select on public.users, public.organisers, public.events, public.event_members,
  public.photos, public.matches, public.messages, public.contact_shares, public.blocks,
  public.hidden_contacts, public.reports, public.consents, public.payments,
  public.audit_logs to authenticated;
grant select (id, event_id, member_id, first_name, gender, interested_in,
  min_age, max_age, city, profession, bio, is_visible, is_paused, deleted_at,
  created_at, updated_at) on public.profiles to authenticated;
grant insert (event_id, from_member_id, to_member_id) on public.likes to authenticated;
grant insert (match_id, sender_member_id, body) on public.messages to authenticated;
grant insert (event_id, blocker_member_id, blocked_member_id) on public.blocks to authenticated;
grant insert (event_id, owner_member_id, phone_hash) on public.hidden_contacts to authenticated;
grant insert (event_id, reporter_member_id, subject_member_id, reason, details)
  on public.reports to authenticated;
grant insert (event_id, member_id, consent_type, policy_version, granted)
  on public.consents to authenticated;
grant insert (event_id, match_id, owner_member_id, contact_type, shared_handle)
  on public.contact_shares to authenticated;
grant delete on public.hidden_contacts, public.contact_shares to authenticated;
grant all on table public.users, public.organisers, public.events, public.event_members,
  public.profiles, public.photos, public.guest_list, public.hidden_contacts, public.likes,
  public.matches, public.messages, public.contact_shares, public.blocks, public.reports,
  public.consents, public.payments, public.audit_logs to service_role;
grant usage, select on sequence public.audit_logs_id_seq to service_role;

-- Supabase private bucket; objects are downloadable only when an approved
-- photo row is visible through its table policy. Uploads use server-issued URLs.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('wedding-photos', 'wedding-photos', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update set public = false, file_size_limit = 5242880,
  allowed_mime_types = excluded.allowed_mime_types;

create policy wedding_photos_read_approved on storage.objects
for select to authenticated using (
  bucket_id = 'wedding-photos'
  and exists (
    select 1 from public.photos p
    where p.storage_path = storage.objects.name and p.status = 'approved'
  )
);
