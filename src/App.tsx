import { useEffect, useState } from 'react';
import { Editor } from './Editor';
import { Focus, FocusBar } from './Focus';
import { Goals } from './Goals';
import { elapsedMs, toKey, type Block } from './logic';
import { Plan } from './Plan';
import { Review } from './Review';
import { newId, playChime, unlockSound, useNow, useStore } from './store';
import { Tasks } from './Tasks';
import { Icon } from './ui';

const TABS = [['plan', 'Plan'], ['tasks', 'Zadaci'], ['goals', 'Ciljevi'], ['review', 'Pregled']] as const;
type Tab = (typeof TABS)[number][0];

export function App() {
  const { state, update, saveFailed } = useStore();
  const today = toKey(new Date(useNow(30_000)));
  const [tab, setTab] = useState<Tab>(state.goals.length === 0 ? 'goals' : 'plan');
  const [day, setDay] = useState(today);
  const [editing, setEditing] = useState<Block | null>(null);
  const [focusOpen, setFocusOpen] = useState(state.timer !== null);

  const { timer } = state;
  const active = timer && state.blocks.find((b) => b.id === timer.blockId);

  const patchBlock = (id: string, patch: Partial<Block>) =>
    update((s) => ({ ...s, blocks: s.blocks.map((b) => (b.id === id ? { ...b, ...patch } : b)) }));
  const upsert = (block: Block) =>
    update((s) => ({ ...s, blocks: s.blocks.some((b) => b.id === block.id) ? s.blocks.map((b) => (b.id === block.id ? block : b)) : [...s.blocks, block] }));

  const startFocus = (block: Block) => {
    unlockSound();
    upsert(block);
    if (!active) update((s) => ({ ...s, timer: { blockId: block.id, startedAt: Date.now(), banked: 0 } }));
    setEditing(null);
    setFocusOpen(true);
  };
  const pause = () => update((s) => (s.timer ? { ...s, timer: { ...s.timer, banked: elapsedMs(s.timer, Date.now()), startedAt: null } } : s));
  const resume = () => {
    unlockSound();
    update((s) => (s.timer ? { ...s, timer: { ...s.timer, startedAt: Date.now() } } : s));
  };
  const finish = (r: { minutes: number; quality: number | null; done: boolean } | null) => {
    if (active && r) {
      const session = { id: newId(), title: active.title, goalId: active.goalId, date: today, minutes: r.minutes, quality: r.quality };
      update((s) => ({ ...s, sessions: [...s.sessions, session], blocks: s.blocks.map((b) => (b.id === active.id ? { ...b, done: r.done } : b)) }));
    }
    update((s) => ({ ...s, timer: null }));
    setFocusOpen(false);
  };

  // Zvuk kad istekne planirano vreme.
  const duration = active?.duration ?? 0;
  useEffect(() => {
    if (!timer || timer.startedAt === null || duration === 0) return;
    const left = duration * 60_000 - elapsedMs(timer, Date.now());
    if (left <= 0) return;
    const id = setTimeout(playChime, left);
    return () => clearTimeout(id);
  }, [timer, duration]);

  if (timer && active && focusOpen) {
    return (
      <Focus state={state} timer={timer} block={active} onPause={pause} onResume={resume} onFinish={finish}
        onSubtasks={(subtasks) => patchBlock(active.id, { subtasks })} onHide={() => setFocusOpen(false)} />
    );
  }

  return (
    <div className="app">
      <main>
        {saveFailed && <p className="alert" role="alert">Čuvanje nije uspelo: browser nema mesta ili ne dozvoljava čuvanje. Preuzmi podatke na kartici Ciljevi.</p>}
        {tab === 'plan' && (
          <Plan state={state} day={day} setDay={setDay} onOpen={setEditing}
            onMove={(id, date, start) => patchBlock(id, { date, start })}
            onCreate={(date, start) => setEditing({ id: newId(), title: '', goalId: null, date, start, duration: 60, subtasks: [], done: false })} />
        )}
        {tab === 'tasks' && (
          <Tasks state={state} today={today} onAdd={upsert} onOpen={setEditing}
            onToggle={(id) => update((s) => ({ ...s, blocks: s.blocks.map((b) => (b.id === id ? { ...b, done: !b.done } : b)) }))} />
        )}
        {tab === 'goals' && <Goals state={state} today={today} update={update} />}
        {tab === 'review' && <Review state={state} today={today} />}
      </main>
      <footer>
        {timer && active && <FocusBar timer={timer} block={active} onOpen={() => setFocusOpen(true)} />}
        <nav aria-label="Glavni meni">
          {TABS.map(([id, label]) => (
            <button key={id} aria-current={tab === id ? 'page' : undefined} onClick={() => setTab(id)}><Icon name={id} />{label}</button>
          ))}
        </nav>
      </footer>
      {editing && (
        <Editor key={editing.id} initial={editing} isNew={!state.blocks.some((b) => b.id === editing.id)} goals={state.goals}
          focusRunning={Boolean(active)} onClose={() => setEditing(null)} onFocus={startFocus}
          onSave={(b) => { upsert(b); setEditing(null); }}
          onDelete={(id) => {
            update((s) => ({ ...s, blocks: s.blocks.filter((b) => b.id !== id), timer: s.timer?.blockId === id ? null : s.timer }));
            setEditing(null);
          }} />
      )}
    </div>
  );
}
