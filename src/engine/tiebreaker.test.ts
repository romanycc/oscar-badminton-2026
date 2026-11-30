import { describe, expect, it } from 'vitest';
import { createDefaultTournament } from '../data/defaultTournament';
import { resolveTournament } from './bracketResolver';
import { evaluateMatchOutcome, makeTieKey } from './tiebreaker';
import { TournamentData } from '../types/tournament';

function setupO1Teams(data: TournamentData) {
  data.slotAssignments['O1-A'] = 'team-o1';
  data.slotAssignments['O1-B'] = 'team-o2';
  data.slotAssignments['O1-C'] = 'team-o3';
  data.slotAssignments['O2-A'] = 'team-o4';
  data.slotAssignments['O2-B'] = 'team-o5';
  data.slotAssignments['O2-C'] = 'team-o6';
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

describe('Tie-breaker & Bracket Resolution Engine', () => {
  it('ranks clearly by points when there are no ties (2W / 1W / 0W)', () => {
    const data = createDefaultTournament();
    setupO1Teams(data);
    // O1-A beats O1-B, O1-B beats O1-C, O1-A beats O1-C
    setMatchScores(data, 'O1-M1', [{ a: 21, b: 10 }]); // A > B
    setMatchScores(data, 'O1-M2', [{ a: 21, b: 15 }]); // B > C
    setMatchScores(data, 'O1-M3', [{ a: 12, b: 21 }]); // C < A

    const resolved = resolveTournament(data);
    const o1 = resolved.standingsByPool['O1'];

    expect(o1.isComplete).toBe(true);
    expect(o1.rows.map((r) => r.slotId)).toEqual(['O1-A', 'O1-B', 'O1-C']);
    expect(o1.rows[0].ruleCode).toBe('POINTS');
    expect(o1.rows[1].ruleCode).toBe('POINTS');
    expect(o1.rows[2].ruleCode).toBe('POINTS');

    // Check semifinal O-SF1 automatically gets O1 #1
    expect(resolved.matchesById['O-SF1'].sideA.slotId).toBe('O1-A');
    expect(resolved.matchesById['O-SF1'].sideA.ruleCode).toBe('POINTS');
  });

  it('breaks a 2-team tie using Rule 1 (Head-to-Head)', () => {
    const data = createDefaultTournament();
    setupO1Teams(data);
    // Let's test 2-team tie inside S_ALL where S1-A and S1-B both have 1 win and played each other (S1-A beat S1-B)
    setMatchScores(data, 'S1-M1', [{ a: 21, b: 15 }]); // S1-A beats S1-B
    setMatchScores(data, 'S1-M2', [{ a: 21, b: 10 }]); // S1-B beats S1-C
    setMatchScores(data, 'S1-M3', [{ a: 21, b: 10 }]); // S1-C beats S1-A (wait -> 3-way tie if all 1W)
    // Make S2-M3 give S1-A a loss vs S2-C? Instead let's set S1-M1: A>B, S1-M2: B>C, S1-M3: C>A, AND S2-M1: S1-B>S2-A -> S1-B has 2W, S1-A & S1-C have 1W and C beat A!
    setMatchScores(data, 'S2-M1', [{ a: 10, b: 21 }]); // S2-A loses to S1-B (S1-B now 2W)

    const resolved = resolveTournament(data);
    const sAll = resolved.standingsByPool['S_ALL'];

    // S1-B has 2W (#1). S1-C and S1-A both have 1W, and S1-C beat S1-A in S1-M3!
    expect(sAll.rows[0].slotId).toBe('S1-B');
    expect(sAll.rows[1].slotId).toBe('S1-C');
    expect(sAll.rows[1].ruleCode).toBe('H2H');
    expect(sAll.rows[2].slotId).toBe('S1-A');
    expect(sAll.rows[2].ruleCode).toBe('H2H');
  });

  it('breaks a 3-team tie by Rule 2-1 (Set Diff) when multi-set games produce different set diffs', () => {
    const data = createDefaultTournament();
    setupO1Teams(data);
    // Make O1 matches BO3 temporarily to test different set differences:
    data.matches
      .filter((m) => m.poolId === 'O1')
      .forEach((m) => {
        m.bestOf = 3;
      });

    // O1-A beats O1-B 2-0 (+2 / -2)
    setMatchScores(data, 'O1-M1', [
      { a: 21, b: 10 },
      { a: 21, b: 12 },
    ]);
    // O1-B beats O1-C 2-1 (+1 / -1) -> B setDiff = -1
    setMatchScores(data, 'O1-M2', [
      { a: 21, b: 18 },
      { a: 15, b: 21 },
      { a: 21, b: 19 },
    ]);
    // O1-C beats O1-A 2-1 (+1 / -1) -> C setDiff = 0, A setDiff = +1
    setMatchScores(data, 'O1-M3', [
      { a: 21, b: 19 },
      { a: 18, b: 21 },
      { a: 21, b: 18 },
    ]);

    const resolved = resolveTournament(data);
    const o1 = resolved.standingsByPool['O1'];

    // All 1W 1L -> Set diffs: O1-A (+1), O1-C (0), O1-B (-1)
    expect(o1.rows.map((r) => r.slotId)).toEqual(['O1-A', 'O1-C', 'O1-B']);
    expect(o1.rows[0].ruleCode).toBe('SET_DIFF');
    expect(o1.rows[1].ruleCode).toBe('SET_DIFF');
    expect(o1.rows[2].ruleCode).toBe('SET_DIFF');
  });

  it('breaks a 3-team tie by Rule 2-2 (Point Diff) when wins and set diffs are equal', () => {
    const data = createDefaultTournament();
    setupO1Teams(data);
    // Single game 3-way tie: each 1W 1L, each setDiff = 0
    // O1-A beats O1-B 21-10 (+11 / -11)
    // O1-B beats O1-C 21-18 (+3 / -3)
    // O1-C beats O1-A 21-19 (+2 / -2)
    // Totals: A = +9, C = -1, B = -8
    setMatchScores(data, 'O1-M1', [{ a: 21, b: 10 }]);
    setMatchScores(data, 'O1-M2', [{ a: 21, b: 18 }]);
    setMatchScores(data, 'O1-M3', [{ a: 21, b: 19 }]);

    const resolved = resolveTournament(data);
    const o1 = resolved.standingsByPool['O1'];

    expect(o1.rows.map((r) => r.slotId)).toEqual(['O1-A', 'O1-C', 'O1-B']);
    expect(o1.rows[0].ruleCode).toBe('POINT_DIFF');
    expect(o1.rows[0].pointDiff).toBe(9);
    expect(o1.rows[1].pointDiff).toBe(-1);
    expect(o1.rows[2].pointDiff).toBe(-8);

    // Bracket node O-SF1 sideA should show O1-A with POINT_DIFF badge
    const sf1 = resolved.matchesById['O-SF1'];
    expect(sf1.sideA.slotId).toBe('O1-A');
    expect(sf1.sideA.ruleCode).toBe('POINT_DIFF');
  });

  it('flags Rule 2-3 (5-point playoff needed) on exact 3-way tie and resolves once playoff is entered', () => {
    const data = createDefaultTournament();
    setupO1Teams(data);
    // Exact symmetry: all 21-18
    setMatchScores(data, 'O1-M1', [{ a: 21, b: 18 }]);
    setMatchScores(data, 'O1-M2', [{ a: 21, b: 18 }]);
    setMatchScores(data, 'O1-M3', [{ a: 21, b: 18 }]);

    const beforePlayoff = resolveTournament(data);
    const o1Before = beforePlayoff.standingsByPool['O1'];
    expect(o1Before.pendingPlayoffs.length).toBe(1);
    expect(o1Before.rows.every((r) => r.ruleCode === 'NEED_PLAYOFF_5PT')).toBe(true);
    expect(beforePlayoff.matchesById['O-SF1'].sideA.needsPlayoff).toBe(true);

    // Now enter 5-point playoff result: O1-C > O1-A > O1-B
    const tieKey = makeTieKey(['O1-A', 'O1-B', 'O1-C']);
    data.playoffs[`O1::${tieKey}`] = {
      poolId: 'O1',
      tieKey,
      orderedSlotIds: ['O1-C', 'O1-A', 'O1-B'],
      scoreNote: 'O1-C 5-2 O1-A, O1-A 5-3 O1-B',
    };

    const afterPlayoff = resolveTournament(data);
    const o1After = afterPlayoff.standingsByPool['O1'];
    expect(o1After.pendingPlayoffs.length).toBe(0);
    expect(o1After.rows.map((r) => r.slotId)).toEqual(['O1-C', 'O1-A', 'O1-B']);
    expect(o1After.rows[0].ruleCode).toBe('PLAYOFF_5PT');
    expect(afterPlayoff.matchesById['O-SF1'].sideA.slotId).toBe('O1-C');
    expect(afterPlayoff.matchesById['O-SF1'].sideA.ruleCode).toBe('PLAYOFF_5PT');
  });

  it('handles BO3 Finals G1/G2/G3 correctly (2-0 disables G3, 1-1 requires G3)', () => {
    const sweep = evaluateMatchOutcome(
      [
        { a: 21, b: 15 },
        { a: 21, b: 17 },
        { a: null, b: null },
      ],
      3
    );
    expect(sweep.isComplete).toBe(true);
    expect(sweep.winner).toBe('A');
    expect(sweep.game3NotNeeded).toBe(true);

    const split = evaluateMatchOutcome(
      [
        { a: 21, b: 15 },
        { a: 18, b: 21 },
        { a: null, b: null },
      ],
      3
    );
    expect(split.isComplete).toBe(false);
    expect(split.winner).toBeNull();
    expect(split.game3NotNeeded).toBe(false);

    const full = evaluateMatchOutcome(
      [
        { a: 21, b: 15 },
        { a: 18, b: 21 },
        { a: 19, b: 21 },
      ],
      3
    );
    expect(full.isComplete).toBe(true);
    expect(full.winner).toBe('B');
    expect(full.setsWonA).toBe(1);
    expect(full.setsWonB).toBe(2);
  });
});
