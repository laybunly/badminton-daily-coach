// Puzzles added after the original app: data checks, codes and the second daily plan.
import { describe, expect, it } from 'vitest';
import { PUZ_DE, PUZ_EN_TEXT, PUZ_FR_TEXT, NEW, buildPuzzles } from '../../src/puzzles/catalog';
import { ID2CODE, CODE2IDX } from '../../src/puzzles/codes';
import { buildPlan, buildPlan2, dailyIds, tierOf, PLAN_START, PRACT } from '../../src/daily/plan';
import type { Puzzle, Pt } from '../../src/puzzles/types';

const OLD = 287;
const inCourt = ([x, y]: Pt) => x >= -30 && x <= 640 && y >= 0 && y <= 1340;
const catOf = (p: Puzzle) => p.disc === 't' ? 'c' + p.cat : (p.disc || 'd') + p.theme;
const byId = (id: string) => PUZ_DE.find((p) => p.id === id)!;

describe('new puzzle batches', () => {
  it('are appended after the original puzzles with unique ids', () => {
    expect(PUZ_DE.slice(OLD).every((p) => p.v)).toBe(true);
    expect(PUZ_DE.slice(0, OLD).some((p) => p.v)).toBe(false);
    expect(NEW.length).toBe(PUZ_DE.length - OLD);
    expect(new Set(PUZ_DE.map((p) => p.id)).size).toBe(PUZ_DE.length);
  });

  for (const p of PUZ_DE.slice(OLD)) it(`${p.id} is well-formed`, () => {
    expect(p.title && p.theme && p.lesson && p.rating).toBeTruthy();
    expect(PUZ_EN_TEXT[p.id]?.steps.length).toBe(p.steps.length);
    expect(PUZ_FR_TEXT[p.id]?.steps.length).toBe(p.steps.length);
    p.steps.forEach((s, si) => {
      const at = `${p.id} step ${si}`;
      expect(s.players.Y, at).toBeTruthy();
      Object.values(s.players).forEach((pt) => expect(inCourt(pt!), at).toBe(true));
      if (s.type === 'place') {
        const targets = s.targets ? Object.values(s.targets).map((t) => t!.best) : [s.best!];
        targets.forEach((b) => expect(b[1] > 670 && inCourt(b), at).toBe(true));
        return;
      }
      expect(s.options.length, at).toBeGreaterThanOrEqual(3);
      expect(s.options.length, at).toBeLessThanOrEqual(4);
      expect(s.options.filter((o) => o.g === 'best').length, at).toBe(1);
      if (s.type === 'shot') s.options.forEach((o) => expect(inCourt(o.d), at).toBe(true));
      else s.options.forEach((o) => {
        if (o.who) expect(s.players[o.who], at).toBeTruthy();
        if (o.fix) expect(o.who && inCourt(o.fix), at).toBeTruthy();
      });
    });
  });

  it('get their own codes and do not move the old ones', () => {
    const codes = NEW.map((p) => ID2CODE[p.id]);
    codes.forEach((c) => expect(c).toMatch(/^[A-Z2-9]{5}$/));
    expect(new Set(Object.values(ID2CODE)).size).toBe(PUZ_DE.length);
    NEW.forEach((p) => expect(PUZ_DE[CODE2IDX[ID2CODE[p.id]]].id).toBe(p.id));
  });

  it('stay out of the 55-day plan and the practice list', () => {
    const ids = new Set(NEW.map((p) => p.id));
    expect(buildPlan().flat().some((id) => ids.has(id))).toBe(false);
    expect(PRACT.some((i) => PUZ_DE[i].v)).toBe(false);
  });

  it('build in every language, level and hand', () => {
    for (const lang of ['de', 'en', 'fr'] as const) for (const lvl of ['beg', 'int', 'adv'] as const) for (const hand of ['R', 'L'] as const) {
      const b = buildPuzzles(lang, lvl, hand);
      expect(b.length).toBe(PUZ_DE.length);
      b.slice(OLD).forEach((p) => p.steps.forEach((s) => { if (s.type !== 'place') expect(s.options.filter((o) => o.g === 'best').length).toBe(1); }));
    }
  });
});

describe('second daily plan', () => {
  const first = PLAN_START + buildPlan().length;
  const days = Array.from({ length: 120 }, (_, k) => dailyIds(first + k));

  it('starts the day after the 55-day plan and is stable', () => {
    expect(first).toBe(59);
    expect(buildPlan2(120)).toEqual(days);
  });

  it('has 5 different puzzles a day: 2 easy, 2 medium, 1 hard, no category twice', () => {
    days.forEach((ids, k) => {
      expect(new Set(ids).size, `day ${k}`).toBe(5);
      const ps = ids.map(byId);
      expect(ps.map(tierOf).sort(), `day ${k}`).toEqual([0, 0, 1, 1, 2]);
      expect(new Set(ps.map(catOf)).size, `day ${k}`).toBe(5);
    });
  });

  it('shows every new puzzle in the first weeks, at most 2 a day', () => {
    const shown = days.slice(0, 21).flat();
    NEW.forEach((p) => expect(shown, p.id).toContain(p.id));
    days.forEach((ids) => expect(ids.filter((id) => byId(id).v).length).toBeLessThanOrEqual(2));
  });

  it('does not repeat a puzzle within 30 days', () => {
    for (let k = 0; k + 30 <= days.length; k++) {
      const win = days.slice(k, k + 30).flat();
      expect(new Set(win).size, `days ${k}–${k + 29}`).toBe(win.length);
    }
  });
});
