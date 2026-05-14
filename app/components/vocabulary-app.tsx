"use client";

import type { Session } from "@supabase/supabase-js";
import {
  BookOpen,
  Brain,
  Check,
  Hash,
  Languages,
  Loader2,
  LogOut,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
  Trash2,
  Trophy,
  Video,
  Volume1,
  Volume2,
  X,
} from "lucide-react";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { IPA_FALLBACK, IpaSymbol, playIpaSound } from "../lib/ipa";
import { isSupabaseConfigured, supabase } from "../lib/supabase";
import {
  answerText,
  fetchDictionary,
  makeOptions,
  makeSmartQuiz,
  NewVocabWord,
  nextReviewDate,
  normalizeTopicName,
  normalizeVocabWord,
  speakWord,
  Topic,
  topicColor,
  topicSlug,
  VocabWord,
  VocabWordRow,
} from "../lib/vocab";

type AppTab = "words" | "ipa" | "quiz" | "shadowing";
type Notice = { type: "success" | "error" | "info"; text: string } | null;

const WORD_SELECT = "*, vocabulary_word_topics(topic:topics(*))";

export function VocabularyApp() {
  const [session, setSession] = useState<Session | null>(null);
  const [bootLoading, setBootLoading] = useState(isSupabaseConfigured);
  const [words, setWords] = useState<VocabWord[]>([]);
  const [activeTab, setActiveTab] = useState<AppTab>("words");
  const [query, setQuery] = useState("");
  const [activeTopic, setActiveTopic] = useState<string | null>(null);
  const [notice, setNotice] = useState<Notice>(null);
  const [loadingWords, setLoadingWords] = useState(false);

  useEffect(() => {
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setBootLoading(false);
    });

    const { data } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) setWords([]);
    });

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const userId = session?.user.id;
    if (!supabase || !userId) return;

    let cancelled = false;
    void Promise.resolve().then(async () => {
      if (cancelled) return;
      await loadWordsForUser(userId);
    });

    return () => {
      cancelled = true;
    };
  }, [session?.user.id]);

  async function loadWordsForUser(userId: string, showLoading = true) {
    if (!supabase) return;
    if (showLoading) setLoadingWords(true);

    const { data, error } = await supabase
      .from("vocabulary_words")
      .select(WORD_SELECT)
      .eq("user_id", userId)
      .order("created_at", { ascending: false });

    if (error) {
      setNotice({ type: "error", text: `Khong tai duoc danh sach tu: ${error.message}` });
    } else {
      setWords(((data || []) as VocabWordRow[]).map(normalizeVocabWord));
    }

    if (showLoading) setLoadingWords(false);
  }

  async function ensureTopics(userId: string, names: string[]) {
    if (!supabase) return [];

    const unique = [...new Set(names.map(normalizeTopicName).filter(Boolean))];
    if (unique.length === 0) return [];

    const rows = unique.map((name) => {
      const slug = topicSlug(name);
      return { user_id: userId, name, slug, color: topicColor(slug) };
    });

    const { data, error } = await supabase
      .from("topics")
      .upsert(rows, { onConflict: "user_id,slug" })
      .select("*");

    if (error) throw new Error(error.message);
    return (data || []) as Topic[];
  }

  async function setWordTopics(wordId: string, userId: string, topicNames: string[]) {
    if (!supabase) return;

    const topics = await ensureTopics(userId, topicNames);
    const { error: deleteError } = await supabase
      .from("vocabulary_word_topics")
      .delete()
      .eq("word_id", wordId);

    if (deleteError) throw new Error(deleteError.message);

    if (topics.length === 0) return;

    const { error } = await supabase.from("vocabulary_word_topics").insert(
      topics.map((topic) => ({
        user_id: userId,
        word_id: wordId,
        topic_id: topic.id,
      })),
    );

    if (error) throw new Error(error.message);
  }

  async function addWord(word: NewVocabWord) {
    if (!supabase || !session?.user.id) return;

    const { topic_names: topicNames = [], ...wordRow } = word;
    const { data, error } = await supabase
      .from("vocabulary_words")
      .insert({ ...wordRow, user_id: session.user.id })
      .select(WORD_SELECT)
      .single();

    if (error) throw new Error(error.message);

    const created = normalizeVocabWord(data as VocabWordRow);
    if (topicNames.length > 0) {
      await setWordTopics(created.id, session.user.id, topicNames);
      await loadWordsForUser(session.user.id, false);
      return;
    }

    setWords((current) => [created, ...current]);
  }

  async function updateWordTopics(word: VocabWord, topicNames: string[]) {
    if (!session?.user.id) return;

    const previous = words;
    const normalized = [...new Set(topicNames.map(normalizeTopicName).filter(Boolean))];
    const optimisticTopics = normalized.map((name) => {
      const slug = topicSlug(name);
      return {
        id: `pending-${slug}`,
        user_id: word.user_id,
        name,
        slug,
        color: topicColor(slug),
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      };
    });

    setWords((current) =>
      current.map((item) => (item.id === word.id ? { ...item, topics: optimisticTopics } : item)),
    );

    try {
      await setWordTopics(word.id, session.user.id, normalized);
      await loadWordsForUser(session.user.id, false);
    } catch (error) {
      setWords(previous);
      setNotice({
        type: "error",
        text: error instanceof Error ? error.message : "Cap nhat topic that bai.",
      });
    }
  }

  async function deleteWord(id: string) {
    if (!supabase) return;
    const previous = words;
    setWords((current) => current.filter((word) => word.id !== id));

    const { error } = await supabase.from("vocabulary_words").delete().eq("id", id);
    if (error) {
      setWords(previous);
      setNotice({ type: "error", text: `Xoa that bai: ${error.message}` });
    }
  }

  async function updateQuizResult(word: VocabWord, isCorrect: boolean, selectedAnswer: string) {
    if (!supabase) return;

    const nextCorrectStreak = isCorrect ? word.correct_streak + 1 : 0;
    const patch = {
      correct_streak: nextCorrectStreak,
      incorrect_streak: isCorrect ? 0 : word.incorrect_streak + 1,
      times_seen: word.times_seen + 1,
      times_correct: word.times_correct + (isCorrect ? 1 : 0),
      last_reviewed_at: new Date().toISOString(),
      next_review_at: nextReviewDate(isCorrect, nextCorrectStreak),
    };

    setWords((current) =>
      current.map((item) => (item.id === word.id ? { ...item, ...patch } : item)),
    );

    const { error } = await supabase
      .from("vocabulary_words")
      .update(patch)
      .eq("id", word.id);

    if (error) {
      setNotice({ type: "error", text: `Khong luu duoc ket qua quiz: ${error.message}` });
      if (session?.user.id) await loadWordsForUser(session.user.id, false);
      return;
    }

    await supabase.from("quiz_attempts").insert({
      user_id: word.user_id,
      word_id: word.id,
      is_correct: isCorrect,
      selected_answer: selectedAnswer,
      correct_answer: answerText(word),
    });
  }

  const allTopics = useMemo(() => {
    const bySlug = new Map<string, Topic>();
    words.forEach((word) => word.topics.forEach((topic) => bySlug.set(topic.slug, topic)));
    return [...bySlug.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [words]);

  const filteredWords = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    let list = words;

    if (activeTopic) {
      list = list.filter((word) => word.topics.some((topic) => topic.slug === activeTopic));
    }

    if (!normalized) return list;

    return list.filter((word) => {
      return [word.word, word.meaning, word.meaning_vi, word.phonetic]
        .filter(Boolean)
        .some((value) => value!.toLowerCase().includes(normalized));
    });
  }, [activeTopic, query, words]);

  if (bootLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-stone-50 text-slate-900">
        <Loader2 className="size-9 animate-spin text-teal-600" />
      </main>
    );
  }

  if (!isSupabaseConfigured || !supabase) {
    return <MissingConfig />;
  }

  if (!session) {
    return <AuthView setNotice={setNotice} notice={notice} />;
  }

  const userName =
    session.user.user_metadata?.display_name ||
    session.user.user_metadata?.name ||
    session.user.email;

  return (
    <main className="min-h-screen bg-stone-50 text-slate-950">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/85 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center gap-3 px-4 py-3">
          <div className="grid size-10 place-items-center rounded-lg bg-teal-600 text-white shadow-sm">
            <Sparkles className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="text-lg font-semibold leading-tight text-slate-950">VocabFlow</h1>
            <p className="truncate text-sm text-slate-500">Xin chao, {userName}</p>
          </div>
          <button
            className="inline-flex size-10 items-center justify-center rounded-lg text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
            onClick={() => supabase?.auth.signOut()}
            title="Dang xuat"
            aria-label="Dang xuat"
          >
            <LogOut className="size-5" />
          </button>
        </div>
      </header>

      <section className="mx-auto max-w-5xl px-4 py-5 pb-28">
        {notice && <NoticeBanner notice={notice} onClose={() => setNotice(null)} />}

        {activeTab === "words" && (
          <section className="space-y-4">
            <AddWordForm
              allTopics={allTopics}
              onAdd={addWord}
              setNotice={setNotice}
            />
            <div className="relative">
              <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
              <input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className="h-11 w-full rounded-lg border border-slate-200 bg-white pl-10 pr-4 text-sm outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
                placeholder="Tim kiem tu, nghia, phien am..."
              />
            </div>
            <TopicFilters
              activeTopic={activeTopic}
              allTopics={allTopics}
              words={words}
              onChange={setActiveTopic}
            />
            <div className="flex items-center justify-between text-sm text-slate-500">
              <span>
                {filteredWords.length} / {words.length} tu
              </span>
              {loadingWords && <Loader2 className="size-4 animate-spin text-teal-600" />}
            </div>
            <WordList
              allTopics={allTopics}
              words={filteredWords}
              onDelete={deleteWord}
              onUpdateTopics={updateWordTopics}
            />
          </section>
        )}

        {activeTab === "ipa" && <IPAView />}

        {activeTab === "quiz" && (
          <QuizView words={words} onAnswer={updateQuizResult} />
        )}

        {activeTab === "shadowing" && <ShadowingView />}
      </section>

      <nav className="fixed bottom-4 left-1/2 z-30 grid h-16 w-[min(calc(100%-2rem),32rem)] -translate-x-1/2 grid-cols-4 rounded-2xl border border-slate-200 bg-white/90 p-1.5 shadow-xl backdrop-blur">
        <BottomTab active={activeTab === "words"} onClick={() => setActiveTab("words")}>
          <BookOpen className="size-5" />
          <span>Tu vung</span>
        </BottomTab>
        <BottomTab active={activeTab === "ipa"} onClick={() => setActiveTab("ipa")}>
          <Languages className="size-5" />
          <span>IPA</span>
        </BottomTab>
        <BottomTab active={activeTab === "quiz"} onClick={() => setActiveTab("quiz")}>
          <Brain className="size-5" />
          <span>Quiz</span>
        </BottomTab>
        <BottomTab active={activeTab === "shadowing"} onClick={() => setActiveTab("shadowing")}>
          <Video className="size-5" />
          <span>Shadow</span>
        </BottomTab>
      </nav>
    </main>
  );
}

