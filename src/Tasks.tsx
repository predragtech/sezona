import { useState } from 'react';
import { formatDuration, formatTime, fromKey, parseQuickAdd, type Block, type State } from './logic';
import { newId } from './store';
import { tone } from './ui';

const dayLabel = (key: string) => fromKey(key).toLocaleDateString('sr-Latn', { weekday: 'short', day: 'numeric', month: 'short' });

type Props = { state: State; today: string; onAdd: (b: Block) => void; onOpen: (b: Block) => void; onToggle: (id: string) => void };

export function Tasks({ state, today, onAdd, onOpen, onToggle }: Props) {
  const [text, setText] = useState('');
  const parsed = parseQuickAdd(text, state.goals, today);
  const goal = state.goals.find((g) => g.id === parsed.goalId);

  const open = state.blocks.filter((b) => !b.done);
  const groups: [string, Block[]][] = [
    ['Bez termina', open.filter((b) => b.date === null)],
    ['Propušteno', open.filter((b) => b.date !== null && b.date < today)],
    ['Danas', open.filter((b) => b.date === today)],
    ['Uskoro', open.filter((b) => b.date !== null && b.date > today)],
    ['Završeno danas', state.blocks.filter((b) => b.done && b.date === today)],
  ];
  const order = (a: Block, b: Block) => (a.date ?? '').localeCompare(b.date ?? '') || (a.start ?? -1) - (b.start ?? -1);

  return (
    <section className="page">
      <h1>Zadaci</h1>
      <form className="quick" onSubmit={(e) => {
        e.preventDefault();
        if (!parsed.title) return;
        onAdd({ ...parsed, id: newId(), subtasks: [], done: false });
        setText('');
      }}>
        <div className="inline">
          <input value={text} onChange={(e) => setText(e.target.value)} aria-label="Brzi unos zadatka" placeholder="Pisanje sutra u 14h 90 min" enterKeyHint="done" />
          <button className="btn primary" disabled={!parsed.title}>Dodaj</button>
        </div>
        <p className="hint" aria-live="polite">
          {parsed.title
            ? [parsed.title, parsed.date ? dayLabel(parsed.date) : 'bez termina', parsed.start !== null && formatTime(parsed.start), formatDuration(parsed.duration), goal?.name].filter(Boolean).join(' · ')
            : `Upiši i dan, sat i trajanje. Cilj dodaješ sa #${state.goals[0] ? state.goals[0].name.split(' ')[0].toLowerCase() : 'nazivom'}.`}
        </p>
      </form>
      {groups.filter(([, list]) => list.length > 0).map(([name, list]) => (
        <div key={name} className="group">
          <h2>{name}</h2>
          <ul className="list">
            {list.toSorted(order).map((b) => (
              <li key={b.id} className={`${tone(state.goals, b.goalId)} ${b.done ? 'done' : ''}`}>
                <input type="checkbox" checked={b.done} aria-label={`Završeno: ${b.title}`} onChange={() => onToggle(b.id)} />
                <button onClick={() => onOpen(b)}>
                  <b>{b.title}</b>
                  <span>{[b.date && b.date !== today && dayLabel(b.date), b.start !== null && formatTime(b.start), formatDuration(b.duration)].filter(Boolean).join(' · ')}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
      {state.blocks.length === 0 && <p className="empty">Nema zadataka. Upiši prvi u polje iznad.</p>}
    </section>
  );
}
