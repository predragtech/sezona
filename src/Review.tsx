import {
  addDays, focusedMinutes, formatDuration, goalStatus, mondayOf, plannedAhead, SEASON_WEEKS, seasonWeek,
  type State, type Status,
} from './logic';

const STATUS: Record<Status, string> = { new: 'Tek počinje', on: 'Na planu', adjust: 'Prilagodi', off: 'Kasni' };

export function Review({ state, today }: { state: State; today: string }) {
  const monday = mondayOf(today);
  const sunday = addDays(monday, 6);
  const current = seasonWeek(state.seasonStart, today);
  const weeks = Array.from({ length: SEASON_WEEKS }, (_, i) => {
    const from = addDays(state.seasonStart, i * 7);
    return focusedMinutes(state.sessions, from, addDays(from, 6));
  });
  const max = Math.max(60, ...weeks);
  const rated = state.sessions.flatMap((s) => (s.date >= monday && s.date <= sunday && s.quality !== null ? [s.quality] : []));
  const quality = rated.length ? (rated.reduce((a, b) => a + b, 0) / rated.length).toFixed(1).replace('.', ',') : null;

  return (
    <section className="page">
      <h1>Pregled</h1>
      <p className="lead">
        Ove nedelje: <b>{formatDuration(focusedMinutes(state.sessions, monday, sunday))}</b> fokusa
        {quality && <>, prosečna ocena <b>{quality}</b> od 5</>}.
      </p>

      <div className="group">
        <h2>Ciljevi ove nedelje</h2>
        {state.goals.length === 0 && <p className="empty">Postavi cilj da bi video napredak.</p>}
        {state.goals.map((g) => {
          const done = focusedMinutes(state.sessions, monday, sunday, g.id);
          const ahead = plannedAhead(state.blocks, g.id, today);
          const missing = g.weeklyMinutes - done - ahead;
          const status = goalStatus(state, g, today);
          return (
            <article key={g.id} className={`progress tone-${g.color}`}>
              <header><b>{g.name}</b><span className={`status ${status}`}>{STATUS[status]}</span></header>
              <div className="bar" role="img" aria-label={`Urađeno ${formatDuration(done)}, planirano još ${formatDuration(ahead)}, od ${formatDuration(g.weeklyMinutes)}`}>
                <i style={{ width: `${Math.min(100, (done / g.weeklyMinutes) * 100)}%` }} />
                <i className="ahead" style={{ width: `${Math.min(100, (ahead / g.weeklyMinutes) * 100)}%` }} />
              </div>
              <p>{formatDuration(done)} od {formatDuration(g.weeklyMinutes)}, u planu još {formatDuration(ahead)}</p>
              <p className="muted">
                {done >= g.weeklyMinutes ? 'Nedeljni cilj je ispunjen.' : missing > 0 ? `Da stigneš do cilja, rasporedi još ${formatDuration(missing)}.` : 'Ako odradiš planirano, stižeš do cilja.'}
              </p>
            </article>
          );
        })}
      </div>

      <div className="group">
        <h2>Fokus po nedeljama sezone</h2>
        <ol className="weeks">
          {weeks.map((m, i) => (
            <li key={i} className={i + 1 === current ? 'now' : ''} aria-label={`Nedelja ${i + 1}: ${formatDuration(m)}`}>
              <em>{m > 0 ? (m / 60).toFixed(1).replace('.', ',') : ''}</em>
              <i style={{ height: `${(m / max) * 100}px` }} />
              <span>{i + 1}</span>
            </li>
          ))}
        </ol>
        <p className="muted">Sati fokusa po nedelji.</p>
      </div>
    </section>
  );
}
