import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import {
  addDays, DAY_MINUTES, formatDuration, formatTime, fromKey, layoutDay, mondayOf, SEASON_WEEKS, seasonWeek, toKey,
  type Block, type State,
} from './logic';
import { useMedia, useNow } from './store';
import { Icon, tone } from './ui';

const HOUR = 60; // px po satu, pa je 1 px = 1 min
const SNAP = 15;
const LONG_PRESS = 350;
const SHORT_DAYS = ['ned', 'pon', 'uto', 'sre', 'čet', 'pet', 'sub'];

type Drag = { id: string; dx: number; dy: number };
type Props = {
  state: State;
  day: string;
  setDay: (d: string) => void;
  onOpen: (b: Block) => void;
  onCreate: (date: string, start: number | null) => void;
  onMove: (id: string, date: string, start: number) => void;
};

export function SeasonStrip({ week }: { week: number }) {
  return (
    <div className="season" role="img" aria-label={`Nedelja ${week} od ${SEASON_WEEKS}`}>
      {Array.from({ length: SEASON_WEEKS }, (_, i) => (
        <i key={i} className={i + 1 < week ? 'past' : i + 1 === week ? 'now' : ''} />
      ))}
    </div>
  );
}

export function Plan({ state, day, setDay, onOpen, onCreate, onMove }: Props) {
  const wide = useMedia('(min-width: 900px)');
  const now = new Date(useNow(30_000));
  const today = toKey(now);
  const monday = mondayOf(day);
  const week = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const columns = wide ? week : [day];
  const seasonNo = seasonWeek(state.seasonStart, day);
  const untimed = state.blocks.filter((b) => b.date !== null && columns.includes(b.date) && b.start === null);

  const scroller = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (scroller.current) scroller.current.scrollTop = Math.max(0, Math.min(new Date().getHours() - 1, 18)) * HOUR;
  }, []);

  const [drag, setDrag] = useState<Drag | null>(null);
  const press = useRef<{ id: string; x: number; y: number; scroll: number; active: boolean; timer: number } | null>(null);
  const justDragged = useRef(false);

  // Dok se blok prevlači prstom, stranica ne sme da se skroluje. React-ov onTouchMove je pasivan.
  useEffect(() => {
    const el = scroller.current;
    const stop = (e: TouchEvent) => { if (press.current?.active) e.preventDefault(); };
    el?.addEventListener('touchmove', stop, { passive: false });
    return () => el?.removeEventListener('touchmove', stop);
  }, []);

  const begin = (id: string) => {
    if (!press.current) return;
    press.current.active = true;
    setDrag({ id, dx: 0, dy: 0 });
  };
  const onDown = (e: PointerEvent, id: string) => {
    if (e.button !== 0) return;
    justDragged.current = false;
    e.currentTarget.setPointerCapture(e.pointerId);
    press.current = {
      id, x: e.clientX, y: e.clientY, scroll: scroller.current?.scrollTop ?? 0, active: false,
      timer: e.pointerType === 'mouse' ? 0 : window.setTimeout(() => begin(id), LONG_PRESS),
    };
  };
  const onPointerMove = (e: PointerEvent) => {
    const p = press.current;
    if (!p) return;
    const dx = e.clientX - p.x;
    const dy = e.clientY - p.y;
    if (!p.active) {
      if (Math.hypot(dx, dy) < 6) return;
      if (e.pointerType !== 'mouse') return cancel(); // prst je krenuo pre dugog pritiska: to je skrol
      begin(p.id);
    }
    setDrag({ id: p.id, dx, dy: dy + (scroller.current?.scrollTop ?? 0) - p.scroll });
  };
  const cancel = () => {
    if (press.current) clearTimeout(press.current.timer);
    press.current = null;
    setDrag(null);
  };
  const target = (b: Block, date: string, d: Drag, columnWidth: number) => {
    const shift = columns.length > 1 && columnWidth > 0 ? Math.round(d.dx / columnWidth) : 0;
    const column = Math.min(columns.length - 1, Math.max(0, columns.indexOf(date) + shift));
    const start = Math.round(((b.start ?? 0) + d.dy) / SNAP) * SNAP;
    return { date: columns[column], start: Math.min(DAY_MINUTES - Math.max(SNAP, b.duration), Math.max(0, start)) };
  };
  const onUp = (e: PointerEvent, b: Block, date: string) => {
    if (press.current?.active) {
      justDragged.current = true;
      const width = (e.currentTarget as HTMLElement).closest('.column')?.clientWidth ?? 0;
      if (drag) {
        const to = target(b, date, drag, width);
        if (to.date !== b.date || to.start !== b.start) onMove(b.id, to.date, to.start);
      }
    }
    cancel();
  };

  const monthTitle = fromKey(day).toLocaleDateString('sr-Latn', { month: 'long', year: 'numeric' });

  return (
    <section className="plan">
      <header className="plan-head">
        <div>
          <h1>{monthTitle}</h1>
          <p className="muted">
            {seasonNo < 1 ? 'Pre početka sezone' : seasonNo > SEASON_WEEKS ? 'Sezona je završena' : `Nedelja ${seasonNo} od ${SEASON_WEEKS}`}
          </p>
        </div>
        <div className="week-nav">
          <button className="icon-btn" aria-label="Prethodna nedelja" onClick={() => setDay(addDays(day, -7))}><Icon name="left" /></button>
          <button className="btn small" onClick={() => setDay(today)}>Danas</button>
          <button className="icon-btn" aria-label="Sledeća nedelja" onClick={() => setDay(addDays(day, 7))}><Icon name="right" /></button>
        </div>
      </header>
      <SeasonStrip week={seasonNo} />

      <div className="scroller" ref={scroller}>
        <div className="sticky">
          <div className="days">
            {week.map((d) => (
              <button key={d} className={`day ${d === day && !wide ? 'selected' : ''} ${d === today ? 'today' : ''}`}
                aria-pressed={wide ? undefined : d === day}
                aria-label={fromKey(d).toLocaleDateString('sr-Latn', { weekday: 'long', day: 'numeric', month: 'long' })}
                onClick={() => (wide ? onCreate(d, null) : setDay(d))}>
                <span>{SHORT_DAYS[fromKey(d).getDay()]}</span>
                <b>{fromKey(d).getDate()}</b>
              </button>
            ))}
          </div>
          {untimed.length > 0 && (
            <div className="untimed" style={{ '--cols': columns.length } as CSSProperties}>
              {columns.map((d) => (
                <div key={d}>
                  {untimed.filter((b) => b.date === d).map((b) => (
                    <button key={b.id} className={`pill ${tone(state.goals, b.goalId)} ${b.done ? 'done' : ''}`} onClick={() => onOpen(b)}>{b.title}</button>
                  ))}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid" style={{ '--cols': columns.length, height: 24 * HOUR } as CSSProperties}>
          <div className="hours" aria-hidden="true">
            {Array.from({ length: 23 }, (_, i) => <span key={i} style={{ top: (i + 1) * HOUR }}>{formatTime((i + 1) * 60)}</span>)}
          </div>
          {columns.map((d) => (
            <div key={d} className={`column ${d === today ? 'is-today' : ''}`}
              onClick={(e) => {
                if (e.target !== e.currentTarget) return;
                const y = e.clientY - e.currentTarget.getBoundingClientRect().top;
                onCreate(d, Math.min(DAY_MINUTES - 60, Math.floor(y / 30) * 30));
              }}>
              {layoutDay(state.blocks.filter((b) => b.date === d)).map(({ block: b, start, lane, lanes }) => {
                const dragging = drag?.id === b.id ? drag : null;
                const shownStart = dragging ? target(b, d, dragging, 0).start : start;
                return (
                  <button key={b.id}
                    className={`block ${tone(state.goals, b.goalId)} ${b.done ? 'done' : ''} ${dragging ? 'dragging' : ''} ${b.duration < 45 ? 'short' : ''}`}
                    style={{
                      top: shownStart, height: Math.max(22, b.duration - 2),
                      left: `${(lane / lanes) * 100}%`, width: `calc(${100 / lanes}% - 3px)`,
                      transform: dragging && wide ? `translateX(${dragging.dx}px)` : undefined,
                    }}
                    onPointerDown={(e) => onDown(e, b.id)} onPointerMove={onPointerMove}
                    onPointerUp={(e) => onUp(e, b, d)} onPointerCancel={cancel}
                    onContextMenu={(e) => e.preventDefault()}
                    onClick={() => { if (justDragged.current) justDragged.current = false; else onOpen(b); }}>
                    <b>{b.title}</b>
                    <span>{formatTime(shownStart)} · {formatDuration(b.duration)}</span>
                  </button>
                );
              })}
              {d === today && <div className="now-line" style={{ top: now.getHours() * 60 + now.getMinutes() }} />}
            </div>
          ))}
        </div>
      </div>
      <button className="fab" aria-label="Novi blok" onClick={() => onCreate(wide ? (week.includes(today) ? today : monday) : day, null)}><Icon name="plus" /></button>
    </section>
  );
}
