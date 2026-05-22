// Tarjiha — prayer-scheduler Edge Function
// Pre-computes the next N days of Adhan + Iqamah for every active mosque and
// upserts them into `prayer_schedule_cache`. Designed to be invoked nightly by
// pg_cron (see 20260530000001_schedule_cron.sql) and on-demand after edits.
//
// Invocation:
//   POST /prayer-scheduler
//   body: { mosqueId?: string, days?: number }  // both optional; defaults all-active, 14 days
//
// Auth: requires the caller to present the service-role key (or be invoked
// inside the Supabase platform with that key in the env). All writes use the
// service role to bypass RLS.

// @ts-ignore -- Deno-resolved imports; the editor's TS server doesn't know about them.
import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';
// @ts-ignore
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.45.4';
// @ts-ignore -- npm: specifier resolved by Deno at runtime.
import adhan from 'npm:adhan@4.4.3';

type Json = Record<string, unknown>;

const PRAYERS = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
type Prayer = typeof PRAYERS[number] | 'jumuah';

const DEFAULT_DAYS = 14;

// Map our DB enum to adhan's CalculationParameters factories.
function paramsFor(method: string, asr: string, fajrAngle?: number | null, ishaAngle?: number | null) {
  const { CalculationMethod, Madhab } = adhan;
  let params: any;
  switch (method) {
    case 'muslim_world_league':    params = CalculationMethod.MuslimWorldLeague(); break;
    case 'egyptian':               params = CalculationMethod.Egyptian(); break;
    case 'karachi':                params = CalculationMethod.Karachi(); break;
    case 'umm_al_qura':            params = CalculationMethod.UmmAlQura(); break;
    case 'dubai':                  params = CalculationMethod.Dubai(); break;
    case 'qatar':                  params = CalculationMethod.Qatar(); break;
    case 'kuwait':                 params = CalculationMethod.Kuwait(); break;
    case 'moonsighting_committee': params = CalculationMethod.MoonsightingCommittee(); break;
    case 'singapore':              params = CalculationMethod.Singapore(); break;
    case 'turkey':                 params = CalculationMethod.Turkey(); break;
    case 'tehran':                 params = CalculationMethod.Tehran(); break;
    case 'north_america':          params = CalculationMethod.NorthAmerica(); break;
    default:                       params = CalculationMethod.Other(); break;
  }
  params.madhab = asr === 'hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  if (fajrAngle != null) params.fajrAngle = fajrAngle;
  if (ishaAngle != null) params.ishaAngle = ishaAngle;
  return params;
}

// Compute mosque-local YYYY-MM-DD for `at` instant.
function isoInTz(at: Date, timezone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: timezone, year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(at);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? '';
  return `${get('year')}-${get('month')}-${get('day')}`;
}

function tzOffsetMs(at: Date, timezone: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, hour12: false,
    year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(at);
  const n = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(
    n('year'), n('month') - 1, n('day'),
    n('hour') === 24 ? 0 : n('hour'), n('minute'), n('second'),
  );
  return asUtc - at.getTime();
}

function wallToUtc(dateIso: string, hhmmss: string, timezone: string): Date {
  const [y, mo, d] = dateIso.split('-').map(Number) as [number, number, number];
  const [h, m, s] = hhmmss.split(':').map((x) => Number(x ?? 0));
  let guess = Date.UTC(y, mo - 1, d, h, m, s);
  for (let i = 0; i < 2; i++) {
    const off = tzOffsetMs(new Date(guess), timezone);
    guess = Date.UTC(y, mo - 1, d, h, m, s) - off;
  }
  return new Date(guess);
}

function weekdayBitForDate(dateIso: string, timezone: string): number {
  // Compute weekday in the mosque's timezone.
  const at = new Date(dateIso + 'T12:00:00Z'); // noon avoids DST edges
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone, weekday: 'short',
  }).formatToParts(at);
  const w = parts.find((p) => p.type === 'weekday')?.value ?? 'Sun';
  const map: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
  return 1 << (map[w] ?? 0);
}

type IqamahRuleRow = {
  prayer: Prayer;
  mode: 'offset' | 'fixed';
  offset_minutes: number | null;
  fixed_time: string | null;
  weekday_mask: number;
  valid_from: string | null;
  valid_to: string | null;
  created_at: string;
};

