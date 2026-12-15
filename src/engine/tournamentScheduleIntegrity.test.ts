import { describe, expect, it } from 'vitest';
import publishedJson from '../../public/data/tournament.json';
import { createDefaultTournament } from '../data/defaultTournament';
import { normalizeMatchRef, normalizeTournamentData, resolveTournament } from './bracketResolver';
import { makeTieKey } from './tiebreaker';
import { MatchDefinition, TournamentData } from '../types/tournament';

describe('v2 Schedule Integrity, Excel Alignment & Migration (14 tests)', () => {
  it('37. default tournament matches v2 counts: 17 slots, 27 matches, 19 blocks, zero third_place', () => {
    const data = createDefaultTournament();
    expect(data.version).toBe(2);
    expect(data.slots.length).toBe(17);
    expect(data.slots.filter((s) => s.division === 'O').length).toBe(9);
    expect(data.slots.filter((s) => s.division === 'S').length).toBe(8);
    expect(data.matches.length).toBe(27);
    expect(data.matches.filter((m) => m.stage === 'group').length).toBe(21);
    expect(data.matches.filter((m) => m.stage === 'semifinal').length).toBe(4);
    expect(data.matches.filter((m) => m.stage === 'final').length).toBe(2);
    expect(data.matches.some((m) => m.stage === 'third_place')).toBe(false);
    expect(data.timetableBlocks.length).toBe(19);
  });

  it('38. all 21 group matches are single-game 15-point (10 min each)', () => {
    const data = createDefaultTournament();
    const groupMatches = data.matches.filter((m) => m.stage === 'group');
    expect(groupMatches.length).toBe(21);
    for (const m of groupMatches) {
      expect(m.bestOf).toBe(1);
      expect(m.targetPoints).toBe(15);
      expect(m.durationMin).toBe(10);
      expect(m.scores.length).toBe(1);
    }
  });

  it('39. all 6 knockout matches (4 semifinals + 2 finals) are BO3 15-point with 3 set slots', () => {
    const data = createDefaultTournament();
    const koMatches = data.matches.filter((m) => m.stage !== 'group');
    expect(koMatches.length).toBe(6);
    for (const m of koMatches) {
      expect(m.bestOf).toBe(3);
      expect(m.targetPoints).toBe(15);
      expect(m.scores.length).toBe(3);
    }
  });

  it('40. every group forms a complete, duplicate-free within-group round-robin', () => {
    const data = createDefaultTournament();
    const expectedSizes: Record<string, { teams: number; matches: number }> = {
      O1: { teams: 3, matches: 3 },
      O2: { teams: 3, matches: 3 },
      O3: { teams: 3, matches: 3 },
      S1: { teams: 4, matches: 6 },
      S2: { teams: 4, matches: 6 },
    };

    for (const [grp, exp] of Object.entries(expectedSizes)) {
      const grpSlots = new Set(data.slots.filter((s) => s.blockLabel === grp).map((s) => s.id));
      expect(grpSlots.size).toBe(exp.teams);

      const grpMatches = data.matches.filter((m) => m.stage === 'group' && m.groupLabel === grp);
      expect(grpMatches.length).toBe(exp.matches);

      const pairs = new Set<string>();
      for (const m of grpMatches) {
        const a = m.sideA.slotId!;
        const b = m.sideB.slotId!;
        expect(grpSlots.has(a)).toBe(true);
        expect(grpSlots.has(b)).toBe(true);
        expect(a).not.toBe(b);
        pairs.add([a, b].sort().join('|'));
      }
      expect(pairs.size).toBe(exp.matches);
    }
  });

  it('41. no slot is double-booked in the same time window across Courts A, B, D', () => {
    const data = createDefaultTournament();
    const groupMatches = data.matches.filter((m) => m.stage === 'group');
    for (let t = 0; t < 70; t += 10) {
      const active = groupMatches.filter((m) => m.startOffsetMin === t);
      const slots = active.flatMap((m) => [m.sideA.slotId!, m.sideB.slotId!]);
      expect(slots.length).toBe(new Set(slots).size);
    }
  });

  it('42. no court has overlapping matches across the entire 0–170 minute timeline', () => {
    const data = createDefaultTournament();
    for (const court of ['A', 'B', 'D'] as const) {
      const courtMatches = data.matches
        .filter((m) => m.court === court)
        .sort((a, b) => a.startOffsetMin - b.startOffsetMin);
      for (let i = 1; i < courtMatches.length; i++) {
        const prevEnd = courtMatches[i - 1].startOffsetMin + courtMatches[i - 1].durationMin;
        const currStart = courtMatches[i].startOffsetMin;
        expect(currStart).toBeGreaterThanOrEqual(prevEnd);
      }
    }
  });

  it('43. exact 7-round group matrix (0–70 min) matches Excel cell-for-cell on Courts A, B, D', () => {
    const data = createDefaultTournament();
    const expectedMatrix: Record<number, Record<'A' | 'B' | 'D', string>> = {
      0: { A: 'S1-A vs S1-B', B: 'S2-A vs S2-B', D: 'O1-A vs O1-B' },
      10: { A: 'S1-C vs S1-D', B: 'S2-C vs S2-D', D: 'O2-A vs O2-B' },
      20: { A: 'O1-A vs O1-C', B: 'S2-A vs S2-C', D: 'O3-A vs O3-B' },
      30: { A: 'S1-A vs S1-C', B: 'S2-B vs S2-D', D: 'O2-A vs O2-C' },
      40: { A: 'S1-B vs S1-D', B: 'O1-B vs O1-C', D: 'O3-A vs O3-C' },
      50: { A: 'S1-A vs S1-D', B: 'S2-A vs S2-D', D: 'O2-B vs O2-C' },
      60: { A: 'S1-B vs S1-C', B: 'S2-B vs S2-C', D: 'O3-B vs O3-C' },
    };

    for (const [offsetStr, courts] of Object.entries(expectedMatrix)) {
      const offset = Number(offsetStr);
      for (const court of ['A', 'B', 'D'] as const) {
        const m = data.matches.find(
          (x) => x.stage === 'group' && x.startOffsetMin === offset && x.court === court
        );
        expect(m).toBeDefined();
        expect(`${m!.sideA.slotId} vs ${m!.sideB.slotId}`).toBe(courts[court]);
      }
    }
  });

  it('44. knockout, break, and award timings match Excel exactly (70–170 min)', () => {
    const data = createDefaultTournament();
    const byId = Object.fromEntries(data.matches.map((m) => [m.id, m]));
    const blockById = Object.fromEntries(data.timetableBlocks.map((b) => [b.id, b]));

    expect(blockById['T08']).toMatchObject({ startOffsetMin: 70, durationMin: 5, isBreak: true });
    expect(byId['O-SF1']).toMatchObject({ court: 'A', startOffsetMin: 75, durationMin: 30 });
    expect(byId['O-SF2']).toMatchObject({ court: 'B', startOffsetMin: 75, durationMin: 30 });
    expect(blockById['T12'].courtNotes?.A).toBeTruthy();
    expect(byId['S-SF1']).toMatchObject({ court: 'B', startOffsetMin: 105, durationMin: 25 });
    expect(byId['S-SF2']).toMatchObject({ court: 'D', startOffsetMin: 105, durationMin: 25 });
    expect(byId['O-FINAL']).toMatchObject({ court: 'A', startOffsetMin: 110, durationMin: 30 });
    expect(blockById['T15'].courtNotes?.B).toBeTruthy();
    expect(byId['S-FINAL']).toMatchObject({ court: 'B', startOffsetMin: 140, durationMin: 30 });
    expect(blockById['T19']).toMatchObject({ startOffsetMin: 170, durationMin: 0, label: '頒獎' });
  });

  it('45. normalizeTournamentData migrates legacy v1 data to v2 while preserving teams & event settings', () => {
    const legacy: TournamentData = {
      version: 1,
      title: '自訂標題',
      subtitle: '自訂副標題',
      date: '2026-12-30',
      startTime: '14:30',
      updatedAt: '2026-11-30T00:00:00Z',
      config: { winPoints: 1, lossPoints: 0, recursiveH2HOnPartialSplit: true },
      teams: [{ id: 'custom-1', division: 'O', name: '保留選手A' }],
      slots: [{ id: 'O1-A', division: 'O', blockLabel: 'O1', poolId: 'O1', label: 'O1-A' }],
      slotAssignments: { 'O1-A': 'custom-1' },
      timetableBlocks: [],
      matches: [],
      playoffs: {},
    };

    const migrated = normalizeTournamentData(legacy);
    expect(migrated.version).toBe(2);
    expect(migrated.title).toBe('自訂標題');
    expect(migrated.startTime).toBe('14:30');
    expect(migrated.teams).toEqual(legacy.teams);
    expect(migrated.slots.length).toBe(17);
    expect(migrated.matches.length).toBe(27);
  });

  it('46. normalizeTournamentData strips legacy third_place matches and repairs v2 semifinal labels', () => {
    const data = createDefaultTournament();
    data.matches.push({
      ...data.matches[0],
      id: 'O-3RD',
      stage: 'third_place',
      title: '季軍賽',
    });
    const sf1 = data.matches.find((m) => m.id === 'O-SF1')!;
    sf1.sideB = { type: 'standing', poolId: 'O_PAIRING', rank: 2, label: '舊版標籤' };

    const normalized = normalizeTournamentData(data);
    expect(normalized.matches.some((m) => m.stage === 'third_place')).toBe(false);
    expect(normalized.matches.find((m) => m.id === 'O-SF1')?.sideB.label).toBe('他組積分較低者');
  });

  it('47. normalizeMatchRef enforces canonical group pairings and O_PAIRING / S-SF refs', () => {
    const base = createDefaultTournament().matches[0];
    const tamperedS1M6: MatchDefinition = {
      ...base,
      id: 'S1-M6',
      groupLabel: 'S1',
      sideA: { type: 'slot', slotId: 'S1-A', label: 'S1-A' },
      sideB: { type: 'slot', slotId: 'S1-D', label: 'S1-D' },
    };
    const fixed = normalizeMatchRef(tamperedS1M6);
    expect(fixed.sideA.slotId).toBe('S1-B');
    expect(fixed.sideB.slotId).toBe('S1-C');

    const fixedSSF2 = normalizeMatchRef({ ...base, id: 'S-SF2', stage: 'semifinal' });
    expect(fixedSSF2.sideA).toMatchObject({ poolId: 'S2', rank: 1, label: 'S2 #1' });
    expect(fixedSSF2.sideB).toMatchObject({ poolId: 'S1', rank: 2, label: 'S1 #2' });
  });

  it('48. public/data/tournament.json is valid v2 JSON preserving event date, startTime, and 15 real teams', () => {
    const parsed = publishedJson as unknown as TournamentData;

    expect(parsed.version).toBe(2);
    expect(parsed.date).toBe('2026-12-30');
    expect(parsed.startTime).toBe('14:00');
    expect(parsed.teams.length).toBe(15);
    expect(parsed.teams.some((t) => t.name === '劉冠言/楊淳嵋')).toBe(true);
    expect(parsed.slots.length).toBe(17);
    expect(parsed.matches.length).toBe(27);
    expect(parsed.timetableBlocks.length).toBe(19);
  });

  it('49. public/data/tournament.json resolves cleanly with resolveTournament() without pending playoffs', () => {
    const parsed = publishedJson as unknown as TournamentData;

    const resolved = resolveTournament(parsed);
    expect(Object.keys(resolved.standingsByPool).sort()).toEqual([
      'O1',
      'O2',
      'O3',
      'O_PAIRING',
      'O_WILDCARD',
      'S1',
      'S2',
    ]);
    expect(resolved.oDirectQualifiers.length).toBe(3);
    expect(resolved.resolvedMatches.length).toBe(27);
    for (const pool of Object.values(resolved.standingsByPool)) {
      expect(pool.pendingPlayoffs.length).toBe(0);
    }
  });

  it('50. makeTieKey produces deterministic order-independent canonical keys', () => {
    expect(makeTieKey(['O1-C', 'O1-A', 'O1-B'])).toBe('O1-A|O1-B|O1-C');
    expect(makeTieKey(['S2-B', 'S1-A'])).toBe(makeTieKey(['S1-A', 'S2-B']));
    expect(makeTieKey(['O3-C', 'O1-B', 'O2-C', 'O1-C', 'O2-B', 'O3-B'])).toBe(
      'O1-B|O1-C|O2-B|O2-C|O3-B|O3-C'
    );
  });
});
