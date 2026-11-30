import { describe, expect, it } from 'vitest';
import { createDefaultTournament } from '../data/defaultTournament';
import { resolveTournament } from './bracketResolver';
import { computePoolStandings, evaluateMatchOutcome, makeTieKey } from './tiebreaker';
import { MatchDefinition, TournamentData } from '../types/tournament';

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
    setMatchScores(data, 'O1-M1', [{ a: 21, b: 10 }]);
    setMatchScores(data, 'O1-M2', [{ a: 21, b: 15 }]);
    setMatchScores(data, 'O1-M3', [{ a: 12, b: 21 }]);

    const resolved = resolveTournament(data);
    const o1 = resolved.standingsByPool['O1'];

    expect(o1.isComplete).toBe(true);
    expect(o1.rows.map((r) => r.slotId)).toEqual(['O1-A', 'O1-B', 'O1-C']);
    expect(o1.rows[0].ruleCode).toBe('POINTS');
    expect(o1.rows[1].ruleCode).toBe('POINTS');
    expect(o1.rows[2].ruleCode).toBe('POINTS');

    expect(resolved.matchesById['O-SF1'].sideA.slotId).toBe('O1-A');
    expect(resolved.matchesById['O-SF1'].sideA.ruleCode).toBe('POINTS');
  });

  it('breaks a 2-team tie using Rule 1 (Head-to-Head)', () => {
    const data = createDefaultTournament();
    // 4-team synthetic pool where T2 & T3 tie at 1W and T3 beat T2 directly
    const syntheticMatches: MatchDefinition[] = [
      {
        id: 'M1',
        division: 'O',
        stage: 'group',
        groupLabel: 'G',
        poolId: 'G',
        title: 'M1',
        court: 'A',
        blockId: 'B1',
        startOffsetMin: 0,
        durationMin: 10,
        targetPoints: 21,
        bestOf: 1,
        sideA: { type: 'slot', slotId: 'T1', label: 'T1' },
        sideB: { type: 'slot', slotId: 'T2', label: 'T2' },
        scores: [{ a: 21, b: 10 }], // T1 beats T2
      },
      {
        id: 'M2',
        division: 'O',
        stage: 'group',
        groupLabel: 'G',
        poolId: 'G',
        title: 'M2',
        court: 'A',
        blockId: 'B1',
        startOffsetMin: 10,
        durationMin: 10,
        targetPoints: 21,
        bestOf: 1,
        sideA: { type: 'slot', slotId: 'T1', label: 'T1' },
        sideB: { type: 'slot', slotId: 'T3', label: 'T3' },
        scores: [{ a: 21, b: 12 }], // T1 beats T3 (T1 = 2W)
      },
      {
        id: 'M3',
        division: 'O',
        stage: 'group',
        groupLabel: 'G',
        poolId: 'G',
        title: 'M3',
        court: 'A',
        blockId: 'B1',
        startOffsetMin: 20,
        durationMin: 10,
        targetPoints: 21,
        bestOf: 1,
        sideA: { type: 'slot', slotId: 'T2', label: 'T2' },
        sideB: { type: 'slot', slotId: 'T3', label: 'T3' },
        scores: [{ a: 15, b: 21 }], // T3 beats T2
      },
      {
        id: 'M4',
        division: 'O',
        stage: 'group',
        groupLabel: 'G',
        poolId: 'G',
        title: 'M4',
        court: 'A',
        blockId: 'B1',
        startOffsetMin: 30,
        durationMin: 10,
        targetPoints: 21,
        bestOf: 1,
        sideA: { type: 'slot', slotId: 'T2', label: 'T2' },
        sideB: { type: 'slot', slotId: 'T4', label: 'T4' },
        scores: [{ a: 21, b: 5 }], // T2 beats T4 -> T2 & T3 both 1W, T2 has bigger point diff, BUT T3 beat T2 H2H!
      },
    ];

    const standings = computePoolStandings({
      poolId: 'G',
      division: 'O',
      title: 'Test Pool',
      slotIds: ['T1', 'T2', 'T3', 'T4'],
      matches: syntheticMatches,
      teams: [],
      slotAssignments: {},
      config: data.config,
      playoffs: {},
    });

    expect(standings.rows[0].slotId).toBe('T1');
    expect(standings.rows[1].slotId).toBe('T3');
    expect(standings.rows[1].ruleCode).toBe('H2H');
    expect(standings.rows[2].slotId).toBe('T2');
    expect(standings.rows[2].ruleCode).toBe('H2H');
  });

  it('breaks a 3-team tie by Rule 2-1 (Set Diff) when multi-set games produce different set diffs', () => {
    const data = createDefaultTournament();
    setupO1Teams(data);
    data.matches
      .filter((m) => m.poolId === 'O1')
      .forEach((m) => {
        m.bestOf = 3;
      });

    setMatchScores(data, 'O1-M1', [
      { a: 21, b: 10 },
      { a: 21, b: 12 },
    ]);
    setMatchScores(data, 'O1-M2', [
      { a: 21, b: 18 },
      { a: 15, b: 21 },
      { a: 21, b: 19 },
    ]);
    setMatchScores(data, 'O1-M3', [
      { a: 21, b: 19 },
      { a: 18, b: 21 },
      { a: 21, b: 18 },
    ]);

    const resolved = resolveTournament(data);
    const o1 = resolved.standingsByPool['O1'];

    expect(o1.rows.map((r) => r.slotId)).toEqual(['O1-A', 'O1-C', 'O1-B']);
    expect(o1.rows[0].ruleCode).toBe('SET_DIFF');
    expect(o1.rows[1].ruleCode).toBe('SET_DIFF');
    expect(o1.rows[2].ruleCode).toBe('SET_DIFF');
  });

  it('breaks a 3-team tie by Rule 2-2 (Point Diff) when wins and set diffs are equal', () => {
    const data = createDefaultTournament();
    setupO1Teams(data);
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

    const sf1 = resolved.matchesById['O-SF1'];
    expect(sf1.sideA.slotId).toBe('O1-A');
    expect(sf1.sideA.ruleCode).toBe('POINT_DIFF');
  });

  it('flags Rule 2-3 (5-point playoff needed) on exact 3-way tie and resolves once playoff is entered', () => {
    const data = createDefaultTournament();
    setupO1Teams(data);
    setMatchScores(data, 'O1-M1', [{ a: 21, b: 18 }]);
    setMatchScores(data, 'O1-M2', [{ a: 21, b: 18 }]);
    setMatchScores(data, 'O1-M3', [{ a: 21, b: 18 }]);

    const beforePlayoff = resolveTournament(data);
    const o1Before = beforePlayoff.standingsByPool['O1'];
    expect(o1Before.pendingPlayoffs.length).toBe(1);
    expect(o1Before.rows.every((r) => r.ruleCode === 'NEED_PLAYOFF_5PT')).toBe(true);
    expect(beforePlayoff.matchesById['O-SF1'].sideA.needsPlayoff).toBe(true);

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

  it('advances S1 #1, S2 #1, S3 #1 directly and best 1 of remaining 6 to S-group semifinals', () => {
    const data = createDefaultTournament();
    const sSlots = ['S1-A', 'S1-B', 'S1-C', 'S2-A', 'S2-B', 'S2-C', 'S3-A', 'S3-B', 'S3-C'];
    sSlots.forEach((sid, i) => {
      data.slotAssignments[sid] = `team-s${i + 1}`;
    });

    // S1 (within-group round-robin): S1-A (2W, +8), S1-B (1W, +5), S1-C (0W, -13)
    setMatchScores(data, 'S1-M1', [{ a: 21, b: 19 }]); // S1-A > S1-B (+2/-2)
    setMatchScores(data, 'S1-M2', [{ a: 21, b: 14 }]); // S1-B > S1-C (+7/-7) -> S1-B = +5
    setMatchScores(data, 'S1-M3', [{ a: 15, b: 21 }]); // S1-C < S1-A (-6/+6) -> S1-A = +8

    // S2 (within-group round-robin): S2-A (2W, +15), S2-B (1W, +9), S2-C (0W, -24)
    setMatchScores(data, 'S2-M1', [{ a: 21, b: 18 }]); // S2-A > S2-B (+3/-3)
    setMatchScores(data, 'S2-M2', [{ a: 21, b: 9 }]);  // S2-B > S2-C (+12/-12) -> S2-B = +9
    setMatchScores(data, 'S2-M3', [{ a: 9, b: 21 }]);  // S2-C < S2-A (-12/+12) -> S2-A = +15

    // S3 (within-group 3-way tie!): S3-A (+10), S3-B (-4), S3-C (-6) -> S3-A wins by point diff
    setMatchScores(data, 'S3-M1', [{ a: 21, b: 10 }]); // S3-A > S3-B (+11/-11)
    setMatchScores(data, 'S3-M2', [{ a: 21, b: 14 }]); // S3-B > S3-C (+7/-7) -> S3-B = -4
    setMatchScores(data, 'S3-M3', [{ a: 21, b: 20 }]); // S3-C > S3-A (+1/-1) -> S3-A = +10, S3-C = -6

    const resolved = resolveTournament(data);

    // Direct 3 qualifiers: S1-A, S2-A, S3-A
    expect(resolved.sDirectQualifiers.map((q) => q.row?.slotId)).toEqual([
      'S1-A',
      'S2-A',
      'S3-A',
    ]);

    // Remaining 6 pool excludes S1-A, S2-A, S3-A
    const wc = resolved.standingsByPool['S_WILDCARD'];
    expect(wc.rows.length).toBe(6);
    expect(wc.rows.some((r) => ['S1-A', 'S2-A', 'S3-A'].includes(r.slotId))).toBe(false);
    // S2-B (1W, +9) beats S1-B (1W, +5), S3-B (1W, -4), S3-C (1W, -6) for the #1 wildcard spot!
    expect(wc.rows[0].slotId).toBe('S2-B');

    // Same-group avoidance pairing:
    // S2 produced 2 qualifiers (S2-A #1, S2-B wildcard).
    // Compare the other two groups' #1 teams: S1-A (2W, +8) is stronger than S3-A (1W, +10).
    // Therefore:
    //   S-SF1: S2-A (double group #1) vs S3-A (weaker other group #1)
    //   S-SF2: S2-B (double group wildcard) vs S1-A (stronger other group #1)
    const pairing = resolved.standingsByPool['S_PAIRING'];
    expect(pairing.isComplete).toBe(true);
    expect(pairing.rows.map((r) => r.slotId)).toEqual(['S2-A', 'S3-A', 'S2-B', 'S1-A']);

    // Semifinals populated automatically without same-group clash
    expect(resolved.matchesById['S-SF1'].sideA.slotId).toBe('S2-A');
    expect(resolved.matchesById['S-SF1'].sideB.slotId).toBe('S3-A');
    expect(resolved.matchesById['S-SF2'].sideA.slotId).toBe('S2-B');
    expect(resolved.matchesById['S-SF2'].sideB.slotId).toBe('S1-A');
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
