import { useEffect, useState } from 'react';
import { mondayOf, toKey, type State } from './logic';

const KEY = 'sezona';

export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

const empty = (): State => ({
  version: 1, seasonStart: mondayOf(toKey(new Date())), goals: [], blocks: [], sessions: [], timer: null,
});

/** Vraća stanje samo ako tekst zaista liči na naše podatke. */
export function parseState(text: string): State | null {
  try {
    const s = JSON.parse(text) as Partial<State> | null;
    const ok =
      s?.version === 1 && /^\d{4}-\d{2}-\d{2}$/.test(s.seasonStart ?? '') &&
      Array.isArray(s.goals) && s.goals.every((g) => typeof g.id === 'string' && typeof g.name === 'string' && g.weeklyMinutes > 0) &&
      Array.isArray(s.blocks) && s.blocks.every((b) => typeof b.id === 'string' && typeof b.title === 'string' && b.duration > 0 && Array.isArray(b.subtasks)) &&
      Array.isArray(s.sessions) && s.sessions.every((x) => typeof x.date === 'string' && typeof x.minutes === 'number');
    return ok ? ({ ...s, timer: s.timer ?? null } as State) : null;
  } catch {
    return null;
  }
}

function load(): State {
  const raw = localStorage.getItem(KEY);
  if (raw === null) return empty();
  const state = parseState(raw);
  if (state) return state;
  // Nečitljive podatke ne brišemo: ostaju pod drugim ključem.
  localStorage.setItem(`${KEY}-nečitljivo`, raw);
  return empty();
}

export function useStore() {
  const [state, setState] = useState(load);
  const [saveFailed, setSaveFailed] = useState(false);

  useEffect(() => {
    const text = JSON.stringify(state);
    try {
      if (localStorage.getItem(KEY) !== text) localStorage.setItem(KEY, text);
      setSaveFailed(false);
    } catch {
      setSaveFailed(true);
    }
  }, [state]);

  // Aplikacija otvorena u dva taba: preuzmi izmene iz drugog.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      const next = e.key === KEY && e.newValue ? parseState(e.newValue) : null;
      if (next) setState(next);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  return { state, update: setState, saveFailed };
}

export type Update = ReturnType<typeof useStore>['update'];

/** Trenutno vreme koje se osvežava dok je aktivno. */
export function useNow(everyMs: number, active = true): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    setNow(Date.now());
    if (!active) return;
    const tick = () => setNow(Date.now());
    const id = setInterval(tick, everyMs);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [everyMs, active]);
  return now;
}

export function useMedia(query: string): boolean {
  const [matches, setMatches] = useState(() => matchMedia(query).matches);
  useEffect(() => {
    const m = matchMedia(query);
    const onChange = () => setMatches(m.matches);
    onChange();
    m.addEventListener('change', onChange);
    return () => m.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

// Browser dozvoljava zvuk tek posle dodira, pa ga otključavamo pri pokretanju tajmera.
let audio: AudioContext | null = null;
export function unlockSound() {
  audio ??= new AudioContext();
  void audio.resume();
}
export function playChime() {
  if (!audio) return;
  [523, 659, 784].forEach((freq, i) => {
    const t = audio!.currentTime + i * 0.22;
    const osc = audio!.createOscillator();
    const gain = audio!.createGain();
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.7);
    osc.connect(gain).connect(audio!.destination);
    osc.start(t);
    osc.stop(t + 0.7);
  });
}
