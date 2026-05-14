export type VocabWord = {
  id: string;
  user_id: string;
  word: string;
  phonetic: string | null;
  meaning: string;
  meaning_vi: string | null;
  example: string | null;
  audio_url: string | null;
  correct_streak: number;
  incorrect_streak: number;
  times_seen: number;
  times_correct: number;
  last_reviewed_at: string | null;
  next_review_at: string | null;
  created_at: string;
  updated_at: string;
  topics: Topic[];
};

export type Topic = {
  id: string;
  user_id: string;
  name: string;
  slug: string;
  color: string | null;
  created_at: string;
  updated_at: string;
};

export type NewVocabWord = {
  word: string;
  phonetic: string | null;
  meaning: string;
  meaning_vi: string | null;
  example: string | null;
  audio_url: string | null;
  topic_names?: string[];
};

export type VocabWordRow = Omit<VocabWord, "topics"> & {
  vocabulary_word_topics?: Array<{
    topic?: Topic | Topic[] | null;
  }>;
};

export async function fetchDictionary(word: string): Promise<NewVocabWord | null> {
  const normalized = word.trim().toLowerCase();
  const res = await fetch(
    `https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(normalized)}`,
  );

  if (!res.ok) return null;

  const data = await res.json();
  const entry = Array.isArray(data) ? data[0] : null;
  if (!entry) return null;

  const firstMeaning = entry.meanings?.[0];
  const firstDefinition = firstMeaning?.definitions?.[0];
  const phonetic =
    entry.phonetic ||
    entry.phonetics?.find((item: { text?: string }) => item.text)?.text ||
    null;
  const audioUrl =
    entry.phonetics?.find((item: { audio?: string }) => item.audio)?.audio ||
    null;

  return {
    word: normalized,
    phonetic,
    meaning: firstDefinition?.definition || "",
    meaning_vi: await translateToVietnamese(normalized),
    example: firstDefinition?.example || null,
    audio_url: audioUrl,
  };
}

export function normalizeVocabWord(row: VocabWordRow): VocabWord {
  const topics =
    row.vocabulary_word_topics
      ?.map((item) => (Array.isArray(item.topic) ? item.topic[0] : item.topic))
      .filter((topic): topic is Topic => Boolean(topic))
      .sort((a, b) => a.name.localeCompare(b.name)) ?? [];

  const { vocabulary_word_topics: _joins, ...word } = row;
  void _joins;
  return { ...word, topics };
}

export function normalizeTopicName(value: string) {
  return value.trim().replace(/\s+/g, " ").slice(0, 40);
}

export function topicSlug(value: string) {
  return normalizeTopicName(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
}

export function topicColor(slug: string) {
  const colors = ["teal", "amber", "rose", "sky", "emerald", "violet", "slate"];
  const score = slug.split("").reduce((total, char) => total + char.charCodeAt(0), 0);
  return colors[score % colors.length];
}

async function translateToVietnamese(text: string): Promise<string | null> {
  try {
    const res = await fetch(
      `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text)}&langpair=en|vi`,
    );
    if (!res.ok) return null;
    const data = await res.json();
    return data?.responseData?.translatedText || null;
  } catch {
    return null;
  }
}

export function speakWord(word: VocabWord, slow = false) {
  if (typeof window === "undefined") return;

  if (word.audio_url && !slow) {
    const audio = new Audio(word.audio_url);
    audio.play().catch(() => speakWithBrowser(word.word, slow));
    return;
  }

  speakWithBrowser(word.word, slow);
}

function speakWithBrowser(text: string, slow: boolean) {
  if (!("speechSynthesis" in window)) return;
  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = slow ? 0.55 : 0.9;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(utterance);
}

export function answerText(word: VocabWord) {
  return word.meaning_vi?.trim() || word.meaning;
}

export function makeSmartQuiz(words: VocabWord[], limit = 10) {
  const now = Date.now();

  return [...words]
    .map((word) => {
      const nextReview = word.next_review_at
        ? new Date(word.next_review_at).getTime()
        : 0;
      const due = nextReview <= now;
      const accuracy = word.times_seen
        ? word.times_correct / Math.max(1, word.times_seen)
        : 0;
      const streakPenalty = Math.min(word.correct_streak, 8) * 0.55;
      const overdueHours = due
        ? Math.min(48, Math.max(0, (now - nextReview) / 36e5))
        : 0;
      const priority =
        (due ? 5 : 0.75) +
        overdueHours * 0.08 +
        (1 - accuracy) * 2.5 +
        2 / (word.correct_streak + 1) -
        streakPenalty +
        Math.random() * 0.5;

      return { word, priority };
    })
    .sort((a, b) => b.priority - a.priority)
    .slice(0, Math.min(limit, words.length))
    .map((item) => item.word);
}

export function makeOptions(current: VocabWord, allWords: VocabWord[]) {
  const wrongAnswers = shuffle(
    allWords
      .filter((word) => word.id !== current.id)
      .map(answerText)
      .filter((value) => value && value !== answerText(current)),
  ).slice(0, 3);

  return shuffle([...new Set([answerText(current), ...wrongAnswers])]);
}

export function nextReviewDate(isCorrect: boolean, nextCorrectStreak: number) {
  const minutes = isCorrect
    ? [60, 720, 2880, 5760, 10080, 20160, 43200][
        Math.min(nextCorrectStreak - 1, 6)
      ]
    : 10;

  return new Date(Date.now() + minutes * 60 * 1000).toISOString();
}

function shuffle<T>(items: T[]) {
  return [...items].sort(() => Math.random() - 0.5);
}
