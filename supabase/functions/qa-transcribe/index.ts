// Tarjiha — qa-transcribe Edge Function
//
// Transcribes a single voice (audio) message into text so it can be read,
// searched, and published as Sheikh-reviewed text. Invoked fire-and-forget by
// the AFTER INSERT trigger on qa_messages (see 20260617000001_qa_voice_transcription.sql)
// with { message_id }. Runs as service role: reads the audio from storage,
// sends it to Groq's Whisper-large-v3 transcription API, and writes transcript
// + status back.
//
// Why Groq Whisper-large-v3: stronger on dialectal Arabic than gpt-4o-transcribe,
// ~9x cheaper, a real free tier, and zero-data-retention available — a good fit
// for sensitive religious Q&A. A language-aware vocabulary prompt biases the
// model toward common Islamic terms (salah, wudu, zakat, mahram, …).
//
// Raw audio is never published; only the text written here can flow into
// qa_knowledge (via qa_publish, after the Sheikh reviews it).

import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const GROQ_API_KEY = Deno.env.get('GROQ_API_KEY')!;

const QA_BUCKET = 'qa-attachments';
// Groq exposes an OpenAI-compatible transcription endpoint.
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/audio/transcriptions';
const MODEL = 'whisper-large-v3';

type Attachment = { type?: string; path?: string; mime?: string };

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function pickAudio(attachments: unknown): Attachment | null {
  if (!Array.isArray(attachments)) return null;
  return (attachments as Attachment[]).find((a) => a?.type === 'audio' && a?.path) ?? null;
}

// app_locale -> ISO-639-1 hint for the transcription model (improves accuracy).
function isoLang(l: string | null | undefined): 'ar' | 'ur' | 'en' | undefined {
  const s = (l ?? '').slice(0, 2).toLowerCase();
  return s === 'ar' || s === 'ur' || s === 'en' ? s : undefined;
}

// A short, language-matched vocabulary prompt nudges Whisper toward the Islamic
// terms that matter most (and that generic ASR most often garbles). Whisper uses
// the prompt as a soft bias, so it must be in the same script/language as the audio.
function promptFor(lang: 'ar' | 'ur' | 'en' | undefined): string {
  switch (lang) {
    case 'ar':
      return 'سؤال وجواب شرعي. مصطلحات شائعة: الصلاة، الوضوء، الزكاة، الصيام، الحج، المحرم، الحلال، الحرام، السنة، الفرض، الطهارة، النية، الجنابة، العدة، النكاح، الطلاق، الفقه، الحديث، القرآن، الفتوى، المذهب، الإمام، الشيخ.';
    case 'ur':
      return 'دینی سوال و جواب۔ عام اصطلاحات: نماز، وضو، زکوٰۃ، روزہ، حج، محرم، حلال، حرام، سنت، فرض، طہارت، نیت، نکاح، طلاق، فقہ، حدیث، قرآن، فتویٰ، مذہب، امام، شیخ۔';
    default:
      return "Islamic Q&A. Common terms: salah, wudu, zakat, sawm, hajj, mahram, halal, haram, sunnah, fard, taharah, niyyah, janabah, iddah, nikah, talaq, fiqh, hadith, Qur'an, fatwa, madhhab, imam, sheikh.";
  }
}

Deno.serve(async (req) => {
  const supabase = createClient(SUPABASE_URL, SERVICE_ROLE, {
    auth: { persistSession: false },
  });

  let messageId: string | undefined;
  try {
    const payload = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    messageId = payload?.message_id;
    if (!messageId) return json({ error: 'message_id required' }, 400);

    // Load the message (service role bypasses RLS).
    const { data: msg, error: mErr } = await supabase
      .from('qa_messages')
      .select('id, thread_id, attachments, transcript')
      .eq('id', messageId)
      .maybeSingle();
    if (mErr) throw mErr;
    if (!msg) return json({ error: 'message not found' }, 404);
    if (msg.transcript) return json({ skipped: 'already transcribed' });

    const audio = pickAudio(msg.attachments);
    if (!audio?.path) {
      await supabase
        .from('qa_messages')
        .update({ transcript_status: 'failed' })
        .eq('id', messageId);
      return json({ skipped: 'no audio attachment' });
    }

    // Thread language drives both the language hint and the vocabulary prompt.
    const { data: thread } = await supabase
      .from('qa_threads')
      .select('language')
      .eq('id', msg.thread_id)
      .maybeSingle();
    const lang = isoLang(thread?.language as string | undefined);

    // Download the audio from storage.
    const { data: blob, error: dErr } = await supabase.storage.from(QA_BUCKET).download(audio.path);
    if (dErr) throw dErr;

    // Call Groq transcription (multipart; fetch sets the boundary for FormData).
    const form = new FormData();
    form.append('file', blob, audio.path.split('/').pop() ?? 'audio.m4a');
    form.append('model', MODEL);
    form.append('response_format', 'json');
    form.append('prompt', promptFor(lang));
    if (lang) form.append('language', lang);

    const resp = await fetch(GROQ_ENDPOINT, {
      method: 'POST',
      headers: { Authorization: `Bearer ${GROQ_API_KEY}` },
      body: form,
    });

    if (!resp.ok) {
      const detail = await resp.text();
      await supabase
        .from('qa_messages')
        .update({ transcript_status: 'failed' })
        .eq('id', messageId);
      return json({ error: `groq ${resp.status}`, detail }, 502);
    }

    const out = (await resp.json()) as { text?: string };
    const transcript = (out.text ?? '').trim();

    await supabase
      .from('qa_messages')
      .update({
        transcript: transcript || null,
        transcript_status: transcript ? 'done' : 'failed',
      })
      .eq('id', messageId);

    return json({ ok: true, length: transcript.length });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    // Best-effort: mark failed so the UI stops showing "Transcribing…".
    if (messageId) {
      await supabase
        .from('qa_messages')
        .update({ transcript_status: 'failed' })
        .eq('id', messageId)
        .then(() => {})
        .catch(() => {});
    }
    return json({ error: message }, 500);
  }
});
