create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  display_name text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.vocabulary_words (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  word text not null,
  phonetic text,
  meaning text not null,
  meaning_vi text,
  example text,
  audio_url text,
  correct_streak integer not null default 0,
  incorrect_streak integer not null default 0,
  times_seen integer not null default 0,
  times_correct integer not null default 0,
  last_reviewed_at timestamptz,
  next_review_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint vocabulary_words_word_not_blank check (length(trim(word)) > 0),
  constraint vocabulary_words_meaning_not_blank check (length(trim(meaning)) > 0),
  constraint vocabulary_words_correct_streak_nonnegative check (correct_streak >= 0),
  constraint vocabulary_words_incorrect_streak_nonnegative check (incorrect_streak >= 0),
  constraint vocabulary_words_times_seen_nonnegative check (times_seen >= 0),
  constraint vocabulary_words_times_correct_nonnegative check (times_correct >= 0),
  constraint vocabulary_words_correct_not_over_seen check (times_correct <= times_seen)
);

create unique index if not exists vocabulary_words_user_word_unique
  on public.vocabulary_words (user_id, lower(word));

create index if not exists vocabulary_words_user_next_review_idx
  on public.vocabulary_words (user_id, next_review_at, correct_streak);

create table if not exists public.topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  slug text not null,
  color text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint topics_name_not_blank check (length(trim(name)) > 0),
  constraint topics_slug_not_blank check (length(trim(slug)) > 0)
);

create unique index if not exists topics_user_slug_unique
  on public.topics (user_id, slug);

create index if not exists topics_user_name_idx
  on public.topics (user_id, name);

create table if not exists public.vocabulary_word_topics (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  word_id uuid not null references public.vocabulary_words(id) on delete cascade,
  topic_id uuid not null references public.topics(id) on delete cascade,
  created_at timestamptz not null default now()
);

create unique index if not exists vocabulary_word_topics_word_topic_unique
  on public.vocabulary_word_topics (word_id, topic_id);

create index if not exists vocabulary_word_topics_user_idx
  on public.vocabulary_word_topics (user_id);

create index if not exists vocabulary_word_topics_topic_idx
  on public.vocabulary_word_topics (topic_id);

create table if not exists public.quiz_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  word_id uuid not null references public.vocabulary_words(id) on delete cascade,
  is_correct boolean not null,
  selected_answer text,
  correct_answer text not null,
  created_at timestamptz not null default now()
);

create index if not exists quiz_attempts_user_created_idx
  on public.quiz_attempts (user_id, created_at desc);

create table if not exists public.ipa_symbols (
  id uuid primary key default gen_random_uuid(),
  symbol text not null,
  category text not null,
  category_label text not null,
  example_word text not null,
  meaning_vi text not null,
  description text,
  audio_text text not null,
  audio_url text,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ipa_symbols_category_valid check (
    category in ('monophthong', 'diphthong', 'voiceless_consonant', 'voiced_consonant')
  )
);

create unique index if not exists ipa_symbols_symbol_category_unique
  on public.ipa_symbols (symbol, category);

create index if not exists ipa_symbols_sort_idx
  on public.ipa_symbols (sort_order);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

drop trigger if exists vocabulary_words_set_updated_at on public.vocabulary_words;
create trigger vocabulary_words_set_updated_at
  before update on public.vocabulary_words
  for each row execute function public.set_updated_at();

drop trigger if exists topics_set_updated_at on public.topics;
create trigger topics_set_updated_at
  before update on public.topics
  for each row execute function public.set_updated_at();

drop trigger if exists ipa_symbols_set_updated_at on public.ipa_symbols;
create trigger ipa_symbols_set_updated_at
  before update on public.ipa_symbols
  for each row execute function public.set_updated_at();

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, display_name)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'display_name', split_part(new.email, '@', 1))
  )
  on conflict (id) do update
    set email = excluded.email,
        display_name = excluded.display_name;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.validate_vocabulary_word_topic_owner()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if not exists (
    select 1 from public.vocabulary_words
    where id = new.word_id and user_id = new.user_id
  ) then
    raise exception 'word does not belong to user';
  end if;

  if not exists (
    select 1 from public.topics
    where id = new.topic_id and user_id = new.user_id
  ) then
    raise exception 'topic does not belong to user';
  end if;

  return new;
end;
$$;

drop trigger if exists vocabulary_word_topics_validate_owner on public.vocabulary_word_topics;
create trigger vocabulary_word_topics_validate_owner
  before insert or update on public.vocabulary_word_topics
  for each row execute function public.validate_vocabulary_word_topic_owner();

alter table public.profiles enable row level security;
alter table public.vocabulary_words enable row level security;
alter table public.topics enable row level security;
alter table public.vocabulary_word_topics enable row level security;
alter table public.quiz_attempts enable row level security;
alter table public.ipa_symbols enable row level security;

drop policy if exists "Users can read their own profile" on public.profiles;
create policy "Users can read their own profile"
  on public.profiles for select
  using (auth.uid() = id);

drop policy if exists "Users can update their own profile" on public.profiles;
create policy "Users can update their own profile"
  on public.profiles for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

drop policy if exists "Users can read their own vocabulary" on public.vocabulary_words;
create policy "Users can read their own vocabulary"
  on public.vocabulary_words for select
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own vocabulary" on public.vocabulary_words;
create policy "Users can create their own vocabulary"
  on public.vocabulary_words for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own vocabulary" on public.vocabulary_words;
create policy "Users can update their own vocabulary"
  on public.vocabulary_words for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own vocabulary" on public.vocabulary_words;
create policy "Users can delete their own vocabulary"
  on public.vocabulary_words for delete
  using (auth.uid() = user_id);

drop policy if exists "Users can read their own topics" on public.topics;
create policy "Users can read their own topics"
  on public.topics for select
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own topics" on public.topics;
create policy "Users can create their own topics"
  on public.topics for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own topics" on public.topics;
create policy "Users can update their own topics"
  on public.topics for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own topics" on public.topics;
create policy "Users can delete their own topics"
  on public.topics for delete
  using (auth.uid() = user_id);

drop policy if exists "Users can read their own word topics" on public.vocabulary_word_topics;
create policy "Users can read their own word topics"
  on public.vocabulary_word_topics for select
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own word topics" on public.vocabulary_word_topics;
create policy "Users can create their own word topics"
  on public.vocabulary_word_topics for insert
  with check (auth.uid() = user_id);

drop policy if exists "Users can update their own word topics" on public.vocabulary_word_topics;
create policy "Users can update their own word topics"
  on public.vocabulary_word_topics for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

drop policy if exists "Users can delete their own word topics" on public.vocabulary_word_topics;
create policy "Users can delete their own word topics"
  on public.vocabulary_word_topics for delete
  using (auth.uid() = user_id);

drop policy if exists "Users can read their own quiz attempts" on public.quiz_attempts;
create policy "Users can read their own quiz attempts"
  on public.quiz_attempts for select
  using (auth.uid() = user_id);

drop policy if exists "Users can create their own quiz attempts" on public.quiz_attempts;
create policy "Users can create their own quiz attempts"
  on public.quiz_attempts for insert
  with check (auth.uid() = user_id);

drop policy if exists "Anyone can read IPA symbols" on public.ipa_symbols;
create policy "Anyone can read IPA symbols"
  on public.ipa_symbols for select
  using (true);