function pickRule(rules: IqamahRuleRow[], prayer: Prayer, dateIso: string, timezone: string): IqamahRuleRow | null {
  const bit = weekdayBitForDate(dateIso, timezone);
  const matches = rules.filter((r) => {
    if (r.prayer !== prayer) return false;
    if ((r.weekday_mask & bit) === 0) return false;
    if (r.valid_from && dateIso < r.valid_from) return false;
    if (r.valid_to && dateIso > r.valid_to) return false;
    return true;
  });
  if (matches.length === 0) return null;
  matches.sort((a, b) => {
    const spec = (r: IqamahRuleRow) => {
      let s = 0;
      if (!r.valid_from && !r.valid_to) s += 1_000_000;
      else if (!r.valid_from || !r.valid_to) s += 1_000;
      let bits = 0;
      for (let i = 0; i < 7; i++) if (r.weekday_mask & (1 << i)) bits++;
      return s + bits;
    };
    const d = spec(a) - spec(b);
    if (d !== 0) return d;
    return b.created_at.localeCompare(a.created_at);
  });
  return matches[0] ?? null;
}

type OverrideRow = {
  on_date: string;
  prayer: Prayer;
  adhan_time: string | null;
  iqamah_time: string | null;
};

async function scheduleMosque(supabase: any, mosqueId: string, days: number) {
  const { data: mosque, error: mErr } = await supabase
    .rpc('get_mosque_detail', { p_id: mosqueId })
    .maybeSingle();
  if (mErr) throw mErr;
  if (!mosque) return { mosque_id: mosqueId, status: 'not_found' };
  if (mosque.status !== 'active') return { mosque_id: mosqueId, status: 'skipped_inactive' };
  if (mosque.lat == null || mosque.lng == null) return { mosque_id: mosqueId, status: 'skipped_no_location' };

  const [rulesRes, overridesRes] = await Promise.all([
    supabase.from('iqamah_rules')
      .select('prayer, mode, offset_minutes, fixed_time, weekday_mask, valid_from, valid_to, created_at')
      .eq('mosque_id', mosqueId),
    supabase.from('prayer_overrides')
      .select('on_date, prayer, adhan_time, iqamah_time')
      .eq('mosque_id', mosqueId)
      .gte('on_date', isoInTz(new Date(), mosque.timezone)),
  ]);
  if (rulesRes.error) throw rulesRes.error;
  if (overridesRes.error) throw overridesRes.error;
  const rules: IqamahRuleRow[] = rulesRes.data ?? [];
  const overrides: OverrideRow[] = overridesRes.data ?? [];

  const params = paramsFor(
    mosque.calc_method, mosque.asr_school,
    mosque.fajr_angle ? Number(mosque.fajr_angle) : null,
    mosque.isha_angle ? Number(mosque.isha_angle) : null,
  );
  const coords = new adhan.Coordinates(Number(mosque.lat), Number(mosque.lng));

  const rows: Json[] = [];
  const baseToday = new Date();
  for (let offset = 0; offset < days; offset++) {
    const target = new Date(baseToday.getTime() + offset * 86_400_000);
    const dateIso = isoInTz(target, mosque.timezone);
    const [y, mo, d] = dateIso.split('-').map(Number) as [number, number, number];
    const pt = new adhan.PrayerTimes(coords, new Date(Date.UTC(y, mo - 1, d, 12)), params);
    const adhanMap: Record<typeof PRAYERS[number], Date> = {
      fajr: pt.fajr, dhuhr: pt.dhuhr, asr: pt.asr, maghrib: pt.maghrib, isha: pt.isha,
    };
    // Determine if Jumu'ah applies: Friday in mosque TZ → also emit jumuah row
    // mirroring dhuhr (overrides + rules may target it specifically).
    const isFriday = (weekdayBitForDate(dateIso, mosque.timezone) & (1 << 5)) !== 0;

    for (const p of PRAYERS) {
      const ov = overrides.find((o) => o.on_date === dateIso && o.prayer === p);
      let adhanAt = adhanMap[p];
      if (ov?.adhan_time) adhanAt = wallToUtc(dateIso, ov.adhan_time, mosque.timezone);

      let iqamahAt: Date | null = null;
      const rule = pickRule(rules, p, dateIso, mosque.timezone);
      if (rule) {
        if (rule.mode === 'offset' && rule.offset_minutes != null) {
          iqamahAt = new Date(adhanAt.getTime() + rule.offset_minutes * 60_000);
        } else if (rule.mode === 'fixed' && rule.fixed_time) {
          iqamahAt = wallToUtc(dateIso, rule.fixed_time, mosque.timezone);
        }
      }
      if (ov?.iqamah_time) iqamahAt = wallToUtc(dateIso, ov.iqamah_time, mosque.timezone);

      rows.push({
        mosque_id: mosqueId,
        on_date: dateIso,
        prayer: p,
        adhan_at: adhanAt.toISOString(),
        iqamah_at: iqamahAt ? iqamahAt.toISOString() : null,
        is_override: !!ov,
        computed_at: new Date().toISOString(),
      });
    }

    if (isFriday) {
      const ov = overrides.find((o) => o.on_date === dateIso && o.prayer === 'jumuah');
      const rule = pickRule(rules, 'jumuah', dateIso, mosque.timezone);
      let adhanAt = adhanMap.dhuhr;
      if (ov?.adhan_time) adhanAt = wallToUtc(dateIso, ov.adhan_time, mosque.timezone);
      let iqamahAt: Date | null = null;
      if (rule) {
        if (rule.mode === 'offset' && rule.offset_minutes != null) {
          iqamahAt = new Date(adhanAt.getTime() + rule.offset_minutes * 60_000);
        } else if (rule.mode === 'fixed' && rule.fixed_time) {
          iqamahAt = wallToUtc(dateIso, rule.fixed_time, mosque.timezone);
        }
      }
      if (ov?.iqamah_time) iqamahAt = wallToUtc(dateIso, ov.iqamah_time, mosque.timezone);

      // Only emit jumuah row if there's a rule or override for it (otherwise
      // dhuhr already covers it).
      if (rule || ov) {
        rows.push({
          mosque_id: mosqueId,
          on_date: dateIso,
          prayer: 'jumuah',
          adhan_at: adhanAt.toISOString(),
          iqamah_at: iqamahAt ? iqamahAt.toISOString() : null,
          is_override: !!ov,
          computed_at: new Date().toISOString(),
        });
      }
    }
  }

  const { error: upErr } = await supabase
    .from('prayer_schedule_cache')
    .upsert(rows, { onConflict: 'mosque_id,on_date,prayer' });
  if (upErr) throw upErr;
  return { mosque_id: mosqueId, status: 'ok', rows: rows.length };
}

