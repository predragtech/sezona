import { useRef, useState } from 'react';
import { addDays, formatDuration, fromKey, MAX_GOALS, mondayOf, SEASON_WEEKS, toKey, type Goal, type State } from './logic';
import { newId, parseState, type Update } from './store';
import { Sheet } from './ui';

export function Goals({ state, today, update }: { state: State; today: string; update: Update }) {
  const [editing, setEditing] = useState<Goal | null>(null);
  const [message, setMessage] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const isNew = editing !== null && !state.goals.some((g) => g.id === editing.id);
  const date = (key: string) => fromKey(key).toLocaleDateString('sr-Latn', { day: 'numeric', month: 'long', year: 'numeric' });

  const create = () => {
    const color = [0, 1, 2].find((c) => !state.goals.some((g) => g.color === c)) ?? 0;
    setEditing({ id: newId(), name: '', color, weeklyMinutes: 300, created: today });
  };
  const save = (goal: Goal) => {
    const clean = { ...goal, name: goal.name.trim() };
    update((s) => ({ ...s, goals: isNew ? [...s.goals, clean] : s.goals.map((g) => (g.id === clean.id ? clean : g)) }));
    setEditing(null);
  };
  const remove = (goal: Goal) => {
    if (!confirm(`Obrisati cilj „${goal.name}“? Blokovi i sesije ostaju, ali bez cilja.`)) return;
    const detach = <T extends { goalId: string | null }>(x: T): T => (x.goalId === goal.id ? { ...x, goalId: null } : x);
    update((s) => ({ ...s, goals: s.goals.filter((g) => g.id !== goal.id), blocks: s.blocks.map(detach), sessions: s.sessions.map(detach) }));
    setEditing(null);
  };

  const exportData = () => {
    const url = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `sezona-${toKey(new Date())}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  const importData = async (f: File) => {
    const next = parseState(await f.text());
    if (!next) return setMessage('Ovaj fajl nije rezervna kopija iz Sezone. Podaci nisu menjani.');
    if (!confirm('Zameniti sve trenutne podatke podacima iz fajla?')) return;
    update({ ...next, timer: null });
    setMessage('Podaci su učitani.');
  };

  return (
    <section className="page">
      <h1>Ciljevi</h1>
      <p className="muted">Najviše tri cilja za {SEASON_WEEKS} nedelja. Manje ciljeva, više pomaka.</p>
      <div className="cards">
        {state.goals.map((g) => (
          <button key={g.id} className={`goal tone-${g.color}`} onClick={() => setEditing(g)}>
            <b>{g.name}</b>
            <span>{formatDuration(g.weeklyMinutes)} nedeljno</span>
          </button>
        ))}
        {state.goals.length < MAX_GOALS && (
          <button className="goal add" onClick={create}>{state.goals.length === 0 ? 'Postavi prvi cilj' : 'Dodaj cilj'}</button>
        )}
      </div>

      <div className="group">
        <h2>Sezona</h2>
        <label className="field narrow">
          <span>Počinje u nedelji od</span>
          <input type="date" value={state.seasonStart}
            onChange={(e) => { const v = e.target.value; if (v) update((s) => ({ ...s, seasonStart: mondayOf(v) })); }} />
        </label>
        <p className="muted">Traje do {date(addDays(state.seasonStart, SEASON_WEEKS * 7 - 1))}</p>
      </div>

      <div className="group">
        <h2>Rezervna kopija</h2>
        <p className="muted">Podaci se čuvaju samo u ovom browseru. Preko fajla ih prenosiš na drugi uređaj.</p>
        <div className="actions">
          <button className="btn" onClick={exportData}>Preuzmi podatke</button>
          <button className="btn" onClick={() => file.current?.click()}>Učitaj podatke</button>
          <input ref={file} type="file" accept="application/json,.json" hidden
            onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void importData(f); }} />
        </div>
        <p role="status">{message}</p>
      </div>

      {editing && (
        <Sheet title={isNew ? 'Novi cilj' : 'Izmena cilja'} onClose={() => setEditing(null)}>
          <form onSubmit={(e) => { e.preventDefault(); if (editing.name.trim()) save(editing); }}>
            <label className="field">
              <span>Šta želiš da postigneš</span>
              <input data-autofocus={isNew || undefined} value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} placeholder="Npr. Polumaraton" />
            </label>
            <label className="field">
              <span>Vreme nedeljno: <b>{formatDuration(editing.weeklyMinutes)}</b></span>
              <input type="range" min={30} max={1800} step={30} value={editing.weeklyMinutes}
                onChange={(e) => setEditing({ ...editing, weeklyMinutes: Number(e.target.value) })} />
            </label>
            <div className="actions">
              <button className="btn primary" disabled={!editing.name.trim()}>Sačuvaj</button>
              {!isNew && <button type="button" className="btn danger" onClick={() => remove(editing)}>Obriši</button>}
            </div>
          </form>
        </Sheet>
      )}
    </section>
  );
}
