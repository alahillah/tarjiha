// Tarjiha — qa-autopublish Edge Function
//
// Publishes an answered Q&A to the public knowledge base automatically, in every
// app language. Invoked fire-and-forget by the qa_maybe_autopublish trigger (see
// 20260617000003_qa_autopublish_translation.sql) with { thread_id, message_id }
// once an answer is ready (typed immediately, or a voice answer after transcription).
//
// Runs as service role. It:
//   1. loads the thread + the asker's question + the sheikh's answer,
//   2. asks Groq for a canonical, anonymised QUESTION HEADING (in the thread's
//      language) and faithful TRANSLATIONS of the heading + answer into the other
//      app locales,
//   3. calls qa_autopublish_apply(), which writes qa_knowledge +
//      qa_knowledge_translations atomically and flips the thread to 'published'.
//
// The ANSWER text is never rewritten — only the heading is AI-authored, and the
// original-language answer is stored verbatim. AI only adds the heading and the
// translations. qa_autopublish_apply re-checks consent + idempotency, so a
// duplicate dispatch is harmless.

import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const GROQ_API_KEY = Deno.env.get('GROQ_API_KEY')!;
// Groq's OpenAI-compatible chat endpoint. A versatile instruction model handles
// both the heading and the translations in one call.
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/chat/completions';
const MODEL = Deno.env.get('GROQ_TRANSLATE_MODEL') ?? 'llama-3.3-70b-versatile';

const LOCALES = ['en', 'ar', 'ur'] as const;
type Locale = (typeof LOCALES)[number];

const LOCALE_NAME: Record<Locale, string> = {
  en: 'English',
  ar: 'Arabic',
  ur: 'Urdu',
};

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function asLocale(l: string | null | undefined): Locale {
  const s = (l ?? '').slice(0, 2).toLowerCase();
  return s === 'ar' || s === 'ur' ? s : 'en';
}

type LocaleMap = Partial<Record<Locale, string>>;
type GroqResult = { heading?: LocaleMap; answer?: LocaleMap };

// Build the instruction. The model returns strict JSON with the heading and the
// answer in all three locales. We keep transliterated Islamic terms intact and
// never let it add or alter a ruling — only translate.
function buildMessages(originalLocale: Locale, question: string, answer: string) {
  const others = LOCALES.filter((l) => l !== originalLocale);
  const system =
    'You are a translator and editor for an Islamic Q&A service. You never add, ' +
    'remove, or reinterpret any religious ruling — you only summarise the question ' +
    'and translate faithfully. Preserve transliterated Islamic terms (salah, wudu, ' +
    'zakat, nikah, mahram, halal, haram, sunnah, fard, iddah, talaq, fiqh, hadith, ' +
    "Qur'an, fatwa, madhhab, imam, sheikh). Keep the tone neutral and respectful. " +
    'Reply with ONLY a JSON object, no prose.';
  const user = [
    `The question was asked in ${LOCALE_NAME[originalLocale]}.`,
    '',
    'QUESTION (raw, may include personal details):',
    question,
    '',
    'ANSWER (from a verified scholar — translate faithfully, do not change meaning):',
    answer,
    '',
    'Produce a JSON object with this exact shape:',
    '{',
    '  "heading": { "en": "...", "ar": "...", "ur": "..." },',
    '  "answer":  { "en": "...", "ar": "...", "ur": "..." }',
    '}',
    '',
    `"heading" is a SHORT, neutral, ANONYMISED canonical version of the question ` +
      `(no names, places, or personal details; one sentence). Write it in ` +
      `${LOCALE_NAME[originalLocale]} first, then translate it to: ${others
        .map((l) => LOCALE_NAME[l])
        .join(', ')}.`,
    `"answer" is the scholar's answer in each language: keep the ` +
      `${LOCALE_NAME[originalLocale]} text exactly as given, and translate it to: ${others
        .map((l) => LOCALE_NAME[l])
        .join(', ')}.`,
  ].join('\n');
  return [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
}

function pickString(map: LocaleMap | undefined, loc: Locale): string {
  const v = map?.[loc];
  return typeof v === 'string' ? v.trim() : '';
}

Deno.serve(async (req) => {
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false },
  });

  try {
    const payload = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const threadId: string | undefined = payload?.thread_id;
    const messageId: string | undefined = payload?.message_id;
    if (!threadId) return json({ error: 'thread_id required' }, 400);

    // Thread + consent short-circuit (the RPC re-checks, but skip the LLM if moot).
    const { data: thread, error: tErr } = await supabase
      .from('qa_threads')
      .select('id, language, title, visibility')
      .eq('id', threadId)
      .maybeSingle();
    if (tErr) throw tErr;
    if (!thread) return json({ error: 'thread not found' }, 404);
    if (thread.visibility !== 'public_candidate') {
      return json({ skipped: `visibility=${thread.visibility}` });
    }

    const originalLocale = asLocale(thread.language as string);

    // The answer: the dispatched message if given, else the latest answer.
    let answerText = '';
    if (messageId) {
      const { data: msg } = await supabase
        .from('qa_messages')
        .select('body, transcript')
        .eq('id', messageId)
        .maybeSingle();
      answerText = (msg?.body || msg?.transcript || '').trim();
    }
    if (!answerText) {
      const { data: latest } = await supabase
        .from('qa_messages')
        .select('body, transcript')
        .eq('thread_id', threadId)
        .eq('is_answer', true)
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      answerText = (latest?.body || latest?.transcript || '').trim();
    }
    if (!answerText) return json({ skipped: 'no answer text yet' });

    // The asker's original question = the earliest message in the thread.
    const { data: firstMsg } = await supabase
      .from('qa_messages')
      .select('body')
      .eq('thread_id', threadId)
      .order('created_at', { ascending: true })
      .limit(1)
      .maybeSingle();
    const questionText = [thread.title, firstMsg?.body].filter(Boolean).join('\n\n').trim();

    // Ask Groq for the heading + translations.
    const resp = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${GROQ_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: MODEL,
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: buildMessages(originalLocale, questionText || thread.title, answerText),
      }),
    });
    if (!resp.ok) {
      const detail = await resp.text();
      return json({ error: `groq ${resp.status}`, detail }, 502);
    }

    const completion = await resp.json();
    const content: string = completion?.choices?.[0]?.message?.content ?? '{}';
    let parsed: GroqResult;
    try {
      parsed = JSON.parse(content) as GroqResult;
    } catch {
      return json({ error: 'groq returned non-JSON', content }, 502);
    }

    // Canonical heading in the original language (fall back to the asker's title).
    const heading = pickString(parsed.heading, originalLocale) || thread.title;

    // Machine translations into the other locales: heading + answer per locale.
    const translations = LOCALES.filter((l) => l !== originalLocale)
      .map((l) => ({
        locale: l,
        question: pickString(parsed.heading, l),
        answer: pickString(parsed.answer, l),
      }))
      .filter((tr) => tr.question && tr.answer);

    const { data: publishedId, error: pErr } = await supabase.rpc('qa_autopublish_apply', {
      p_thread: threadId,
      p_question: heading,
      p_answer: answerText,
      p_translations: translations,
    });
    if (pErr) throw pErr;

    return json({ ok: true, knowledge_id: publishedId, translations: translations.length });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    return json({ error: message }, 500);
  }
});
