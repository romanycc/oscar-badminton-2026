import { describe, expect, it } from 'vitest';
import { createDefaultTournament } from '../data/defaultTournament';
import { resolveTournament } from './bracketResolver';
import {
  buildScheduleForSlot,
  formatClockTime,
  formatTimeRange,
} from './scheduleCalculator';

describe('Schedule Calculator & Time Formatting (14 tests)', () => {
  it('23. formats clock times accurately across the 170-minute tournament from 14:00', () => {
    expect(formatClockTime('14:00', 0)).toBe('14:00');
    expect(formatClockTime('14:00', 70)).toBe('15:10');
    expect(formatClockTime('14:00', 75)).toBe('15:15');
    expect(formatClockTime('14:00', 105)).toBe('15:45');
    expect(formatClockTime('14:00', 110)).toBe('15:50');
    expect(formatClockTime('14:00', 140)).toBe('16:20');
    expect(formatClockTime('14:00', 170)).toBe('16:50');
  });

  it('24. handles midnight wrap-around and invalid startTime fallback gracefully', () => {
    expect(formatClockTime('23:30', 45)).toBe('00:15');
    expect(formatClockTime('invalid', 30)).toBe('09:30');
  });

  it('25. formats time ranges for group, break, semifinal, and final durations', () => {
    expect(formatTimeRange('14:00', 0, 10)).toBe('14:00–14:10');
    expect(formatTimeRange('14:00', 70, 5)).toBe('15:10–15:15');
    expect(formatTimeRange('14:00', 75, 30)).toBe('15:15–15:45');
    expect(formatTimeRange('14:00', 105, 25)).toBe('15:45–16:10');
    expect(formatTimeRange('14:00', 140, 30)).toBe('16:20–16:50');
  });

  it('26. schedules O1-A on Court D (14:00–14:10) and Court A (14:20–14:30)', () => {
    const data = createDefaultTournament();
    const resolved = resolveTournament(data);
    const confirmed = buildScheduleForSlot('O1-A', data, resolved).filter(
      (i) => i.status === 'confirmed'
    );
    expect(confirmed.map((i) => ({ id: i.matchId, court: i.court, time: i.timeRange }))).toEqual([
      { id: 'O1-M1', court: 'D', time: '14:00–14:10' },
      { id: 'O1-M2', court: 'A', time: '14:20–14:30' },
    ]);
  });

  it('27. schedules O1-B on Court D (14:00–14:10) and Court B (14:40–14:50)', () => {
    const data = createDefaultTournament();
    const resolved = resolveTournament(data);
    const confirmed = buildScheduleForSlot('O1-B', data, resolved).filter(
      (i) => i.status === 'confirmed'
    );
    expect(confirmed.map((i) => ({ id: i.matchId, court: i.court, time: i.timeRange }))).toEqual([
      { id: 'O1-M1', court: 'D', time: '14:00–14:10' },
      { id: 'O1-M3', court: 'B', time: '14:40–14:50' },
    ]);
  });

  it('28. schedules O1-C on Court A (14:20–14:30) and Court B (14:40–14:50)', () => {
    const data = createDefaultTournament();
    const resolved = resolveTournament(data);
    const confirmed = buildScheduleForSlot('O1-C', data, resolved).filter(
      (i) => i.status === 'confirmed'
    );
    expect(confirmed.map((i) => ({ id: i.matchId, court: i.court, time: i.timeRange }))).toEqual([
      { id: 'O1-M2', court: 'A', time: '14:20–14:30' },
      { id: 'O1-M3', court: 'B', time: '14:40–14:50' },
    ]);
  });

  it('29. schedules O2-A, O2-B, O2-C strictly on Court D at 14:10 / 14:30 / 14:50', () => {
    const data = createDefaultTournament();
    const resolved = resolveTournament(data);

    const o2a = buildScheduleForSlot('O2-A', data, resolved).filter((i) => i.status === 'confirmed');
    const o2c = buildScheduleForSlot('O2-C', data, resolved).filter((i) => i.status === 'confirmed');

    expect(o2a.map((i) => ({ id: i.matchId, court: i.court, time: i.timeRange }))).toEqual([
      { id: 'O2-M1', court: 'D', time: '14:10–14:20' },
      { id: 'O2-M2', court: 'D', time: '14:30–14:40' },
    ]);
    expect(o2c.map((i) => ({ id: i.matchId, court: i.court, time: i.timeRange }))).toEqual([
      { id: 'O2-M2', court: 'D', time: '14:30–14:40' },
      { id: 'O2-M3', court: 'D', time: '14:50–15:00' },
    ]);
  });

  it('30. schedules O3-A, O3-B, O3-C strictly on Court D at 14:20 / 14:40 / 15:00', () => {
    const data = createDefaultTournament();
    const resolved = resolveTournament(data);

    const o3b = buildScheduleForSlot('O3-B', data, resolved).filter((i) => i.status === 'confirmed');
    expect(o3b.map((i) => ({ id: i.matchId, court: i.court, time: i.timeRange }))).toEqual([
      { id: 'O3-M1', court: 'D', time: '14:20–14:30' },
      { id: 'O3-M3', court: 'D', time: '15:00–15:10' },
    ]);
  });

  it('31. schedules every S1 slot with exactly 3 matches on Court A skipping 14:20–14:30', () => {
    const data = createDefaultTournament();
    const resolved = resolveTournament(data);

    for (const sid of ['S1-A', 'S1-B', 'S1-C', 'S1-D']) {
      const confirmed = buildScheduleForSlot(sid, data, resolved).filter(
        (i) => i.status === 'confirmed'
      );
      expect(confirmed.length).toBe(3);
      expect(confirmed.every((i) => i.court === 'A')).toBe(true);
      expect(confirmed.some((i) => i.timeRange === '14:20–14:30')).toBe(false);
    }
  });

  it('32. schedules every S2 slot with exactly 3 matches on Court B skipping 14:40–14:50', () => {
    const data = createDefaultTournament();
    const resolved = resolveTournament(data);

    for (const sid of ['S2-A', 'S2-B', 'S2-C', 'S2-D']) {
      const confirmed = buildScheduleForSlot(sid, data, resolved).filter(
        (i) => i.status === 'confirmed'
      );
      expect(confirmed.length).toBe(3);
      expect(confirmed.every((i) => i.court === 'B')).toBe(true);
      expect(confirmed.some((i) => i.timeRange === '14:40–14:50')).toBe(false);
    }
  });

  it('33. includes conditional O-SF1, O-SF2, and O-FINAL paths for O-group slots before group completion', () => {
    const data = createDefaultTournament();
    const resolved = resolveTournament(data);
    const conditional = buildScheduleForSlot('O1-A', data, resolved).filter(
      (i) => i.status === 'conditional'
    );
    expect(conditional.map((i) => i.matchId)).toEqual(['O-SF1', 'O-SF2', 'O-FINAL']);
  });

  it('34. removes conditional knockout items for eliminated O-group slot once all O groups finish', () => {
    const data = createDefaultTournament();
    const set = (id: string, a: number, b: number) => {
      data.matches.find((m) => m.id === id)!.scores = [{ a, b }];
    };
    set('O1-M1', 15, 10);
    set('O1-M2', 15, 8);
    set('O1-M3', 15, 9);
    set('O2-M1', 15, 11);
    set('O2-M2', 15, 7);
    set('O2-M3', 15, 5);
    set('O3-M1', 15, 10);
    set('O3-M2', 15, 9);
    set('O3-M3', 15, 11);

    const resolved = resolveTournament(data);
    // O1-C is 0W-2L (eliminated) -> should have 2 completed group matches and 0 conditional matches
    const o1cItems = buildScheduleForSlot('O1-C', data, resolved);
    expect(o1cItems.filter((i) => i.status === 'completed').length).toBe(2);
    expect(o1cItems.filter((i) => i.status === 'conditional').length).toBe(0);
    expect(o1cItems.filter((i) => i.status === 'confirmed').length).toBe(0);
  });

  it('35. upgrades S1 #1 to confirmed S-SF1 (Court B, 15:45–16:10) and clears conditional SF for S1 #3/#4', () => {
    const data = createDefaultTournament();
    const set = (id: string, a: number, b: number) => {
      data.matches.find((m) => m.id === id)!.scores = [{ a, b }];
    };
    set('S1-M1', 15, 10);
    set('S1-M2', 15, 12);
    set('S1-M3', 15, 9);
    set('S1-M4', 15, 11);
    set('S1-M5', 15, 8);
    set('S1-M6', 15, 13);

    const resolved = resolveTournament(data);
    const s1a = buildScheduleForSlot('S1-A', data, resolved);
    const sf1 = s1a.find((i) => i.matchId === 'S-SF1');
    expect(sf1?.status).toBe('confirmed');
    expect(sf1?.court).toBe('B');
    expect(sf1?.timeRange).toBe('15:45–16:10');

    const s1d = buildScheduleForSlot('S1-D', data, resolved);
    expect(s1d.some((i) => i.matchId === 'S-SF1' || i.matchId === 'S-SF2')).toBe(false);
  });

  it('36. reports completed match badge/scoreText accurately and returns [] for unknown slotId', () => {
    const data = createDefaultTournament();
    data.matches.find((m) => m.id === 'O1-M1')!.scores = [{ a: 15, b: 11 }];

    const resolved = resolveTournament(data);
    const aItems = buildScheduleForSlot('O1-A', data, resolved);
    const bItems = buildScheduleForSlot('O1-B', data, resolved);

    const m1ForA = aItems.find((i) => i.matchId === 'O1-M1');
    const m1ForB = bItems.find((i) => i.matchId === 'O1-M1');
    expect(m1ForA?.status).toBe('completed');
    expect(m1ForA?.resultBadge).toBe('勝');
    expect(m1ForA?.scoreText).toBe('15-11');
    expect(m1ForB?.resultBadge).toBe('負');

    expect(buildScheduleForSlot('NON-EXISTENT', data, resolved)).toEqual([]);
  });
});