serve(async (req: Request) => {
  try {
    // @ts-ignore Deno global
    const url = Deno.env.get('SUPABASE_URL');
    // @ts-ignore Deno global
    const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !key) {
      return new Response(JSON.stringify({ error: 'missing env' }), { status: 500 });
    }
    const supabase = createClient(url, key, { auth: { persistSession: false } });

    let body: { mosqueId?: string; days?: number } = {};
    if (req.method === 'POST') {
      try { body = await req.json(); } catch { /* empty */ }
    }
    const days = Math.max(1, Math.min(60, body.days ?? DEFAULT_DAYS));

    let targets: string[];
    if (body.mosqueId) {
      targets = [body.mosqueId];
    } else {
      const { data, error } = await supabase
        .from('mosques')
        .select('id')
        .eq('status', 'active');
      if (error) throw error;
      targets = (data ?? []).map((r: { id: string }) => r.id);
    }

    const results = [];
    for (const m of targets) {
      try {
        results.push(await scheduleMosque(supabase, m, days));
      } catch (e) {
        results.push({ mosque_id: m, status: 'error', error: String((e as Error).message ?? e) });
      }
    }
    return new Response(JSON.stringify({ ok: true, days, count: targets.length, results }), {
      headers: { 'content-type': 'application/json' },
    });
  } catch (e) {
    return new Response(JSON.stringify({ ok: false, error: String((e as Error).message ?? e) }), {
      status: 500, headers: { 'content-type': 'application/json' },
    });
  }
});
