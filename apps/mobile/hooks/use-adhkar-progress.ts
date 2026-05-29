import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

type Tally = Record<string, number>;

type StreakRecord = {
  lastCompletedDate: string | null;
  streak: number;
};

type CountableEntry = { id: string; count: number };

export type IncrementResult = {
  next: number;
  reset: boolean;
  justCompletedEntry: boolean;
  justCompletedAll: boolean;
};

const COUNTS_PREFIX = 'adhkar:counts';
const STREAK_PREFIX = 'adhkar:streak';

/** Local (device-timezone) calendar day, so progress resets at local midnight. */
function localDayKey(d = new Date()): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function previousDayKey(dayKey: string): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const date = new Date((y ?? 1970), (m ?? 1) - 1, d ?? 1);
  date.setDate(date.getDate() - 1);
  return localDayKey(date);
}

function countsKey(category: string, day: string): string {
  return `${COUNTS_PREFIX}:${category}:${day}`;
}

function streakKey(category: string): string {
  return `${STREAK_PREFIX}:${category}`;
}

/**
 * Persists per-day adhkar counts (auto-resetting at local midnight) and tracks a
 * per-category daily completion streak. Counts survive navigation, backgrounding
 * and app restarts within the same calendar day.
 */
export function useAdhkarProgress(
  category: string,
  entries: ReadonlyArray<CountableEntry>,
) {
  const day = useMemo(() => localDayKey(), []);
  const [tally, setTally] = useState<Tally>({});
  const [streak, setStreak] = useState(0);
  const [completedToday, setCompletedToday] = useState(false);
  const [loading, setLoading] = useState(true);
  const hydratedRef = useRef(false);

  // Hydrate today's counts + streak.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [rawCounts, rawStreak] = await AsyncStorage.multiGet([
          countsKey(category, day),
          streakKey(category),
        ]);
        if (cancelled) return;
        const counts = rawCounts[1] ? (JSON.parse(rawCounts[1]) as Tally) : {};
        const streakRec = rawStreak[1]
          ? (JSON.parse(rawStreak[1]) as StreakRecord)
          : { lastCompletedDate: null, streak: 0 };
        setTally(counts ?? {});
        // A streak is only "live" if it was completed today or yesterday.
        const live =
          streakRec.lastCompletedDate === day ||
          streakRec.lastCompletedDate === previousDayKey(day);
        setStreak(live ? streakRec.streak : 0);
        setCompletedToday(streakRec.lastCompletedDate === day);
      } catch {
        // Corrupt/missing storage — start fresh.
      } finally {
        if (!cancelled) {
          hydratedRef.current = true;
          setLoading(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [category, day]);

  // Persist counts whenever they change (after hydration).
  useEffect(() => {
    if (!hydratedRef.current) return;
    AsyncStorage.setItem(countsKey(category, day), JSON.stringify(tally)).catch(() => {});
  }, [tally, category, day]);

  const allComplete = useCallback(
    (t: Tally) =>
      entries.length > 0 && entries.every((e) => (t[e.id] ?? 0) >= e.count),
    [entries],
  );

  const recordCompletion = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(streakKey(category));
      const rec = raw
        ? (JSON.parse(raw) as StreakRecord)
        : { lastCompletedDate: null, streak: 0 };
      if (rec.lastCompletedDate === day) return; // already counted today
      const next =
        rec.lastCompletedDate === previousDayKey(day) ? rec.streak + 1 : 1;
      const updated: StreakRecord = { lastCompletedDate: day, streak: next };
      await AsyncStorage.setItem(streakKey(category), JSON.stringify(updated));
      setStreak(next);
      setCompletedToday(true);
    } catch {
      // best-effort; non-fatal
    }
  }, [category, day]);

  const increment = useCallback(
    (id: string, max: number): IncrementResult => {
      let result: IncrementResult = {
        next: 0,
        reset: false,
        justCompletedEntry: false,
        justCompletedAll: false,
      };
      setTally((prev) => {
        const cur = prev[id] ?? 0;
        if (cur >= max) {
          result = { next: 0, reset: true, justCompletedEntry: false, justCompletedAll: false };
          return { ...prev, [id]: 0 };
        }
        const next = cur + 1;
        const justCompletedEntry = next >= max;
        const updated = { ...prev, [id]: next };
        const justCompletedAll = justCompletedEntry && allComplete(updated);
        result = { next, reset: false, justCompletedEntry, justCompletedAll };
        return updated;
      });
      if (result.justCompletedAll) void recordCompletion();
      return result;
    },
    [allComplete, recordCompletion],
  );

  const resetEntry = useCallback((id: string) => {
    setTally((prev) => ({ ...prev, [id]: 0 }));
  }, []);

  const resetAll = useCallback(() => {
    setTally({});
  }, []);

  return {
    tally,
    loading,
    streak,
    completedToday,
    increment,
    resetEntry,
    resetAll,
  };
}
