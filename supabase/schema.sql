begin;
create table public.profiles(user_id uuid primary key references auth.users on delete cascade, display_name text not null check(length(trim(display_name)) between 1 and 50));
create table public.preferences(user_id uuid primary key references auth.users on delete cascade, genres int[] not null default '{}', language text check(length(language)<=2),region text not null default 'IN' check(region ~ '^[A-Z]{2}$'));
create table public.collections(user_id uuid references auth.users on delete cascade,id uuid default gen_random_uuid(),name text not null check(length(trim(name)) between 1 and 60),primary key(user_id,id),unique(user_id,name));
do $$
declare t text;
begin
foreach t in array array['watchlist','favorites','watched','ratings','collection_items'] loop
execute format('create table public.%I(
user_id uuid references auth.users on delete cascade,
media_type text check(media_type in (''movie'',''tv'')),tmdb_id integer check(tmdb_id>0),
item jsonb not null check(jsonb_typeof(item)=''object'' and octet_length(item::text)<4096 and item ? ''id'' and item->>''id''=tmdb_id::text),
created_at timestamptz not null default now(),%s)',t,
case when t='collection_items' then 'collection_id uuid, foreign key(user_id,collection_id) references public.collections(user_id,id) on delete cascade,primary key(user_id,collection_id,media_type,tmdb_id)'
when t='ratings' then 'rating smallint not null check(rating between 1 and 10),primary key(user_id,media_type,tmdb_id)'
else 'primary key(user_id,media_type,tmdb_id)' end);
end loop;
foreach t in array array['profiles','preferences','watchlist','favorites','watched','ratings','collections','collection_items'] loop
execute format('alter table public.%I enable row level security',t);
execute format('revoke all on public.%I from anon,public,authenticated',t);
execute format('grant select,insert,update,delete on public.%I to authenticated',t);
execute format('create policy owner_only on public.%I for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id)',t);
end loop;
end $$;
commit;
