import { describe, expect, it } from 'vitest';
import { createDefaultTournament } from '../data/defaultTournament';
import { resolveTournament } from './bracketResolver';
import { evaluateMatchOutcome, makeTieKey } from './tiebreaker';
import { TournamentData } from '../types/tournament';

function setupAllTeams(data: TournamentData) {
  const oSlots = ['O1-A', 'O1-B', 'O1-C', 'O2-A', 'O2-B', 'O2-C', 'O3-A', 'O3-B', 'O3-C'];
  oSlots.forEach((sid, i) => {
    data.slotAssignments[sid] = `team-o${i + 1}`;
  });
  const sSlots = ['S1-A', 'S1-B', 'S1-C', 'S1-D', 'S2-A', 'S2-B', 'S2-C', 'S2-D'];
  sSlots.forEach((sid, i) => {
    data.slotAssignments[sid] = `team-s${i + 1}`;
  });
}

function setMatchScores(
  data: TournamentData,
  matchId: string,
  scores: { a: number | null; b: number | null }[]
) {
  const m = data.matches.find((x) => x.id === matchId);
  if (!m) throw new Error(`Match ${matchId} not found`);
  m.scores = scores;
}

describe('Tie-breaker & Bracket Resolution Engine (22 tests)', () => {
  it('1. evaluateMatchOutcome determines winner A and winner B for single-game matches', () => {
    const winA = evaluateMatchOutcome([{ a: 15, b: 11 }], 1);
    expect(winA).toMatchObject({
      setsWonA: 1,
      setsWonB: 0,
      pointsWonA: 15,
      pointsWonB: 11,
      isComplete: true,
      winner: 'A',
      game3NotNeeded: false,
    });

    const winB = evaluateMatchOutcome([{ a: 12, b: 15 }], 1);
    expect(winB).toMatchObject({
      setsWonA: 0,
      setsWonB: 1,
      pointsWonA: 12,
      pointsWonB: 15,
      isComplete: true,
      winner: 'B',
    });
  });

  it('2. evaluateMatchOutcome ignores null, 0-0, and equal tied set scores', () => {
    expect(evaluateMatchOutcome([{ a: null, b: null }], 1).isComplete).toBe(false);
    expect(evaluateMatchOutcome([{ a: 0, b: 0 }], 1).isComplete).toBe(false);
    expect(evaluateMatchOutcome([{ a: 14, b: 14 }], 1).isComplete).toBe(false);
    expect(evaluateMatchOutcome([{ a: 15, b: null }], 1).isComplete).toBe(false);
  });

  it('3. evaluateMatchOutcome marks game3NotNeeded on 2-0 BO3 sweep and ignores trailing G3 scores', () => {
    const sweep = evaluateMatchOutcome(
      [
        { a: 15, b: 10 },
        { a: 15, b: 12 },
        { a: 5, b: 15 },
      ],
      3
    );
    expect(sweep.isComplete).toBe(true);
    expect(sweep.winner).toBe('A');
    expect(sweep.setsWonA).toBe(2);
    expect(sweep.setsWonB).toBe(0);
    expect(sweep.pointsWonA).toBe(30);
    expect(sweep.pointsWonB).toBe(22);
    expect(sweep.game3NotNeeded).toBe(true);
  });

  it('4. evaluateMatchOutcome keeps 1-1 BO3 split incomplete with game3NotNeeded = false', () => {
    const split = evaluateMatchOutcome(
      [
        { a: 15, b: 10 },
        { a: 12, b: 15 },
        { a: null, b: null },
      ],
      3
    );
    expect(split.isComplete).toBe(false);
    expect(split.winner).toBeNull();
    expect(split.setsWonA).toBe(1);
    expect(split.setsWonB).toBe(1);
    expect(split.game3NotNeeded).toBe(false);
  });

  it('5. evaluateMatchOutcome completes BO3 2-1 decider with exact point totals', () => {
    const decider = evaluateMatchOutcome(
      [
        { a: 15, b: 10 },
        { a: 12, b: 15 },
        { a: 15, b: 13 },
      ],
      3
    );
    expect(decider.isComplete).toBe(true);
    expect(decider.winner).toBe('A');
    expect(decider.setsWonA).toBe(2);
    expect(decider.setsWonB).toBe(1);
    expect(decider.pointsWonA).toBe(42);
    expect(decider.pointsWonB).toBe(38);
    expect(decider.game3NotNeeded).toBe(false);
  });

  it('6. ranks S1 & S2 4-team round-robin cleanly by points and feeds cross-group S-SF1 / S-SF2', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    setMatchScores(data, 'S1-M1', [{ a: 15, b: 10 }]); // A > B
    setMatchScores(data, 'S1-M2', [{ a: 15, b: 12 }]); // C > D
    setMatchScores(data, 'S1-M3', [{ a: 15, b: 9 }]);  // A > C
    setMatchScores(data, 'S1-M4', [{ a: 15, b: 11 }]); // B > D
    setMatchScores(data, 'S1-M5', [{ a: 15, b: 8 }]);  // A > D
    setMatchScores(data, 'S1-M6', [{ a: 15, b: 13 }]); // B > C

    setMatchScores(data, 'S2-M1', [{ a: 15, b: 10 }]); // A > B
    setMatchScores(data, 'S2-M2', [{ a: 15, b: 11 }]); // C > D
    setMatchScores(data, 'S2-M3', [{ a: 15, b: 8 }]);  // A > C
    setMatchScores(data, 'S2-M4', [{ a: 15, b: 12 }]); // B > D
    setMatchScores(data, 'S2-M5', [{ a: 15, b: 7 }]);  // A > D
    setMatchScores(data, 'S2-M6', [{ a: 15, b: 13 }]); // B > C

    const resolved = resolveTournament(data);
    expect(resolved.standingsByPool['S1'].rows.map((r) => r.slotId)).toEqual([
      'S1-A',
      'S1-B',
      'S1-C',
      'S1-D',
    ]);
    expect(resolved.standingsByPool['S1'].rows.every((r) => r.ruleCode === 'POINTS')).toBe(true);
    expect(resolved.matchesById['S-SF1'].sideA.slotId).toBe('S1-A');
    expect(resolved.matchesById['S-SF1'].sideB.slotId).toBe('S2-B');
    expect(resolved.matchesById['S-SF2'].sideA.slotId).toBe('S2-A');
    expect(resolved.matchesById['S-SF2'].sideB.slotId).toBe('S1-B');
  });

  it('7. breaks 2-team ties in S1 4-team group strictly by Rule 1 (H2H) over larger point diff', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    // A=2W (beats C,D hugely), B=2W (beats A,D), C=1W (beats B), D=1W (beats C)
    setMatchScores(data, 'S1-M1', [{ a: 10, b: 15 }]); // B > A
    setMatchScores(data, 'S1-M2', [{ a: 12, b: 15 }]); // D > C
    setMatchScores(data, 'S1-M3', [{ a: 15, b: 2 }]);  // A > C
    setMatchScores(data, 'S1-M4', [{ a: 15, b: 14 }]); // B > D
    setMatchScores(data, 'S1-M5', [{ a: 15, b: 1 }]);  // A > D
    setMatchScores(data, 'S1-M6', [{ a: 13, b: 15 }]); // C > B

    const resolved = resolveTournament(data);
    const s1 = resolved.standingsByPool['S1'];
    expect(s1.rows.map((r) => r.slotId)).toEqual(['S1-B', 'S1-A', 'S1-D', 'S1-C']);
    expect(s1.rows[0].ruleCode).toBe('H2H');
    expect(s1.rows[1].ruleCode).toBe('H2H');
    expect(s1.rows[2].ruleCode).toBe('H2H');
    expect(s1.rows[3].ruleCode).toBe('H2H');
  });

  it('8. breaks 3-way tie at 2W in S1 using ONLY subset point diff among the 3 tied teams', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    // A, B, C all beat D (0W), and form a cycle among themselves: A>B, B>C, C>A
    // Even though C crushes D 15-0, subset diffs among {A,B,C}:
    // A>B 15-5 (+10/-10), B>C 15-10 (+5/-5), C>A 15-13 (+2/-2)
    // Subset diffs: A = +8, B = -5, C = -3 -> Order must be A, C, B, D!
    setMatchScores(data, 'S1-M1', [{ a: 15, b: 5 }]);  // A > B (+10/-10)
    setMatchScores(data, 'S1-M2', [{ a: 15, b: 0 }]);  // C > D (huge blowout, excluded from subset!)
    setMatchScores(data, 'S1-M3', [{ a: 13, b: 15 }]); // C > A (-2/+2)
    setMatchScores(data, 'S1-M4', [{ a: 15, b: 14 }]); // B > D
    setMatchScores(data, 'S1-M5', [{ a: 15, b: 14 }]); // A > D
    setMatchScores(data, 'S1-M6', [{ a: 15, b: 10 }]); // B > C (+5/-5)

    const resolved = resolveTournament(data);
    const s1 = resolved.standingsByPool['S1'];
    expect(s1.rows.map((r) => r.slotId)).toEqual(['S1-A', 'S1-C', 'S1-B', 'S1-D']);
    expect(s1.rows[0].ruleCode).toBe('POINT_DIFF');
    expect(s1.rows[0].tieGroupStats?.pointDiff).toBe(8);
    expect(s1.rows[1].tieGroupStats?.pointDiff).toBe(-3);
    expect(s1.rows[2].tieGroupStats?.pointDiff).toBe(-5);
    expect(s1.rows[3].ruleCode).toBe('POINTS');
  });

  it('9. breaks 3-way tie at 1W in S2 (one 3W winner) by subset point diff among the 3 tied teams', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    // S2-A beats everyone (3W); B, C, D tie at 1W each (B>C 15-7, C>D 15-11, D>B 15-13)
    // Subset {B,C,D}: B = +8-2 = +6, C = -8+4 = -4, D = -4+2 = -2 -> Order: A, B, D, C
    setMatchScores(data, 'S2-M1', [{ a: 15, b: 14 }]); // A > B
    setMatchScores(data, 'S2-M2', [{ a: 15, b: 11 }]); // C > D (+4/-4)
    setMatchScores(data, 'S2-M3', [{ a: 15, b: 14 }]); // A > C
    setMatchScores(data, 'S2-M4', [{ a: 13, b: 15 }]); // D > B (-2/+2)
    setMatchScores(data, 'S2-M5', [{ a: 15, b: 2 }]);  // A > D (excluded from subset!)
    setMatchScores(data, 'S2-M6', [{ a: 15, b: 7 }]);  // B > C (+8/-8)

    const resolved = resolveTournament(data);
    const s2 = resolved.standingsByPool['S2'];
    expect(s2.rows.map((r) => r.slotId)).toEqual(['S2-A', 'S2-B', 'S2-D', 'S2-C']);
    expect(s2.rows[0].ruleCode).toBe('POINTS');
    expect(s2.rows[1].ruleCode).toBe('POINT_DIFF');
    expect(resolved.matchesById['S-SF1'].sideB.slotId).toBe('S2-B');
  });

  it('10. resolves partial 3-way tie in S1 via recursive H2H when 2 of 3 tied teams share subset point diff', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    // A, B, C tie at 2W (all beat D). Subset {A,B,C}:
    // A>B 15-9 (+6/-6), B>C 15-12 (+3/-3), C>A 15-12 (+3/-3)
    // Subset diffs: A = +3, B = -3, C = 0? Let's make B and C both -3 and A = +6!
    // Wait: sum of diffs = 0 -> if A = +6, B = -3, C = -3:
    // A>B 15-9 (+6/-6), C>A 15-15 impossible; try A>B 15-6 (+9/-9), B>C 15-9 (+6/-6), C>A 15-12 (+3/-3):
    // A = +9-3 = +6, B = -9+6 = -3, C = -6+3 = -3 -> B & C tied at -3, and B beat C H2H!
    setMatchScores(data, 'S1-M1', [{ a: 15, b: 6 }]);  // A > B (+9/-9)
    setMatchScores(data, 'S1-M2', [{ a: 15, b: 10 }]); // C > D
    setMatchScores(data, 'S1-M3', [{ a: 12, b: 15 }]); // C > A (-3/+3)
    setMatchScores(data, 'S1-M4', [{ a: 15, b: 10 }]); // B > D
    setMatchScores(data, 'S1-M5', [{ a: 15, b: 10 }]); // A > D
    setMatchScores(data, 'S1-M6', [{ a: 15, b: 9 }]);  // B > C (+6/-6)

    const resolved = resolveTournament(data);
    const s1 = resolved.standingsByPool['S1'];
    // A (+6) is clearly #1 by POINT_DIFF; B and C both have -3 in subset -> B beat C -> B #2, C #3
    expect(s1.rows[0].slotId).toBe('S1-A');
    expect(s1.rows[0].ruleCode).toBe('POINT_DIFF');
    expect(s1.rows[1].slotId).toBe('S1-B');
    expect(s1.rows[2].slotId).toBe('S1-C');
    expect(s1.rows[3].slotId).toBe('S1-D');
  });

  it('11. flags 5-point playoff on exact 3-way tie in S1 and resolves S-SF once entered', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    // A, B, C all beat D and beat each other identically 15-12 -> exact 3-way tie
    setMatchScores(data, 'S1-M1', [{ a: 15, b: 12 }]); // A > B
    setMatchScores(data, 'S1-M2', [{ a: 15, b: 10 }]); // C > D
    setMatchScores(data, 'S1-M3', [{ a: 12, b: 15 }]); // C > A
    setMatchScores(data, 'S1-M4', [{ a: 15, b: 10 }]); // B > D
    setMatchScores(data, 'S1-M5', [{ a: 15, b: 10 }]); // A > D
    setMatchScores(data, 'S1-M6', [{ a: 15, b: 12 }]); // B > C

    const before = resolveTournament(data);
    expect(before.standingsByPool['S1'].pendingPlayoffs.length).toBe(1);
    expect(before.matchesById['S-SF1'].sideA.needsPlayoff).toBe(true);
    expect(before.matchesById['S-SF2'].sideB.needsPlayoff).toBe(true);

    const tieKey = makeTieKey(['S1-A', 'S1-B', 'S1-C']);
    data.playoffs[`S1::${tieKey}`] = {
      poolId: 'S1',
      tieKey,
      orderedSlotIds: ['S1-C', 'S1-B', 'S1-A'],
      scoreNote: 'S1-C 5-2 S1-B, S1-B 5-4 S1-A',
    };

    const after = resolveTournament(data);
    expect(after.standingsByPool['S1'].pendingPlayoffs.length).toBe(0);
    expect(after.matchesById['S-SF1'].sideA.slotId).toBe('S1-C');
    expect(after.matchesById['S-SF2'].sideB.slotId).toBe('S1-B');
  });

  it('12. ranks O1 3-team round-robin cleanly by points (2W / 1W / 0W)', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    setMatchScores(data, 'O1-M1', [{ a: 15, b: 10 }]); // A > B
    setMatchScores(data, 'O1-M2', [{ a: 15, b: 11 }]); // A > C
    setMatchScores(data, 'O1-M3', [{ a: 15, b: 12 }]); // B > C

    const resolved = resolveTournament(data);
    const o1 = resolved.standingsByPool['O1'];
    expect(o1.isComplete).toBe(true);
    expect(o1.rows.map((r) => r.slotId)).toEqual(['O1-A', 'O1-B', 'O1-C']);
    expect(o1.rows.every((r) => r.ruleCode === 'POINTS')).toBe(true);
  });

  it('13. breaks O1 3-team tie by Rule 2-1 (Set Diff) when multi-set games are played', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);
    data.matches
      .filter((m) => m.poolId === 'O1')
      .forEach((m) => {
        m.bestOf = 3;
      });

    setMatchScores(data, 'O1-M1', [{ a: 15, b: 8 }, { a: 15, b: 9 }]);
    setMatchScores(data, 'O1-M2', [{ a: 15, b: 13 }, { a: 10, b: 15 }, { a: 12, b: 15 }]);
    setMatchScores(data, 'O1-M3', [{ a: 15, b: 12 }, { a: 11, b: 15 }, { a: 15, b: 13 }]);

    const resolved = resolveTournament(data);
    const o1 = resolved.standingsByPool['O1'];
    expect(o1.rows.map((r) => r.slotId)).toEqual(['O1-A', 'O1-C', 'O1-B']);
    expect(o1.rows.every((r) => r.ruleCode === 'SET_DIFF')).toBe(true);
  });

  it('14. breaks O1 3-team tie by Rule 2-2 (Point Diff) when wins and set diffs are equal', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    setMatchScores(data, 'O1-M1', [{ a: 15, b: 6 }]);  // A > B (+9/-9)
    setMatchScores(data, 'O1-M2', [{ a: 13, b: 15 }]); // C > A (-2/+2)
    setMatchScores(data, 'O1-M3', [{ a: 15, b: 12 }]); // B > C (+3/-3)

    const resolved = resolveTournament(data);
    const o1 = resolved.standingsByPool['O1'];
    expect(o1.rows.map((r) => r.slotId)).toEqual(['O1-A', 'O1-C', 'O1-B']);
    expect(o1.rows[0].ruleCode).toBe('POINT_DIFF');
    expect(o1.rows[0].pointDiff).toBe(7);
    expect(o1.rows[1].pointDiff).toBe(-1);
    expect(o1.rows[2].pointDiff).toBe(-6);
  });

  it('15. flags Rule 2-3 (5-point playoff) on exact 3-way tie in O1 and resolves once playoff saved', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    setMatchScores(data, 'O1-M1', [{ a: 15, b: 12 }]);
    setMatchScores(data, 'O1-M2', [{ a: 12, b: 15 }]);
    setMatchScores(data, 'O1-M3', [{ a: 15, b: 12 }]);

    const before = resolveTournament(data);
    expect(before.standingsByPool['O1'].pendingPlayoffs.length).toBe(1);
    expect(before.standingsByPool['O1'].rows.every((r) => r.ruleCode === 'NEED_PLAYOFF_5PT')).toBe(true);

    const tieKey = makeTieKey(['O1-A', 'O1-B', 'O1-C']);
    data.playoffs[`O1::${tieKey}`] = {
      poolId: 'O1',
      tieKey,
      orderedSlotIds: ['O1-C', 'O1-A', 'O1-B'],
    };

    const after = resolveTournament(data);
    expect(after.standingsByPool['O1'].pendingPlayoffs.length).toBe(0);
    expect(after.standingsByPool['O1'].rows.map((r) => r.slotId)).toEqual(['O1-C', 'O1-A', 'O1-B']);
    expect(after.standingsByPool['O1'].rows[0].ruleCode).toBe('PLAYOFF_5PT');
  });

  it('16. O_WILDCARD excludes all three group winners and ranks remaining 6 by points then point diff', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    // O1: A(2W), B(1W, +4), C(0W)
    setMatchScores(data, 'O1-M1', [{ a: 15, b: 13 }]);
    setMatchScores(data, 'O1-M2', [{ a: 15, b: 9 }]);
    setMatchScores(data, 'O1-M3', [{ a: 15, b: 9 }]);
    // O2: A(2W), B(1W, +7), C(0W)
    setMatchScores(data, 'O2-M1', [{ a: 15, b: 12 }]);
    setMatchScores(data, 'O2-M2', [{ a: 15, b: 7 }]);
    setMatchScores(data, 'O2-M3', [{ a: 15, b: 5 }]);
    // O3: A(2W), B(1W, +1), C(0W)
    setMatchScores(data, 'O3-M1', [{ a: 15, b: 11 }]);
    setMatchScores(data, 'O3-M2', [{ a: 15, b: 10 }]);
    setMatchScores(data, 'O3-M3', [{ a: 15, b: 10 }]);

    const resolved = resolveTournament(data);
    const wc = resolved.standingsByPool['O_WILDCARD'];
    expect(wc.isComplete).toBe(true);
    expect(wc.rows.length).toBe(6);
    expect(wc.rows.some((r) => ['O1-A', 'O2-A', 'O3-A'].includes(r.slotId))).toBe(false);
    expect(wc.rows[0].slotId).toBe('O2-B');
    expect(wc.rows[1].slotId).toBe('O1-B');
    expect(wc.rows[2].slotId).toBe('O3-B');
  });

  it('17. O_WILDCARD exact tie for top wildcard flags playoff, holds O_PAIRING, and resolves cleanly once playoff entered', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    // O1-B and O2-B both finish 1W-1L with exact same pointDiff (+3)
    setMatchScores(data, 'O1-M1', [{ a: 15, b: 12 }]); // A>B (-3)
    setMatchScores(data, 'O1-M2', [{ a: 15, b: 10 }]); // A>C
    setMatchScores(data, 'O1-M3', [{ a: 15, b: 9 }]);  // B>C (+6 -> B = +3)

    setMatchScores(data, 'O2-M1', [{ a: 15, b: 12 }]); // A>B (-3)
    setMatchScores(data, 'O2-M2', [{ a: 15, b: 8 }]);  // A>C
    setMatchScores(data, 'O2-M3', [{ a: 15, b: 9 }]);  // B>C (+6 -> B = +3)

    setMatchScores(data, 'O3-M1', [{ a: 15, b: 5 }]);  // A>B (-10)
    setMatchScores(data, 'O3-M2', [{ a: 15, b: 5 }]);  // A>C
    setMatchScores(data, 'O3-M3', [{ a: 15, b: 14 }]); // B>C (+1 -> B = -9)

    const before = resolveTournament(data);
    const wcBefore = before.standingsByPool['O_WILDCARD'];
    const topWcPlayoff = wcBefore.pendingPlayoffs.find((p) => p.rankRange[0] === 1);
    expect(topWcPlayoff).toBeDefined();
    expect(topWcPlayoff!.slotIds.sort()).toEqual(['O1-B', 'O2-B']);
    expect(wcBefore.rows[0].needsPlayoff).toBe(true);
    expect(before.standingsByPool['O_PAIRING'].isComplete).toBe(false);

    const tieKey = topWcPlayoff!.tieKey;
    data.playoffs[`O_WILDCARD::${tieKey}`] = {
      poolId: 'O_WILDCARD',
      tieKey,
      orderedSlotIds: ['O1-B', 'O2-B'],
      scoreNote: 'O1-B 5-3 O2-B',
    };

    const after = resolveTournament(data);
    expect(after.standingsByPool['O_WILDCARD'].rows[0].slotId).toBe('O1-B');
    expect(after.standingsByPool['O_PAIRING'].isComplete).toBe(true);
    expect(after.matchesById['O-SF1'].sideA.slotId).toBe('O1-A');
    expect(after.matchesById['O-SF2'].sideA.slotId).toBe('O1-B');
  });

  it('18. O_PAIRING avoids same-group clash when O1 produces 2 qualifiers', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    // O1-B wins wildcard (1W +10); other #1s: O2-A (2W +14) > O3-A (2W +4)
    setMatchScores(data, 'O1-M1', [{ a: 15, b: 14 }]);
    setMatchScores(data, 'O1-M2', [{ a: 15, b: 10 }]);
    setMatchScores(data, 'O1-M3', [{ a: 15, b: 4 }]); // O1-B = +10

    setMatchScores(data, 'O2-M1', [{ a: 15, b: 8 }]);
    setMatchScores(data, 'O2-M2', [{ a: 15, b: 8 }]); // O2-A = +14
    setMatchScores(data, 'O2-M3', [{ a: 15, b: 14 }]);

    setMatchScores(data, 'O3-M1', [{ a: 15, b: 13 }]);
    setMatchScores(data, 'O3-M2', [{ a: 15, b: 13 }]); // O3-A = +4
    setMatchScores(data, 'O3-M3', [{ a: 15, b: 14 }]);

    const resolved = resolveTournament(data);
    // O-SF1: O1-A (double #1) vs O3-A (lower other #1)
    // O-SF2: O1-B (wildcard) vs O2-A (higher other #1)
    expect(resolved.matchesById['O-SF1'].sideA.slotId).toBe('O1-A');
    expect(resolved.matchesById['O-SF1'].sideB.slotId).toBe('O3-A');
    expect(resolved.matchesById['O-SF2'].sideA.slotId).toBe('O1-B');
    expect(resolved.matchesById['O-SF2'].sideB.slotId).toBe('O2-A');
  });

  it('19. O_PAIRING avoids same-group clash when O2 produces 2 qualifiers', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    // O1-A (2W +8), O2-B wildcard (1W +7), O3-A (1W +6 via 3-way tie)
    setMatchScores(data, 'O1-M1', [{ a: 15, b: 13 }]);
    setMatchScores(data, 'O1-M2', [{ a: 15, b: 9 }]);
    setMatchScores(data, 'O1-M3', [{ a: 15, b: 9 }]);

    setMatchScores(data, 'O2-M1', [{ a: 15, b: 12 }]);
    setMatchScores(data, 'O2-M2', [{ a: 15, b: 7 }]);
    setMatchScores(data, 'O2-M3', [{ a: 15, b: 5 }]);

    setMatchScores(data, 'O3-M1', [{ a: 15, b: 8 }]);
    setMatchScores(data, 'O3-M2', [{ a: 14, b: 15 }]);
    setMatchScores(data, 'O3-M3', [{ a: 15, b: 10 }]);

    const resolved = resolveTournament(data);
    expect(resolved.matchesById['O-SF1'].sideA.slotId).toBe('O2-A');
    expect(resolved.matchesById['O-SF1'].sideB.slotId).toBe('O3-A');
    expect(resolved.matchesById['O-SF2'].sideA.slotId).toBe('O2-B');
    expect(resolved.matchesById['O-SF2'].sideB.slotId).toBe('O1-A');
  });

  it('20. O_PAIRING avoids same-group clash when O3 produces 2 qualifiers', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    // O3-B wins wildcard (1W +10); other #1s: O1-A (2W +4) < O2-A (2W +14)
    setMatchScores(data, 'O1-M1', [{ a: 15, b: 13 }]);
    setMatchScores(data, 'O1-M2', [{ a: 15, b: 13 }]); // O1-A = +4
    setMatchScores(data, 'O1-M3', [{ a: 15, b: 14 }]);

    setMatchScores(data, 'O2-M1', [{ a: 15, b: 8 }]);
    setMatchScores(data, 'O2-M2', [{ a: 15, b: 8 }]); // O2-A = +14
    setMatchScores(data, 'O2-M3', [{ a: 15, b: 14 }]);

    setMatchScores(data, 'O3-M1', [{ a: 15, b: 14 }]);
    setMatchScores(data, 'O3-M2', [{ a: 15, b: 10 }]);
    setMatchScores(data, 'O3-M3', [{ a: 15, b: 4 }]); // O3-B = +10

    const resolved = resolveTournament(data);
    expect(resolved.matchesById['O-SF1'].sideA.slotId).toBe('O3-A');
    expect(resolved.matchesById['O-SF1'].sideB.slotId).toBe('O1-A');
    expect(resolved.matchesById['O-SF2'].sideA.slotId).toBe('O3-B');
    expect(resolved.matchesById['O-SF2'].sideB.slotId).toBe('O2-A');
  });

  it('21. O_PAIRING flags 5-point playoff when the other two #1 teams are identically tied and resolves after playoff', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    // O3-B wins wildcard; O1-A and O2-A both finish 2W with exact +10 diff
    setMatchScores(data, 'O1-M1', [{ a: 15, b: 10 }]);
    setMatchScores(data, 'O1-M2', [{ a: 15, b: 10 }]);
    setMatchScores(data, 'O1-M3', [{ a: 15, b: 14 }]);

    setMatchScores(data, 'O2-M1', [{ a: 15, b: 10 }]);
    setMatchScores(data, 'O2-M2', [{ a: 15, b: 10 }]);
    setMatchScores(data, 'O2-M3', [{ a: 15, b: 14 }]);

    setMatchScores(data, 'O3-M1', [{ a: 15, b: 14 }]);
    setMatchScores(data, 'O3-M2', [{ a: 15, b: 10 }]);
    setMatchScores(data, 'O3-M3', [{ a: 15, b: 2 }]);

    const before = resolveTournament(data);
    const pairBefore = before.standingsByPool['O_PAIRING'];
    expect(pairBefore.pendingPlayoffs.length).toBe(1);
    expect(before.matchesById['O-SF1'].sideB.needsPlayoff).toBe(true);
    expect(before.matchesById['O-SF2'].sideB.needsPlayoff).toBe(true);

    const tieKey = pairBefore.pendingPlayoffs[0].tieKey;
    data.playoffs[`O_PAIRING::${tieKey}`] = {
      poolId: 'O_PAIRING',
      tieKey,
      orderedSlotIds: ['O2-A', 'O1-A'], // O2-A higher, O1-A lower
    };

    const after = resolveTournament(data);
    expect(after.standingsByPool['O_PAIRING'].pendingPlayoffs.length).toBe(0);
    expect(after.matchesById['O-SF1'].sideB.slotId).toBe('O1-A');
    expect(after.matchesById['O-SF2'].sideB.slotId).toBe('O2-A');
  });

  it('22. propagates semifinal winners cleanly to O-FINAL and S-FINAL and resolves champions', () => {
    const data = createDefaultTournament();
    setupAllTeams(data);

    // Complete O1, O2, O3
    setMatchScores(data, 'O1-M1', [{ a: 15, b: 13 }]);
    setMatchScores(data, 'O1-M2', [{ a: 15, b: 9 }]);
    setMatchScores(data, 'O1-M3', [{ a: 15, b: 9 }]);
    setMatchScores(data, 'O2-M1', [{ a: 15, b: 12 }]);
    setMatchScores(data, 'O2-M2', [{ a: 15, b: 7 }]);
    setMatchScores(data, 'O2-M3', [{ a: 15, b: 5 }]);
    setMatchScores(data, 'O3-M1', [{ a: 15, b: 11 }]);
    setMatchScores(data, 'O3-M2', [{ a: 15, b: 10 }]);
    setMatchScores(data, 'O3-M3', [{ a: 15, b: 10 }]);

    // O1-A (2W +8), O2-A (2W +11), O2-B (1W +7 wildcard), O3-A (2W +9)
    // Other #1s: O3-A (+9) > O1-A (+8) -> O-SF1: O2-A vs O1-A, O-SF2: O2-B vs O3-A
    // O-SF1: O2-A wins 2-0; O-SF2: O3-A wins 2-1
    setMatchScores(data, 'O-SF1', [{ a: 15, b: 11 }, { a: 15, b: 10 }, { a: null, b: null }]);
    setMatchScores(data, 'O-SF2', [{ a: 15, b: 12 }, { a: 10, b: 15 }, { a: 11, b: 15 }]);
    setMatchScores(data, 'O-FINAL', [{ a: 15, b: 13 }, { a: 15, b: 11 }, { a: null, b: null }]);

    // Complete S1 & S2
    setMatchScores(data, 'S1-M1', [{ a: 15, b: 10 }]);
    setMatchScores(data, 'S1-M2', [{ a: 15, b: 12 }]);
    setMatchScores(data, 'S1-M3', [{ a: 15, b: 9 }]);
    setMatchScores(data, 'S1-M4', [{ a: 15, b: 11 }]);
    setMatchScores(data, 'S1-M5', [{ a: 15, b: 8 }]);
    setMatchScores(data, 'S1-M6', [{ a: 15, b: 13 }]);
    setMatchScores(data, 'S2-M1', [{ a: 15, b: 10 }]);
    setMatchScores(data, 'S2-M2', [{ a: 15, b: 11 }]);
    setMatchScores(data, 'S2-M3', [{ a: 15, b: 8 }]);
    setMatchScores(data, 'S2-M4', [{ a: 15, b: 12 }]);
    setMatchScores(data, 'S2-M5', [{ a: 15, b: 7 }]);
    setMatchScores(data, 'S2-M6', [{ a: 15, b: 13 }]);

    // S-SF1 (S1-A vs S2-B): S1-A wins 2-0; S-SF2 (S2-A vs S1-B): S2-A wins 2-0
    setMatchScores(data, 'S-SF1', [{ a: 15, b: 9 }, { a: 15, b: 10 }, { a: null, b: null }]);
    setMatchScores(data, 'S-SF2', [{ a: 15, b: 11 }, { a: 15, b: 8 }, { a: null, b: null }]);
    setMatchScores(data, 'S-FINAL', [{ a: 12, b: 15 }, { a: 15, b: 13 }, { a: 13, b: 15 }]);

    const resolved = resolveTournament(data);
    const oFinal = resolved.matchesById['O-FINAL'];
    expect(oFinal.sideA.slotId).toBe('O2-A');
    expect(oFinal.sideB.slotId).toBe('O3-A');
    expect(oFinal.isComplete).toBe(true);
    expect(oFinal.winner).toBe('A');

    const sFinal = resolved.matchesById['S-FINAL'];
    expect(sFinal.sideA.slotId).toBe('S1-A');
    expect(sFinal.sideB.slotId).toBe('S2-A');
    expect(sFinal.isComplete).toBe(true);
    expect(sFinal.winner).toBe('B');
  });
});
