-- Create the owner account in Supabase Auth before applying this migration.
-- Replace owner@example.com below with that account's exact email address.

create table if not exists public.site_owner (
  id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

insert into public.site_owner (id)
select id
from auth.users
where lower(email) = lower('shre4911@gmail.com')
on conflict (id) do nothing;

revoke all on public.site_owner from anon, authenticated;
alter table public.site_owner enable row level security;

create or replace function public.is_site_owner()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.site_owner as owner_account
    where owner_account.id = (select auth.uid())
  );
$$;

revoke all on function public.is_site_owner() from public;
grant execute on function public.is_site_owner() to anon, authenticated;

create table if not exists public.profiles (
  id integer primary key check (id = 1),
  owner_id uuid not null references public.site_owner (id),
  display_name text not null default 'Mia',
  username text not null default '@mia',
  biography text not null default '',
  image_url text not null default '',
  is_published boolean not null default true,
  updated_at timestamptz not null default now()
);

create table if not exists public.categories (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.site_owner (id),
  title text not null,
  slug text not null unique check (slug ~ '^[a-z0-9-]+$'),
  description text not null default '',
  image_url text not null default '',
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.products (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.site_owner (id),
  category_id uuid references public.categories (id) on delete set null,
  name text not null,
  description text not null default '',
  price numeric(12, 2) not null check (price >= 0),
  original_price numeric(12, 2) check (original_price is null or original_price >= 0),
  image_url text not null default '',
  shopping_url text not null check (shopping_url ~ '^https?://'),
  sort_order integer not null default 0,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.theme_settings (
  id integer primary key check (id = 1),
  owner_id uuid not null references public.site_owner (id),
  background_color text not null default '#f8f6f2' check (background_color ~ '^#[0-9A-Fa-f]{6}$'),
  accent_color text not null default '#8b6555' check (accent_color ~ '^#[0-9A-Fa-f]{6}$'),
  updated_at timestamptz not null default now()
);

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.theme_settings enable row level security;

revoke all on public.profiles, public.categories, public.products, public.theme_settings from anon, authenticated;
grant select on public.profiles, public.categories, public.products, public.theme_settings to anon, authenticated;
grant insert, update, delete on public.profiles, public.categories, public.products, public.theme_settings to authenticated;

create policy "Visitors can read published profiles"
on public.profiles for select to anon, authenticated
using (is_published = true);

create policy "Owner manages profile"
on public.profiles for all to authenticated
using (public.is_site_owner() and owner_id = (select auth.uid()))
with check (public.is_site_owner() and owner_id = (select auth.uid()));

create policy "Visitors can read published categories"
on public.categories for select to anon, authenticated
using (is_published = true);

create policy "Owner manages categories"
on public.categories for all to authenticated
using (public.is_site_owner() and owner_id = (select auth.uid()))
with check (public.is_site_owner() and owner_id = (select auth.uid()));

create policy "Visitors can read published products"
on public.products for select to anon, authenticated
using (is_published = true);

create policy "Owner manages products"
on public.products for all to authenticated
using (public.is_site_owner() and owner_id = (select auth.uid()))
with check (public.is_site_owner() and owner_id = (select auth.uid()));

create policy "Visitors can read shop theme"
on public.theme_settings for select to anon, authenticated
using (id = 1);

create policy "Owner manages shop theme"
on public.theme_settings for all to authenticated
using (public.is_site_owner() and owner_id = (select auth.uid()))
with check (public.is_site_owner() and owner_id = (select auth.uid()));

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'profiles') then
      alter publication supabase_realtime add table public.profiles;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'categories') then
      alter publication supabase_realtime add table public.categories;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'products') then
      alter publication supabase_realtime add table public.products;
    end if;
    if not exists (select 1 from pg_publication_tables where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'theme_settings') then
      alter publication supabase_realtime add table public.theme_settings;
    end if;
  end if;
end;
$$;

insert into public.profiles (id, owner_id, display_name, username, biography, is_published)
select 1, id, 'Mia', '@mia', 'A thoughtful edit of the things I wear, use, and love.', true
from public.site_owner
on conflict (id) do nothing;

insert into public.theme_settings (id, owner_id)
select 1, id from public.site_owner
on conflict (id) do nothing;

insert into public.categories (owner_id, title, slug, description, image_url, sort_order)
select owner_account.id, starter.title, starter.slug, starter.description, starter.image_url, starter.sort_order
from public.site_owner as owner_account
cross join (values
  ('Fashion & Clothing', 'fashion', 'Pieces I reach for on repeat.', 'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1200&q=85', 0),
  ('Beauty & Skincare', 'beauty', 'A little everyday self-care.', 'https://images.unsplash.com/photo-1608248543803-ba4f8c70ae0b?auto=format&fit=crop&w=1200&q=85', 1),
  ('Jewellery & Accessories', 'jewellery', 'The finishing touches.', 'https://images.unsplash.com/photo-1611652022419-a9419f74343d?auto=format&fit=crop&w=1200&q=85', 2),
  ('Favourite Products', 'favourites', 'The things I truly love.', 'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1200&q=85', 3),
  ('Amazon Finds', 'amazon', 'Little finds, big joy.', 'https://images.unsplash.com/photo-1607082349566-187342175e2f?auto=format&fit=crop&w=1200&q=85', 4),
  ('Home & Lifestyle', 'home', 'Thoughtful details for home.', 'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=1200&q=85', 5),
  ('My Recommendations', 'recommendations', 'Curated, considered, and loved.', 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1200&q=85', 6),
  ('Contact Me', 'contact', 'Questions about a find? Get in touch.', 'https://images.unsplash.com/photo-1497366754035-f200968a6e72?auto=format&fit=crop&w=1200&q=85', 7)
) as starter(title, slug, description, image_url, sort_order)
on conflict (slug) do nothing;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('mia-assets', 'mia-assets', true, 8388608, array['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Anyone can view Mia shop images"
on storage.objects for select to anon, authenticated
using (bucket_id = 'mia-assets');

create policy "Owner uploads Mia shop images"
on storage.objects for insert to authenticated
with check (
  bucket_id = 'mia-assets'
  and public.is_site_owner()
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Owner updates Mia shop images"
on storage.objects for update to authenticated
using (
  bucket_id = 'mia-assets'
  and public.is_site_owner()
  and (storage.foldername(name))[1] = (select auth.uid())::text
)
with check (
  bucket_id = 'mia-assets'
  and public.is_site_owner()
  and (storage.foldername(name))[1] = (select auth.uid())::text
);

create policy "Owner deletes Mia shop images"
on storage.objects for delete to authenticated
using (
  bucket_id = 'mia-assets'
  and public.is_site_owner()
  and (storage.foldername(name))[1] = (select auth.uid())::text
);