function MissingConfig() {
  return (
    <main className="grid min-h-screen place-items-center bg-stone-50 px-4 text-slate-950">
      <section className="w-full max-w-lg rounded-xl border border-amber-200 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-semibold">Thieu cau hinh Supabase</h1>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          Tao file <code className="rounded bg-slate-100 px-1.5 py-0.5">.env.local</code> trong
          thu muc <code className="rounded bg-slate-100 px-1.5 py-0.5">webapp</code> voi
          <code className="ml-1 rounded bg-slate-100 px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_URL</code>
          va
          <code className="ml-1 rounded bg-slate-100 px-1.5 py-0.5">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>.
        </p>
      </section>
    </main>
  );
}

function AuthView({
  notice,
  setNotice,
}: {
  notice: Notice;
  setNotice: (notice: Notice) => void;
}) {
  const [mode, setMode] = useState<"login" | "signup">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    setLoading(true);

    if (mode === "login") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setLoading(false);

      if (error) {
        setNotice({ type: "error", text: `Dang nhap that bai: ${error.message}` });
      }
      return;
    }

    const redirectTo = `${window.location.origin}/auth/callback`;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectTo,
        data: { display_name: displayName || email.split("@")[0] },
      },
    });

    setLoading(false);

    if (error) {
      setNotice({ type: "error", text: `Dang ky that bai: ${error.message}` });
      return;
    }

    if (data.session) {
      setNotice({ type: "success", text: "Tao tai khoan thanh cong." });
    } else {
      setNotice({
        type: "success",
        text: "Da gui email xac thuc. Hay mo email va bam link xac nhan de dang nhap.",
      });
    }
  }

  return (
    <main className="grid min-h-screen place-items-center bg-stone-50 px-4 py-10 text-slate-950">
      <section className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-6 text-center">
          <div className="mx-auto mb-3 grid size-14 place-items-center rounded-xl bg-teal-600 text-white shadow-sm">
            <Sparkles className="size-7" />
          </div>
          <h1 className="text-2xl font-semibold">VocabFlow</h1>
          <p className="mt-1 text-sm text-slate-500">Hoc tu vung tieng Anh thong minh</p>
        </div>

        {notice && <NoticeBanner notice={notice} onClose={() => setNotice(null)} />}

        <div className="mb-5 grid grid-cols-2 rounded-lg bg-slate-100 p-1">
          <SegmentButton active={mode === "login"} onClick={() => setMode("login")}>
            Dang nhap
          </SegmentButton>
          <SegmentButton active={mode === "signup"} onClick={() => setMode("signup")}>
            Dang ky
          </SegmentButton>
        </div>

        <form className="space-y-3" onSubmit={handleSubmit}>
          {mode === "signup" && (
            <label className="block">
              <span className="text-sm font-medium text-slate-700">Ten hien thi</span>
              <input
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
                placeholder="Ten cua ban"
              />
            </label>
          )}
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
              placeholder="you@example.com"
              required
            />
          </label>
          <label className="block">
            <span className="text-sm font-medium text-slate-700">Mat khau</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              className="mt-1 h-11 w-full rounded-lg border border-slate-200 px-3 outline-none transition focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
              placeholder={mode === "signup" ? "It nhat 6 ky tu" : "Mat khau"}
              minLength={6}
              required
            />
          </label>
          <button
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 text-sm font-semibold text-white transition hover:bg-teal-700 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={loading}
          >
            {loading && <Loader2 className="size-4 animate-spin" />}
            {mode === "login" ? "Dang nhap" : "Tao tai khoan"}
          </button>
        </form>
      </section>
    </main>
  );
}

