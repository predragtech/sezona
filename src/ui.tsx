import { useEffect, useRef, type ReactNode } from 'react';
import type { Goal } from './logic';

const PATHS = {
  plan: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  tasks: 'M4 6l1.5 1.5L8 5M4 13l1.5 1.5L8 12M4 20l1.5 1.5L8 19M12 6h8M12 13h8M12 20h8',
  goals: 'M5 21V4M5 4h12l-2.5 4L17 12H5',
  review: 'M4 20h16M7 20v-6M12 20V6M17 20v-9',
  plus: 'M12 5v14M5 12h14',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6L6 18',
};
export const Icon = ({ name }: { name: keyof typeof PATHS }) => (
  <svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d={PATHS[name]} /></svg>
);

/** Klasa koja postavlja boju cilja (--g). */
export const tone = (goals: Goal[], goalId: string | null) => `tone-${goals.find((g) => g.id === goalId)?.color ?? 'none'}`;

export function Sheet({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || el.open) return;
    el.showModal();
    // showModal fokusira prvo dugme (Zatvori). Za nov unos kursor treba da bude u polju.
    el.querySelector<HTMLElement>('[data-autofocus]')?.focus();
  }, []);
  return (
    <dialog ref={ref} className="sheet" aria-label={title} onClose={onClose}
      onPointerDown={(e) => e.target === ref.current && onClose()}>
      <div className="sheet-body">
        <header className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" aria-label="Zatvori" onClick={onClose}><Icon name="close" /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

export function GoalPicker({ goals, value, onChange }: { goals: Goal[]; value: string | null; onChange: (id: string | null) => void }) {
  return (
    <fieldset className="field">
      <legend>Cilj</legend>
      <div className="chips">
        {[...goals, null].map((g) => (
          <label key={g?.id ?? 'none'} className={`chip ${tone(goals, g?.id ?? null)}`}>
            <input type="radio" name="goal" checked={value === (g?.id ?? null)} onChange={() => onChange(g?.id ?? null)} />
            <span>{g?.name ?? 'Bez cilja'}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
