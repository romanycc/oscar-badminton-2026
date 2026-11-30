import { describe, expect, it } from 'vitest';
import { createDefaultTournament } from '../data/defaultTournament';
import { resolveTournament } from './bracketResolver';
import {
  buildScheduleForSlot,
  formatClockTime,
  formatTimeRange,
} from './scheduleCalculator';

describe('Schedule Calculator & Time Formatting', () => {
  it('formats clock times accurately across the 155-minute tournament', () => {
    expect(formatClockTime('09:00', 0)).toBe('09:00');
    expect(formatClockTime('09:00', 30)).toBe('09:30');
    expect(formatClockTime('09:00', 70)).toBe('10:10');
    expect(formatClockTime('09:00', 110)).toBe('10:50');
    expect(formatClockTime('09:00', 155)).toBe('11:35');
    expect(formatTimeRange('09:00', 40, 30)).toBe('09:40–10:10');
  });

  it('returns confirmed group matches and conditional knockout paths for O1-A', () => {
    const data = createDefaultTournament();
    data.slotAssignments['O1-A'] = 'team-o1';
    data.slotAssignments['O1-B'] = 'team-o2';
    data.slotAssignments['O1-C'] = 'team-o3';

    const resolved = resolveTournament(data);
    const items = buildScheduleForSlot('O1-A', data, resolved);

    // O1-A plays 2 confirmed group matches on Court B (O1-M1, O1-M3)
    const confirmed = items.filter((i) => i.status === 'confirmed');
    expect(confirmed.map((i) => i.matchId)).toEqual(['O1-M1', 'O1-M3']);
    expect(confirmed.every((i) => i.court === 'B')).toBe(true);

    // Plus conditional semifinals (O-SF1, O-SF2) and finals/3rd-place
    const conditional = items.filter((i) => i.status === 'conditional');
    expect(conditional.some((i) => i.matchId === 'O-SF1')).toBe(true);
    expect(conditional.some((i) => i.matchId === 'O-FINAL')).toBe(true);
  });

  it('upgrades semifinal to confirmed once O1 group completes and O1-A ranks #1', () => {
    const data = createDefaultTournament();
    data.slotAssignments['O1-A'] = 'team-o1';
    data.slotAssignments['O1-B'] = 'team-o2';
    data.slotAssignments['O1-C'] = 'team-o3';

    data.matches.find((m) => m.id === 'O1-M1')!.scores = [{ a: 21, b: 10 }];
    data.matches.find((m) => m.id === 'O1-M2')!.scores = [{ a: 21, b: 15 }];
    data.matches.find((m) => m.id === 'O1-M3')!.scores = [{ a: 12, b: 21 }];

    const resolved = resolveTournament(data);
    const items = buildScheduleForSlot('O1-A', data, resolved);

    const sf1 = items.find((i) => i.matchId === 'O-SF1');
    expect(sf1?.status).toBe('confirmed');
    expect(sf1?.court).toBe('B');
    expect(sf1?.timeRange).toBe('09:40–10:10');
  });

  it('schedules S1, S2, S3 strictly as within-group round-robin (2 group matches per team)', () => {
    const data = createDefaultTournament();
    const resolved = resolveTournament(data);

    const s1b = buildScheduleForSlot('S1-B', data, resolved).filter((i) => i.status === 'confirmed');
    const s2a = buildScheduleForSlot('S2-A', data, resolved).filter((i) => i.status === 'confirmed');
    const s3b = buildScheduleForSlot('S3-B', data, resolved).filter((i) => i.status === 'confirmed');

    expect(s1b.map((i) => i.matchId)).toEqual(['S1-M1', 'S1-M2']);
    expect(s2a.map((i) => i.matchId)).toEqual(['S2-M1', 'S2-M3']);
    expect(s2a.every((i) => i.court === 'A')).toBe(true);
    expect(s3b.map((i) => i.matchId)).toEqual(['S3-M1', 'S3-M2']);
    expect(s3b.every((i) => i.court === 'D')).toBe(true);
  });
});
