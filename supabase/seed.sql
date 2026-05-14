-- Run schema.sql first. This seed adds the global IPA table data.
-- audio_url is nullable because the app can play audio_text with browser TTS.

insert into public.ipa_symbols
  (symbol, category, category_label, example_word, meaning_vi, description, audio_text, audio_url, sort_order)
values
  ('i:', 'monophthong', 'Nguyen am don', 'see', 'am i dai nhu see', 'luoi cao phia truoc, moi keo ngang', 'see', null, 10),
  ('I', 'monophthong', 'Nguyen am don', 'sit', 'am i ngan nhu sit', 'luoi cao phia truoc', 'sit', null, 20),
  ('e', 'monophthong', 'Nguyen am don', 'ten', 'am e nhu ten', 'luoi trung phia truoc', 'ten', null, 30),
  ('ae', 'monophthong', 'Nguyen am don', 'cat', 'am a ngan nhu cat', 'mieng mo rong', 'cat', null, 40),
  ('ɑ:', 'monophthong', 'Nguyen am don', 'car', 'am a dai nhu car', 'luoi thap phia sau', 'car', null, 50),
  ('ɒ', 'monophthong', 'Nguyen am don', 'hot', 'am o ngan nhu hot', 'moi tron nhe', 'hot', null, 60),
  ('ɔ:', 'monophthong', 'Nguyen am don', 'saw', 'am o dai nhu saw', 'moi tron, am dai', 'saw', null, 70),
  ('ʊ', 'monophthong', 'Nguyen am don', 'put', 'am u ngan nhu put', 'luoi cao phia sau', 'put', null, 80),
  ('u:', 'monophthong', 'Nguyen am don', 'blue', 'am u dai nhu blue', 'moi tron, luoi cao sau', 'blue', null, 90),
  ('ʌ', 'monophthong', 'Nguyen am don', 'cup', 'am a ngan nhu cup', 'am trung tam', 'cup', null, 100),
  ('ɜ:', 'monophthong', 'Nguyen am don', 'bird', 'am er dai nhu bird', 'am trung tam dai', 'bird', null, 110),
  ('ə', 'monophthong', 'Nguyen am don', 'about', 'schwa, am yeu trong about', 'am tiet khong nhan', 'about', null, 120),
  ('eɪ', 'diphthong', 'Nguyen am doi', 'day', 'am ei nhu day', 'truot tu e ve i', 'day', null, 210),
  ('aɪ', 'diphthong', 'Nguyen am doi', 'my', 'am ai nhu my', 'truot tu a ve i', 'my', null, 220),
  ('ɔɪ', 'diphthong', 'Nguyen am doi', 'boy', 'am oi nhu boy', 'truot tu o ve i', 'boy', null, 230),
  ('aʊ', 'diphthong', 'Nguyen am doi', 'now', 'am au nhu now', 'truot tu a ve u', 'now', null, 240),
  ('əʊ', 'diphthong', 'Nguyen am doi', 'go', 'am ou nhu go', 'truot tu schwa ve u', 'go', null, 250),
  ('ɪə', 'diphthong', 'Nguyen am doi', 'near', 'am ia nhu near', 'truot tu i ngan ve schwa', 'near', null, 260),
  ('eə', 'diphthong', 'Nguyen am doi', 'hair', 'am ea nhu hair', 'truot tu e ve schwa', 'hair', null, 270),
  ('ʊə', 'diphthong', 'Nguyen am doi', 'pure', 'am ua nhu pure', 'truot tu u ngan ve schwa', 'pure', null, 280),
  ('p', 'voiceless_consonant', 'Phu am vo thanh', 'pen', 'am p nhu pen', 'bat hoi manh', 'pen', null, 310),
  ('t', 'voiceless_consonant', 'Phu am vo thanh', 'ten', 'am t nhu ten', 'dau luoi cham loi rang', 'ten', null, 320),
  ('k', 'voiceless_consonant', 'Phu am vo thanh', 'key', 'am k nhu key', 'cuoi luoi nang len', 'key', null, 330),
  ('f', 'voiceless_consonant', 'Phu am vo thanh', 'fan', 'am f nhu fan', 'rang tren cham moi duoi', 'fan', null, 340),
  ('θ', 'voiceless_consonant', 'Phu am vo thanh', 'think', 'am th vo thanh nhu think', 'dau luoi giua hai ham rang', 'think', null, 350),
  ('s', 'voiceless_consonant', 'Phu am vo thanh', 'see', 'am s nhu see', 'day hoi qua khe hep', 'see', null, 360),
  ('ʃ', 'voiceless_consonant', 'Phu am vo thanh', 'she', 'am sh nhu she', 'luoi lui ve sau', 'she', null, 370),
  ('tʃ', 'voiceless_consonant', 'Phu am vo thanh', 'chair', 'am ch nhu chair', 'ket hop t va sh', 'chair', null, 380),
  ('h', 'voiceless_consonant', 'Phu am vo thanh', 'hat', 'am h nhu hat', 'day hoi tu co hong', 'hat', null, 390),
  ('b', 'voiced_consonant', 'Phu am huu thanh', 'boy', 'am b nhu boy', 'hai moi cham nhau, co rung', 'boy', null, 410),
  ('d', 'voiced_consonant', 'Phu am huu thanh', 'dog', 'am d nhu dog', 'dau luoi cham loi rang, co rung', 'dog', null, 420),
  ('g', 'voiced_consonant', 'Phu am huu thanh', 'go', 'am g nhu go', 'cuoi luoi nang len, co rung', 'go', null, 430),
  ('v', 'voiced_consonant', 'Phu am huu thanh', 'van', 'am v nhu van', 'rang tren cham moi duoi, co rung', 'van', null, 440),
  ('ð', 'voiced_consonant', 'Phu am huu thanh', 'this', 'am th huu thanh nhu this', 'dau luoi giua hai ham rang, co rung', 'this', null, 450),
  ('z', 'voiced_consonant', 'Phu am huu thanh', 'zoo', 'am z nhu zoo', 'giong s nhung co rung', 'zoo', null, 460),
  ('ʒ', 'voiced_consonant', 'Phu am huu thanh', 'vision', 'am zh nhu vision', 'giong sh nhung co rung', 'vision', null, 470),
  ('dʒ', 'voiced_consonant', 'Phu am huu thanh', 'jump', 'am j nhu jump', 'ket hop d va zh', 'jump', null, 480),
  ('m', 'voiced_consonant', 'Phu am huu thanh', 'man', 'am m nhu man', 'hoi tho qua mui', 'man', null, 490),
  ('n', 'voiced_consonant', 'Phu am huu thanh', 'no', 'am n nhu no', 'hoi tho qua mui', 'no', null, 500),
  ('ŋ', 'voiced_consonant', 'Phu am huu thanh', 'sing', 'am ng nhu sing', 'cuoi luoi cham vom mem', 'sing', null, 510),
  ('l', 'voiced_consonant', 'Phu am huu thanh', 'leg', 'am l nhu leg', 'dau luoi cham loi rang tren', 'leg', null, 520),
  ('r', 'voiced_consonant', 'Phu am huu thanh', 'red', 'am r nhu red', 'luoi cong nhe', 'red', null, 530),
  ('j', 'voiced_consonant', 'Phu am huu thanh', 'yes', 'am y nhu yes', 'ban nguyen am', 'yes', null, 540),
  ('w', 'voiced_consonant', 'Phu am huu thanh', 'we', 'am w nhu we', 'moi tron, luoi nang phia sau', 'we', null, 550)
