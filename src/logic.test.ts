import { describe, expect, it } from 'vitest';
import {
  addDays, elapsedMs, formatDuration, goalStatus, layoutDay, mondayOf, parseQuickAdd, plannedAhead, seasonWeek,
  type Block, type Goal, type State,
} from './logic';

const today = '2026-12-23'; // sreda
const goals: Goal[] = [
  { id: 'g1', name: 'Posao', color: 0, weeklyMinutes: 420, created: '2026-12-01' },
  { id: 'g2', name: 'Učenje jezika', color: 1, weeklyMinutes: 60, created: '2026-12-01' },
];
const block = (p: Partial<Block>): Block => ({
  id: 'b', title: 'x', goalId: null, date: today, start: null, duration: 60, subtasks: [], done: false, ...p,
});

describe('datumi', () => {
  it('nedelja počinje ponedeljkom, i kad je dan nedelja', () => {
    expect(mondayOf(today)).toBe('2026-12-21');
    expect(mondayOf('2026-12-27')).toBe('2026-12-21');
  });
  it('prelazi mesec, godinu i promenu računanja vremena', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
  });
  it('broji nedelje sezone od 1', () => {
    expect(seasonWeek('2026-12-21', '2026-12-27')).toBe(1);
    expect(seasonWeek('2026-12-21', '2026-12-28')).toBe(2);
  });
});

describe('brzi unos', () => {
  const parse = (t: string) => parseQuickAdd(t, goals, today);
  it('čita dan, sat, trajanje i cilj', () => {
    expect(parse('Pisanje izveštaja sutra u 14h 90 min #posao')).toEqual({
      title: 'Pisanje izveštaja', goalId: 'g1', date: '2026-12-24', start: 840, duration: 90,
    });
  });
  it('radi sa dijakriticima i bez njih', () => {
    expect(parse('Čas #ucenje u četvrtak')).toMatchObject({ title: 'Čas', goalId: 'g2', date: '2026-12-24' });
  });
  it('razlikuje sat od trajanja', () => {
    expect(parse('Trčanje 2h')).toMatchObject({ start: null, duration: 120, date: null });
    expect(parse('Trčanje 18h')).toMatchObject({ start: 1080, duration: 60, date: today });
    expect(parse('Trčanje u 6h 1,5 sati')).toMatchObject({ start: 360, duration: 90 });
    expect(parse('Trčanje 7:30')).toMatchObject({ start: 450 });
  });
  it('isti dan u nedelji znači sledeću nedelju', () => {
    expect(parse('Sastanak u sredu').date).toBe('2026-12-30');
  });
  it('ne dira obične brojeve, predloge i nepoznate oznake', () => {
    expect(parse('Kupi 5 jabuka u gradu #hrana').title).toBe('Kupi 5 jabuka u gradu #hrana');
  });
  it('ne prelazi ponoć', () => {
    expect(parse('Čitanje 23h 3 sata').duration).toBe(60);
  });
});

describe('raspored', () => {
  it('deli širinu samo blokovima koji se preklapaju', () => {
    const placed = layoutDay([
      block({ id: 'a', start: 540, duration: 60 }),
      block({ id: 'b', start: 570, duration: 60 }),
      block({ id: 'c', start: 630, duration: 60 }),
      block({ id: 'd' }),
    ]);
    expect(placed.map((p) => [p.block.id, p.lane, p.lanes])).toEqual([['a', 0, 2], ['b', 1, 2], ['c', 0, 1]]);
  });
});

describe('fokus i statistika', () => {
  it('pauza ne broji vreme', () => {
    expect(elapsedMs({ blockId: 'b', startedAt: null, banked: 5000 }, 99_999)).toBe(5000);
    expect(elapsedMs({ blockId: 'b', startedAt: 1000, banked: 5000 }, 3000)).toBe(7000);
  });
  it('planirano broji samo neurađeno do kraja ove nedelje', () => {
    const b = [
      block({ goalId: 'g1' }), block({ goalId: 'g1', done: true }), block({ goalId: 'g1', date: '2026-12-22' }),
      block({ goalId: 'g1', date: '2026-12-27', duration: 30 }), block({ goalId: 'g1', date: '2026-12-28' }),
    ];
    expect(plannedAhead(b, 'g1', today)).toBe(90);
  });
  it('status prati ostvareno vreme', () => {
    const at = (minutes: number, created = '2026-12-01'): string => {
      const goal = { ...goals[0], created };
      const state: State = {
        version: 1, seasonStart: '2026-12-16', goals: [goal], blocks: [], timer: null,
        sessions: [{ id: 's', title: '', goalId: 'g1', date: '2026-12-20', minutes, quality: null }],
      };
      return goalStatus(state, goal, today);
    };
    // Za 7 dana očekivano je 420 min.
    expect(at(400)).toBe('on');
    expect(at(300)).toBe('adjust');
    expect(at(100)).toBe('off');
    expect(at(0, '2026-12-22')).toBe('new');
  });
  it('ispisuje trajanje', () => {
    expect([45, 60, 95].map(formatDuration)).toEqual(['45 min', '1 h', '1 h 35 min']);
  });
});