function AddWordForm({
  allTopics,
  onAdd,
  setNotice,
}: {
  allTopics: Topic[];
  onAdd: (word: NewVocabWord) => Promise<void>;
  setNotice: (notice: Notice) => void;
}) {
  const [value, setValue] = useState("");
  const [topicInput, setTopicInput] = useState("");
  const [topicNames, setTopicNames] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);

  function addTopic(value: string) {
    const name = normalizeTopicName(value);
    if (!name || topicNames.some((topic) => topicSlug(topic) === topicSlug(name))) return;
    setTopicNames((current) => [...current, name]);
    setTopicInput("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalized = value.trim().toLowerCase();
    if (!normalized) return;

    setLoading(true);
    try {
      const word = await fetchDictionary(normalized);
      if (!word?.meaning) {
        setNotice({ type: "error", text: `Khong tim thay tu "${normalized}" trong tu dien.` });
        return;
      }

      await onAdd({ ...word, topic_names: topicNames });
      setValue("");
      setTopicNames([]);
      setNotice({ type: "success", text: `Da them "${normalized}".` });
    } catch (error) {
      setNotice({
        type: "error",
        text: error instanceof Error ? error.message : "Khong them duoc tu.",
      });
    } finally {
      setLoading(false);
    }
  }

  const suggestions = allTopics
    .filter((topic) => !topicNames.some((name) => topicSlug(name) === topic.slug))
    .slice(0, 5);

  return (
    <form className="rounded-xl border border-teal-100 bg-teal-600 p-4 text-white shadow-sm" onSubmit={handleSubmit}>
      <div className="mb-3 flex items-center gap-2 text-sm font-medium">
        <Sparkles className="size-5" />
        <span>Them tu, tu lay IPA, nghia, am thanh va group vao topic</span>
      </div>
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="h-11 min-w-0 flex-1 rounded-lg border-0 bg-white px-3 text-slate-950 outline-none placeholder:text-slate-400 focus:ring-4 focus:ring-white/30"
          placeholder="Nhap tu tieng Anh..."
          disabled={loading}
        />
        <button
          className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-70"
          disabled={loading || !value.trim()}
        >
          {loading ? <Loader2 className="size-4 animate-spin" /> : <Plus className="size-4" />}
          <span className="hidden sm:inline">Them</span>
        </button>
      </div>
      <div className="mt-2 flex gap-2">
        <input
          value={topicInput}
          onChange={(event) => setTopicInput(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              addTopic(topicInput);
            }
          }}
          className="h-10 min-w-0 flex-1 rounded-lg border-0 bg-white px-3 text-sm text-slate-950 outline-none placeholder:text-slate-400"
          placeholder="Them topic, vd: ielts, travel..."
          disabled={loading}
        />
        <button
          className="inline-flex h-10 items-center justify-center rounded-lg bg-white/20 px-3 text-sm font-semibold text-white transition hover:bg-white/30 disabled:opacity-50"
          type="button"
          disabled={!topicInput.trim()}
          onClick={() => addTopic(topicInput)}
        >
          + Tag
        </button>
      </div>
      {(topicNames.length > 0 || suggestions.length > 0) && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          {topicNames.map((topic) => (
            <TopicPill key={topicSlug(topic)} label={topic} selected onRemove={() => setTopicNames((current) => current.filter((item) => item !== topic))} />
          ))}
          {suggestions.map((topic) => (
            <button
              key={topic.id}
              type="button"
              className="rounded-full border border-white/60 px-2 py-1 text-xs font-medium text-white transition hover:bg-white/20"
              onClick={() => addTopic(topic.name)}
            >
              + {topic.name}
            </button>
          ))}
        </div>
      )}
    </form>
  );
}