on conflict (symbol, category) do update set
  category_label = excluded.category_label,
  example_word = excluded.example_word,
  meaning_vi = excluded.meaning_vi,
  description = excluded.description,
  audio_text = excluded.audio_text,
  audio_url = excluded.audio_url,
  sort_order = excluded.sort_order;

create or replace function public.seed_demo_vocabulary(target_user_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  travel_id uuid;
  ielts_id uuid;
  daily_id uuid;
  demo_word_id uuid;
begin
  insert into public.topics (user_id, name, slug, color)
  values
    (target_user_id, 'travel', 'travel', 'sky'),
    (target_user_id, 'ielts', 'ielts', 'violet'),
    (target_user_id, 'daily', 'daily', 'teal')
  on conflict (user_id, slug) do update set name = excluded.name;

  select id into travel_id from public.topics where user_id = target_user_id and slug = 'travel';
  select id into ielts_id from public.topics where user_id = target_user_id and slug = 'ielts';
  select id into daily_id from public.topics where user_id = target_user_id and slug = 'daily';

  insert into public.vocabulary_words
    (user_id, word, phonetic, meaning, meaning_vi, example, audio_url)
  values
    (target_user_id, 'itinerary', '/aɪˈtɪnəreri/', 'a planned route or journey', 'lich trinh', 'Our itinerary includes three museums.', null),
    (target_user_id, 'accommodation', '/əˌkɑːməˈdeɪʃn/', 'a place to stay', 'cho o, noi luu tru', 'We booked accommodation near the station.', null),
    (target_user_id, 'coherent', '/koʊˈhɪrənt/', 'logical and easy to understand', 'mach lac', 'The essay needs a coherent argument.', null),
    (target_user_id, 'routine', '/ruːˈtiːn/', 'a regular way of doing things', 'thoi quen hang ngay', 'Reading is part of my morning routine.', null)
  on conflict (user_id, (lower(word))) do nothing;

  select id into demo_word_id from public.vocabulary_words where user_id = target_user_id and word = 'itinerary';
  insert into public.vocabulary_word_topics (user_id, word_id, topic_id)
  values (target_user_id, demo_word_id, travel_id)
  on conflict (word_id, topic_id) do nothing;

  select id into demo_word_id from public.vocabulary_words where user_id = target_user_id and word = 'accommodation';
  insert into public.vocabulary_word_topics (user_id, word_id, topic_id)
  values (target_user_id, demo_word_id, travel_id), (target_user_id, demo_word_id, ielts_id)
  on conflict (word_id, topic_id) do nothing;

  select id into demo_word_id from public.vocabulary_words where user_id = target_user_id and word = 'coherent';
  insert into public.vocabulary_word_topics (user_id, word_id, topic_id)
  values (target_user_id, demo_word_id, ielts_id)
  on conflict (word_id, topic_id) do nothing;

  select id into demo_word_id from public.vocabulary_words where user_id = target_user_id and word = 'routine';
  insert into public.vocabulary_word_topics (user_id, word_id, topic_id)
  values (target_user_id, demo_word_id, daily_id)
  on conflict (word_id, topic_id) do nothing;
end;
$$;

-- To seed demo vocabulary for a user, replace the UUID:
select public.seed_demo_vocabulary('25e5c896-e13f-46b9-9b84-183a523e146e');
