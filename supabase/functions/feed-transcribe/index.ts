// Tarjiha — feed-transcribe Edge Function
//
// Transcribes a sheikh's audio answer into text so it can be read, searched,
// and displayed alongside the original audio. Invoked fire-and-forget by the
// AFTER INSERT trigger on feed_answers (see 20260616000006_feed_transcribe_trigger.sql)
// with { answer_id }.
//
// Uses Groq's Whisper-large-v3: strong on dialectal Arabic, cost-effective,
// zero-data-retention available — suitable for religious Q&A content.

import { createClient } from 'jsr:@supabase/supabase-js@2';

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!;
const SERVICE_ROLE = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const GROQ_API_KEY = Deno.env.get('GROQ_API_KEY')!;

const BUCKET = 'feed-audio';
const GROQ_ENDPOINT = 'https://api.groq.com/openai/v1/audio/transcriptions';
const MODEL = 'whisper-large-v3';

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function isoLang(l: string | null | undefined): 'ar' | 'ur' | 'en' | undefined {
  const s = (l ?? '').slice(0, 2).toLowerCase();
  return s === 'ar' || s === 'ur' || s === 'en' ? s : undefined;
}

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

  let answerId: string | undefined;
  try {
    const payload = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    answerId = payload?.answer_id;
    if (!answerId) return json({ error: 'answer_id required' }, 400);

    const { data: answer, error: aErr } = await supabase
      .from('feed_answers')
      .select('id, post_id, audio_path, transcript')
      .eq('id', answerId)
      .maybeSingle();
    if (aErr) throw aErr;
    if (!answer) return json({ error: 'answer not found' }, 404);
    if (answer.transcript) return json({ skipped: 'already transcribed' });
    if (!answer.audio_path) {
      await supabase
        .from('feed_answers')
        .update({ transcript_status: 'failed' })
        .eq('id', answerId);
      return json({ skipped: 'no audio_path' });
    }

    const { data: post } = await supabase
      .from('feed_posts')
      .select('language')
      .eq('id', answer.post_id)
      .maybeSingle();
    const lang = isoLang(post?.language as string | undefined);

    const { data: blob, error: dErr } = await supabase.storage
      .from(BUCKET)
      .download(answer.audio_path);
    if (dErr) throw dErr;

    const form = new FormData();
    form.append('file', blob, answer.audio_path.split('/').pop() ?? 'audio.m4a');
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
        .from('feed_answers')
        .update({ transcript_status: 'failed' })
        .eq('id', answerId);
      return json({ error: `groq ${resp.status}`, detail }, 502);
    }

    const out = (await resp.json()) as { text?: string };
    const transcript = (out.text ?? '').trim();

    await supabase
      .from('feed_answers')
      .update({
        transcript: transcript || null,
        transcript_status: transcript ? 'done' : 'failed',
      })
      .eq('id', answerId);

    return json({ ok: true, length: transcript.length });
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    if (answerId) {
      await supabase
        .from('feed_answers')
        .update({ transcript_status: 'failed' })
        .eq('id', answerId)
        .then(() => {})
        .catch(() => {});
    }
    return json({ error: message }, 500);
  }
});