function TopicFilters({
  activeTopic,
  allTopics,
  words,
  onChange,
}: {
  activeTopic: string | null;
  allTopics: Topic[];
  words: VocabWord[];
  onChange: (slug: string | null) => void;
}) {
  if (allTopics.length === 0) return null;

  return (
    <div className="-mx-1 flex items-center gap-2 overflow-x-auto px-1 pb-1">
      <Hash className="size-4 shrink-0 text-slate-400" />
      <button
        className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
          activeTopic === null ? "bg-teal-600 text-white" : "bg-white text-slate-600 ring-1 ring-slate-200"
        }`}
        onClick={() => onChange(null)}
        type="button"
      >
        Tat ca ({words.length})
      </button>
      {allTopics.map((topic) => {
        const count = words.filter((word) => word.topics.some((item) => item.slug === topic.slug)).length;
        const active = activeTopic === topic.slug;
        return (
          <button
            key={topic.id}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition ${
              active ? "bg-amber-500 text-white" : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
            }`}
            onClick={() => onChange(active ? null : topic.slug)}
            type="button"
          >
            #{topic.name} ({count})
          </button>
        );
      })}
    </div>
  );
}

function WordList({
  allTopics,
  words,
  onDelete,
  onUpdateTopics,
}: {
  allTopics: Topic[];
  words: VocabWord[];
  onDelete: (id: string) => void;
  onUpdateTopics: (word: VocabWord, topics: string[]) => void;
}) {
  if (words.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center text-slate-500">
        Chua co tu nao phu hop.
      </div>
    );
  }

  return (
    <div className="grid gap-3">
      {words.map((word) => (
        <article key={word.id} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:border-teal-200 hover:shadow-md">
          <div className="flex items-start gap-3">
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="break-words text-lg font-semibold text-slate-950">{word.word}</h2>
                {word.phonetic && (
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                    {word.phonetic}
                  </span>
                )}
                {word.correct_streak > 0 && (
                  <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                    streak {word.correct_streak}
                  </span>
                )}
              </div>
              {word.meaning_vi && <p className="mt-2 text-slate-900">{word.meaning_vi}</p>}
              <p className="mt-1 text-sm leading-6 text-slate-600">{word.meaning}</p>
              {word.example && (
                <p className="mt-2 text-sm italic leading-6 text-slate-500">&quot;{word.example}&quot;</p>
              )}
              {word.topics.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {word.topics.map((topic) => (
                    <span key={topic.id} className="rounded-full bg-amber-50 px-2 py-1 text-xs font-medium text-amber-800 ring-1 ring-amber-200">
                      #{topic.name}
                    </span>
                  ))}
                </div>
              )}
            </div>
            <div className="flex shrink-0 flex-wrap justify-end gap-1">
              <IconButton label="Phat am" onClick={() => speakWord(word)}>
                <Volume2 className="size-5" />
              </IconButton>
              <IconButton label="Phat am cham" onClick={() => speakWord(word, true)}>
                <Volume1 className="size-5" />
              </IconButton>
              <TopicEditor
                allTopics={allTopics}
                topics={word.topics.map((topic) => topic.name)}
                onChange={(topics) => onUpdateTopics(word, topics)}
              />
              <IconButton label="Xoa" danger onClick={() => onDelete(word.id)}>
                <Trash2 className="size-4" />
              </IconButton>
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

function TopicEditor({
  allTopics,
  topics,
  onChange,
}: {
  allTopics: Topic[];
  topics: string[];
  onChange: (topics: string[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");

  function add(value: string) {
    const name = normalizeTopicName(value);
    if (!name || topics.some((topic) => topicSlug(topic) === topicSlug(name))) return;
    onChange([...topics, name]);
    setInput("");
  }

  function remove(value: string) {
    onChange(topics.filter((topic) => topicSlug(topic) !== topicSlug(value)));
  }

  const suggestions = allTopics.filter(
    (topic) =>
      !topics.some((name) => topicSlug(name) === topic.slug) &&
      topic.name.toLowerCase().includes(input.trim().toLowerCase()),
  );

  return (
    <div className="relative">
      <IconButton label="Quan ly topic" onClick={() => setOpen((value) => !value)}>
        <Tag className="size-4" />
      </IconButton>
      {open && (
        <div className="absolute right-0 top-11 z-20 w-72 rounded-xl border border-slate-200 bg-white p-3 text-left shadow-xl">
          <p className="mb-2 text-sm font-semibold text-slate-800">Topics hien tai</p>
          <div className="mb-3 flex flex-wrap gap-1.5">
            {topics.length === 0 && <span className="text-sm text-slate-400">Chua co topic</span>}
            {topics.map((topic) => (
              <TopicPill key={topicSlug(topic)} label={topic} selected onRemove={() => remove(topic)} />
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  add(input);
                }
              }}
              className="h-10 min-w-0 flex-1 rounded-lg border border-slate-200 px-3 text-sm outline-none focus:border-teal-500 focus:ring-4 focus:ring-teal-100"
              placeholder="vd: travel, ielts"
            />
            <button
              className="inline-flex size-10 items-center justify-center rounded-lg bg-teal-600 text-white disabled:opacity-50"
              type="button"
              disabled={!input.trim()}
              onClick={() => add(input)}
            >
              <Plus className="size-4" />
            </button>
          </div>
          {suggestions.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {suggestions.slice(0, 8).map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  className="rounded-full border border-slate-200 px-2 py-1 text-xs text-slate-600 transition hover:bg-teal-50"
                  onClick={() => add(topic.name)}
                >
                  + {topic.name}
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function TopicPill({
  label,
  onRemove,
}: {
  label: string;
  selected?: boolean;
  onRemove: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-white px-2 py-1 text-xs font-semibold text-teal-700">
      {label}
      <button type="button" onClick={onRemove} className="rounded-full hover:text-rose-600">
        <X className="size-3" />
      </button>
    </span>
  );
}

function IPAView() {
  const [items, setItems] = useState<IpaSymbol[]>(IPA_FALLBACK);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    let cancelled = false;
    void Promise.resolve().then(async () => {
      setLoading(true);
      const { data, error } = await client
        .from("ipa_symbols")
        .select("*")
        .order("sort_order", { ascending: true });

      if (!cancelled && !error && data?.length) setItems(data as IpaSymbol[]);
      if (!cancelled) setLoading(false);
    });

    return () => {
      cancelled = true;
    };
  }, []);

  const groups = useMemo(() => {
    return items.reduce<Record<string, IpaSymbol[]>>((acc, item) => {
      acc[item.category_label] ||= [];
      acc[item.category_label].push(item);
      return acc;
    }, {});
  }, [items]);

  return (
    <section className="space-y-5">
      <div className="rounded-xl bg-teal-600 p-4 text-white shadow-sm">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-semibold">Bang IPA tieng Anh</h2>
            <p className="mt-1 text-sm text-white/80">Cham vao o bat ky de nghe am mau. Du lieu doc tu Supabase seed.</p>
          </div>
          {loading && <Loader2 className="size-5 animate-spin" />}
        </div>
      </div>
      {Object.entries(groups).map(([title, group]) => (
        <section key={title} className="space-y-2">
          <h3 className="font-semibold text-slate-900">{title}</h3>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {group.map((item) => (
              <button
                key={`${item.category}-${item.symbol}`}
                className="rounded-xl border border-slate-200 bg-white p-3 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md"
                type="button"
                onClick={() => playIpaSound(item)}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-lg font-semibold text-slate-950">/{item.symbol}/</p>
                    <p className="truncate text-sm text-teal-700">{item.example_word}</p>
                  </div>
                  <Volume2 className="size-4 shrink-0 text-slate-400" />
                </div>
                <p className="mt-2 text-xs leading-5 text-slate-500">{item.meaning_vi}</p>
              </button>
            ))}
          </div>
        </section>
      ))}
    </section>
  );
}

function QuizView({
  words,
  onAnswer,
}: {
  words: VocabWord[];
  onAnswer: (word: VocabWord, isCorrect: boolean, selectedAnswer: string) => Promise<void>;
}) {
  const [questions, setQuestions] = useState<VocabWord[]>([]);
  const [index, setIndex] = useState(0);
  const [score, setScore] = useState(0);
  const [selected, setSelected] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const current = questions[index];
  const finished = index >= questions.length && questions.length > 0;

  function startQuiz() {
    setQuestions(makeSmartQuiz(words, 10));
    setIndex(0);
    setScore(0);
    setSelected(null);
    setSaving(false);
  }

  if (words.length < 4) {
    return (
      <section className="rounded-xl border border-amber-200 bg-amber-50 p-6 text-center text-amber-900">
        Can it nhat 4 tu de bat dau quiz. Hay them them tu vung truoc.
      </section>
    );
  }

  if (questions.length === 0) {
    const mastered = words.filter((word) => word.correct_streak >= 3).length;

    return (
      <section className="rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm">
        <Brain className="mx-auto mb-3 size-12 text-teal-600" />
        <h2 className="text-xl font-semibold text-slate-950">Quiz thong minh</h2>
        <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-500">
          He thong uu tien tu den han on, tu hay sai va tu co streak thap. Tu da dung lien tiep nhieu lan se xuat hien it hon.
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-2 text-xs font-medium">
          <span className="rounded-full bg-teal-50 px-3 py-1 text-teal-700">Uu tien tu den han</span>
          <span className="rounded-full bg-emerald-50 px-3 py-1 text-emerald-700">{mastered} tu da vung</span>
          <span className="rounded-full bg-amber-50 px-3 py-1 text-amber-700">{words.length} tu trong kho</span>
        </div>
        <button
          onClick={startQuiz}
          className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 text-sm font-semibold text-white transition hover:bg-teal-700"
        >
          <Brain className="size-4" />
          Bat dau quiz
        </button>
      </section>
    );
  }

  if (finished) {
    const percent = Math.round((score / questions.length) * 100);
    return (
      <section className="rounded-xl bg-slate-950 p-8 text-center text-white shadow-sm">
        <Trophy className="mx-auto mb-4 size-16 text-amber-300" />
        <h2 className="text-2xl font-semibold">Hoan thanh</h2>
        <p className="mt-2 text-slate-300">
          Diem: {score} / {questions.length} - {percent}% chinh xac
        </p>
        <button
          onClick={startQuiz}
          className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-amber-300"
        >
          <RotateCcw className="size-4" />
          Lam luot moi
        </button>
      </section>
    );
  }

  if (!current) return null;

  const options = makeOptions(current, words);
  const correctAnswer = answerText(current);

  async function handleSelect(option: string) {
    if (selected || saving) return;
    const isCorrect = option === correctAnswer;
    setSelected(option);
    if (isCorrect) setScore((currentScore) => currentScore + 1);
    setSaving(true);
    await onAnswer(current, isCorrect, option);
    setSaving(false);
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between text-sm text-slate-500">
        <span>
          Cau {index + 1} / {questions.length}
        </span>
        <span>Diem: {score}</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-slate-200">
        <div className="h-full rounded-full bg-teal-600 transition-all" style={{ width: `${(index / questions.length) * 100}%` }} />
      </div>
      <article className="rounded-xl border border-teal-100 bg-white p-6 text-center shadow-sm">
        <div className="flex items-center justify-center gap-2">
          <h2 className="text-3xl font-semibold text-slate-950">{current.word}</h2>
          <IconButton label="Phat am" onClick={() => speakWord(current)}>
            <Volume2 className="size-5" />
          </IconButton>
        </div>
        {current.phonetic && <p className="mt-2 text-slate-500">{current.phonetic}</p>}
        <p className="mt-4 text-sm text-slate-500">Chon nghia dung</p>
      </article>
      <div className="grid gap-2">
        {options.map((option) => {
          const isCorrect = selected && option === correctAnswer;
          const isWrong = selected === option && option !== correctAnswer;
          return (
            <button
              key={option}
              onClick={() => handleSelect(option)}
              className={`flex min-h-12 items-center justify-between gap-3 rounded-lg border px-4 py-3 text-left text-sm transition ${
                isCorrect
                  ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                  : isWrong
                    ? "border-rose-500 bg-rose-50 text-rose-900"
                    : "border-slate-200 bg-white text-slate-800 hover:border-teal-300"
              }`}
            >
              <span>{option}</span>
              {isCorrect && <Check className="size-5 text-emerald-600" />}
              {isWrong && <X className="size-5 text-rose-600" />}
            </button>
          );
        })}
      </div>
      {selected && (
        <button
          onClick={() => {
            setSelected(null);
            setIndex((currentIndex) => currentIndex + 1);
          }}
          disabled={saving}
          className="inline-flex h-11 w-full items-center justify-center rounded-lg bg-slate-950 px-4 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60"
        >
          {saving ? "Dang luu..." : "Cau tiep theo"}
        </button>
      )}
    </section>
  );
}

function ShadowingView() {
  const [videos, setVideos] = useState([
    { id: "1", title: "Easy English Conversation", youtubeId: "juKd26qkNAw" },
    { id: "2", title: "Daily English with Native", youtubeId: "8KYpvhxDvBs" },
  ]);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");

  function addVideo(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const youtubeId = extractYoutubeId(url);
    if (!youtubeId) return;

    setVideos((current) => [
      { id: crypto.randomUUID(), title: title.trim() || "Untitled video", youtubeId },
      ...current,
    ]);
    setTitle("");
    setUrl("");
  }

  return (
    <section className="space-y-4">
      <form onSubmit={addVideo} className="rounded-xl border border-rose-100 bg-rose-600 p-4 text-white shadow-sm">
        <div className="mb-3 flex items-center gap-2 text-sm font-medium">
          <Video className="size-5" />
          <span>Them video YouTube de shadowing</span>
        </div>
        <div className="grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
          <input value={title} onChange={(event) => setTitle(event.target.value)} className="h-11 rounded-lg border-0 bg-white px-3 text-slate-950 outline-none placeholder:text-slate-400" placeholder="Tieu de tuy chon" />
          <input value={url} onChange={(event) => setUrl(event.target.value)} className="h-11 rounded-lg border-0 bg-white px-3 text-slate-950 outline-none placeholder:text-slate-400" placeholder="Dan URL YouTube..." />
          <button className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-white px-4 text-sm font-semibold text-rose-700 transition hover:bg-rose-50">
            <Plus className="size-4" />
            Them
          </button>
        </div>
      </form>
      <div className="grid gap-4 lg:grid-cols-2">
        {videos.map((video) => (
          <article key={video.id} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <div className="aspect-video bg-black">
              <iframe width="100%" height="100%" src={`https://www.youtube.com/embed/${video.youtubeId}`} title={video.title} allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen />
            </div>
            <div className="flex items-center justify-between gap-3 p-3">
              <p className="truncate text-sm font-medium text-slate-800">{video.title}</p>
              <IconButton label="Xoa video" danger onClick={() => setVideos((current) => current.filter((item) => item.id !== video.id))}>
                <Trash2 className="size-4" />
              </IconButton>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}

function extractYoutubeId(url: string) {
  const trimmed = url.trim();
  const patterns = [
    /youtube\.com\/watch\?v=([^&]+)/,
    /youtu\.be\/([^?]+)/,
    /youtube\.com\/embed\/([^?]+)/,
  ];

  for (const pattern of patterns) {
    const match = trimmed.match(pattern);
    if (match?.[1]) return match[1];
  }

  return /^[A-Za-z0-9_-]{11}$/.test(trimmed) ? trimmed : null;
}

function BottomTab({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      className={`inline-flex h-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-1 text-xs font-medium transition ${
        active ? "bg-teal-600 text-white shadow-md" : "text-slate-500 hover:text-slate-950"
      }`}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}

function SegmentButton({
  active,
  children,
  onClick,
}: {
  active: boolean;
  children: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      className={`inline-flex h-10 items-center justify-center gap-2 rounded-md px-3 text-sm font-medium transition ${
        active ? "bg-white text-slate-950 shadow-sm" : "text-slate-500 hover:text-slate-900"
      }`}
      onClick={onClick}
      type="button"
    >
      {children}
    </button>
  );
}

function IconButton({
  children,
  danger,
  label,
  onClick,
}: {
  children: React.ReactNode;
  danger?: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      className={`inline-flex size-9 items-center justify-center rounded-lg transition ${
        danger
          ? "text-rose-500 hover:bg-rose-50 hover:text-rose-600"
          : "text-slate-500 hover:bg-teal-50 hover:text-teal-700"
      }`}
      onClick={onClick}
      title={label}
      aria-label={label}
      type="button"
    >
      {children}
    </button>
  );
}

function NoticeBanner({
  notice,
  onClose,
}: {
  notice: NonNullable<Notice>;
  onClose: () => void;
}) {
  const style =
    notice.type === "success"
      ? "border-emerald-200 bg-emerald-50 text-emerald-900"
      : notice.type === "error"
        ? "border-rose-200 bg-rose-50 text-rose-900"
        : "border-slate-200 bg-white text-slate-700";

  return (
    <div className={`mb-4 flex items-start justify-between gap-3 rounded-lg border px-4 py-3 text-sm ${style}`}>
      <p className="leading-6">{notice.text}</p>
      <button className="rounded p-1 opacity-70 hover:opacity-100" onClick={onClose} type="button">
        <X className="size-4" />
      </button>
    </div>
  );
}
