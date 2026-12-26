import { useEffect, useState } from 'react';
import { elapsedMs, type Block, type State, type Timer } from './logic';
import { newId, useNow } from './store';
import { Icon, tone } from './ui';

export function clock(ms: number): string {
  const s = Math.floor(ms / 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  const h = Math.floor(s / 3600);
  return `${h > 0 ? `${h}:` : ''}${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}`;
}

/** Preostalo vreme, ili "+" i prekoračenje kad planirano istekne. */
export function useCountdown(timer: Timer, block: Block) {
  const now = useNow(250, timer.startedAt !== null);
  const elapsed = elapsedMs(timer, now);
  const total = block.duration * 60_000;
  const over = elapsed >= total;
  return { elapsed, over, progress: Math.min(1, elapsed / total), label: over ? `+${clock(elapsed - total)}` : clock(Math.ceil((total - elapsed) / 1000) * 1000) };
}

const QUALITY = ['Rasuto', 'Slabo', 'Solidno', 'Dobro', 'Potpuno'];
const R = 88;
const LENGTH = 2 * Math.PI * R;

type Props = {
  state: State;
  timer: Timer;
  block: Block;
  onPause: () => void;
  onResume: () => void;
  onSubtasks: (s: Block['subtasks']) => void;
  onFinish: (r: { minutes: number; quality: number | null; done: boolean } | null) => void;
  onHide: () => void;
};

export function Focus({ state, timer, block, onPause, onResume, onSubtasks, onFinish, onHide }: Props) {
  const { elapsed, over, progress, label } = useCountdown(timer, block);
  const running = timer.startedAt !== null;
  const [finishing, setFinishing] = useState(false);
  const [minutes, setMinutes] = useState('');
  const [quality, setQuality] = useState<number | null>(null);
  const [done, setDone] = useState(true);
  const [subtask, setSubtask] = useState('');

  useEffect(() => {
    document.title = `${label} · ${block.title}`;
    return () => { document.title = 'Sezona'; };
  }, [label, block.title]);

  const finish = () => {
    onPause();
    setMinutes(String(Math.max(1, Math.round(elapsed / 60_000))));
    setFinishing(true);
  };
  const amount = Math.round(Number(minutes));
  const valid = amount >= 1 && amount <= 1440;

  return (
    <div className={`focus ${tone(state.goals, block.goalId)}`}>
      <header>
        <button className="icon-btn" aria-label="Nazad na plan" onClick={onHide}><Icon name="left" /></button>
        <p>{state.goals.find((g) => g.id === block.goalId)?.name ?? 'Fokus'}</p>
      </header>

      {finishing ? (
        <form className="finish" onSubmit={(e) => { e.preventDefault(); if (valid) onFinish({ minutes: amount, quality, done }); }}>
          <h1>Kakav je bio fokus?</h1>
          <div className="quality" role="radiogroup" aria-label="Ocena fokusa">
            {QUALITY.map((q, i) => (
              <label key={q}>
                <input type="radio" name="quality" checked={quality === i + 1} onChange={() => setQuality(i + 1)} />
                <b>{i + 1}</b><span>{q}</span>
              </label>
            ))}
          </div>
          <label className="field narrow">
            <span>Minuta fokusa</span>
            <input type="number" inputMode="numeric" min={1} max={1440} value={minutes} onChange={(e) => setMinutes(e.target.value)} />
          </label>
          <label className="check">
            <input type="checkbox" checked={done} onChange={(e) => setDone(e.target.checked)} />
            <span>„{block.title}“ je završeno</span>
          </label>
          <div className="actions">
            <button className="btn primary" disabled={!valid}>Sačuvaj sesiju</button>
            <button type="button" className="btn" onClick={() => setFinishing(false)}>Nazad na tajmer</button>
            <button type="button" className="btn danger" onClick={() => { if (confirm('Odbaciti ovu sesiju? Vreme se neće računati.')) onFinish(null); }}>Odbaci</button>
          </div>
        </form>
      ) : (
        <div className="focus-main">
          <div className="dial">
            <svg viewBox="0 0 200 200" aria-hidden="true">
              <circle cx="100" cy="100" r={R} />
              <circle cx="100" cy="100" r={R} className="fill" strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - progress)} />
            </svg>
            <div>
              <strong role="timer">{label}</strong>
              <span>{over ? 'preko plana' : running ? 'preostalo' : 'pauzirano'}</span>
            </div>
          </div>
          <h1>{block.title}</h1>
          <div className="actions center">
            <button className="btn primary big" onClick={running ? onPause : onResume}>{running ? 'Pauza' : 'Nastavi'}</button>
            <button className="btn big" onClick={finish}>Završi</button>
          </div>
          <ul className="subtasks">
            {block.subtasks.map((s) => (
              <li key={s.id}>
                <label className="check">
                  <input type="checkbox" checked={s.done}
                    onChange={() => onSubtasks(block.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)))} />
                  <span>{s.title}</span>
                </label>
              </li>
            ))}
          </ul>
          <form className="inline" onSubmit={(e) => {
            e.preventDefault();
            if (!subtask.trim()) return;
            onSubtasks([...block.subtasks, { id: newId(), title: subtask.trim(), done: false }]);
            setSubtask('');
          }}>
            <input value={subtask} onChange={(e) => setSubtask(e.target.value)} aria-label="Novi podzadatak" placeholder="Dodaj podzadatak" />
            <button className="btn" disabled={!subtask.trim()}>Dodaj</button>
          </form>
        </div>
      )}
    </div>
  );
}

export function FocusBar({ timer, block, onOpen }: { timer: Timer; block: Block; onOpen: () => void }) {
  const { label } = useCountdown(timer, block);
  return (
    <button className="focus-bar" onClick={onOpen}>
      <span>{timer.startedAt === null ? 'Pauzirano' : 'Fokus'}: {block.title}</span>
      <b>{label}</b>
    </button>
  );
}
