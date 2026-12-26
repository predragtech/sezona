import { useState } from 'react';
import { DAY_MINUTES, formatDuration, formatTime, type Block, type Goal } from './logic';
import { newId } from './store';
import { GoalPicker, Icon, Sheet } from './ui';

type Props = {
  initial: Block;
  isNew: boolean;
  goals: Goal[];
  focusRunning: boolean;
  onSave: (b: Block) => void;
  onDelete: (id: string) => void;
  onFocus: (b: Block) => void;
  onClose: () => void;
};

const DURATIONS = [15, 30, 45, 60, 90, 120, 180];

export function Editor({ initial, isNew, goals, focusRunning, onSave, onDelete, onFocus, onClose }: Props) {
  const [b, setB] = useState(initial);
  const [subtask, setSubtask] = useState('');
  const set = (patch: Partial<Block>) => setB((prev) => ({ ...prev, ...patch }));

  const addSubtask = () => {
    if (!subtask.trim()) return;
    set({ subtasks: [...b.subtasks, { id: newId(), title: subtask.trim(), done: false }] });
    setSubtask('');
  };
  // Upisan, a nedodat podzadatak ne sme da se izgubi pri čuvanju.
  const result = (): Block => ({
    ...b,
    title: b.title.trim(),
    duration: b.start === null ? b.duration : Math.min(b.duration, DAY_MINUTES - b.start),
    subtasks: subtask.trim() ? [...b.subtasks, { id: newId(), title: subtask.trim(), done: false }] : b.subtasks,
  });
  const valid = b.title.trim() !== '';
  const durations = [...new Set([...DURATIONS, b.duration])].sort((x, y) => x - y);

  return (
    <Sheet title={isNew ? 'Novi blok' : 'Izmena bloka'} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (valid) onSave(result()); }}>
        <label className="field">
          <span>Šta radiš</span>
          <input value={b.title} data-autofocus={isNew || undefined} onChange={(e) => set({ title: e.target.value })} placeholder="Npr. Prvo poglavlje" />
        </label>
        <GoalPicker goals={goals} value={b.goalId} onChange={(goalId) => set({ goalId })} />
        <div className="row">
          <label className="field">
            <span>Dan</span>
            <input type="date" value={b.date ?? ''}
              onChange={(e) => set(e.target.value ? { date: e.target.value } : { date: null, start: null })} />
          </label>
          <label className="field">
            <span>Početak</span>
            <input type="time" step={300} disabled={!b.date} value={b.start === null ? '' : formatTime(b.start)}
              onChange={(e) => {
                const [h, m] = e.target.value.split(':').map(Number);
                set({ start: e.target.value ? h * 60 + m : null });
              }} />
          </label>
          <label className="field">
            <span>Trajanje</span>
            <select value={b.duration} onChange={(e) => set({ duration: Number(e.target.value) })}>
              {durations.map((d) => <option key={d} value={d}>{formatDuration(d)}</option>)}
            </select>
          </label>
        </div>
        <fieldset className="field">
          <legend>Podzadaci</legend>
          <ul className="subtasks">
            {b.subtasks.map((s) => (
              <li key={s.id}>
                <label className="check">
                  <input type="checkbox" checked={s.done}
                    onChange={() => set({ subtasks: b.subtasks.map((x) => (x.id === s.id ? { ...x, done: !x.done } : x)) })} />
                  <span>{s.title}</span>
                </label>
                <button type="button" className="icon-btn" aria-label={`Ukloni: ${s.title}`}
                  onClick={() => set({ subtasks: b.subtasks.filter((x) => x.id !== s.id) })}><Icon name="close" /></button>
              </li>
            ))}
          </ul>
          <div className="inline">
            <input value={subtask} aria-label="Novi podzadatak" placeholder="Dodaj podzadatak" onChange={(e) => setSubtask(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addSubtask(); } }} />
            <button type="button" className="btn" disabled={!subtask.trim()} onClick={addSubtask}>Dodaj</button>
          </div>
        </fieldset>
        {!isNew && (
          <label className="check">
            <input type="checkbox" checked={b.done} onChange={(e) => set({ done: e.target.checked })} />
            <span>Završeno</span>
          </label>
        )}
        <div className="actions">
          <button type="submit" className="btn primary" disabled={!valid}>Sačuvaj</button>
          <button type="button" className="btn" disabled={!valid} onClick={() => onFocus(result())}>
            {focusRunning ? 'Otvori fokus u toku' : 'Počni fokus'}
          </button>
          {!isNew && (
            <button type="button" className="btn danger"
              onClick={() => { if (confirm(`Obrisati „${initial.title}“?`)) onDelete(b.id); }}>Obriši</button>
          )}
        </div>
      </form>
    </Sheet>
  );
}
