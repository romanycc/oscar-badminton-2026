import { useEffect, useMemo, useState } from 'react';
import {
  CourtId,
  Division,
  PlayoffResult,
  SetScore,
  TournamentData,
} from './types/tournament';
import { createDefaultTournament } from './data/defaultTournament';
import { resolveTournament } from './engine/bracketResolver';
import {
  clearLocalDraft,
  fetchPublishedTournament,
  loadLocalDraft,
  saveLocalDraft,
} from './services/storage';
import { Header, MainView, TimetableScope } from './components/Header';
import { TeamLookupBar } from './components/TeamLookupBar';
import { BracketTree } from './components/BracketTree';
import { StandingsView } from './components/StandingsView';
import { TimetableView } from './components/TimetableView';
import { RosterView } from './components/RosterView';
import { TeamScheduleDrawer } from './components/TeamScheduleDrawer';
import { ScoreModal } from './components/ScoreModal';
import { PlayoffModal } from './components/PlayoffModal';
import { AdminPanel } from './components/AdminPanel';

const THEME_STORAGE_KEY = 'oscar_badminton_2026_theme_v2';

function buildDemoScenario(): TournamentData {
  const demo = createDefaultTournament();
  const sampleNamesO = [
    '王俊傑 / 蘇冠宇',
    '謝明哲 / 賴思妤',
    '郭哲維 / 洪珮雯',
    '曾韋廷 / 廖芷涵',
    '彭彥博 / 盧怡君',
    '邱柏融 / 范姜寧',
    '戴子豪 / 江宛庭',
    '簡士軒 / 羅品妤',
    '葉承翰 / 詹佳樺',
  ];
  const sampleNamesS = [
    '林志明 / 陳大華',
    '張家豪 / 李佳穎',
    '黃建國 / 吳佩珊',
    '周柏翰 / 蔡宜君',
    '鄭宇軒 / 許雅婷',
    '劉冠廷 / 楊欣怡',
    '陳柏宇 / 林冠廷',
    '吳冠宏 / 蔡佩蓉',
  ];

  demo.teams = [
    ...sampleNamesO.map((name, i) => ({ id: `demo-o${i + 1}`, division: 'O' as const, name })),
    ...sampleNamesS.map((name, i) => ({ id: `demo-s${i + 1}`, division: 'S' as const, name })),
  ];

  const oSlots = ['O1-A', 'O1-B', 'O1-C', 'O2-A', 'O2-B', 'O2-C', 'O3-A', 'O3-B', 'O3-C'];
  oSlots.forEach((slotId, idx) => {
    demo.slotAssignments[slotId] = `demo-o${idx + 1}`;
  });
  const sSlots = ['S1-A', 'S1-B', 'S1-C', 'S1-D', 'S2-A', 'S2-B', 'S2-C', 'S2-D'];
  sSlots.forEach((slotId, idx) => {
    demo.slotAssignments[slotId] = `demo-s${idx + 1}`;
  });

  const setScore = (matchId: string, scores: SetScore[]) => {
    const m = demo.matches.find((x) => x.id === matchId);
    if (m) m.scores = scores;
  };

  // O1, O2, O3 (single game 15pt)
  setScore('O1-M1', [{ a: 15, b: 12 }]);
  setScore('O1-M2', [{ a: 15, b: 10 }]);
  setScore('O1-M3', [{ a: 15, b: 11 }]);

  setScore('O2-M1', [{ a: 15, b: 11 }]);
  setScore('O2-M2', [{ a: 15, b: 8 }]);
  setScore('O2-M3', [{ a: 15, b: 6 }]);

  setScore('O3-M1', [{ a: 15, b: 9 }]);
  setScore('O3-M2', [{ a: 13, b: 15 }]);
  setScore('O3-M3', [{ a: 15, b: 12 }]);

  setScore('O-SF1', [
    { a: 15, b: 11 },
    { a: 15, b: 9 },
    { a: null, b: null },
  ]);

  // S1, S2 (4-team round-robin, 6 matches each, single game 15pt)
  setScore('S1-M1', [{ a: 15, b: 10 }]);
  setScore('S1-M2', [{ a: 15, b: 12 }]);
  setScore('S1-M3', [{ a: 15, b: 11 }]);
  setScore('S1-M4', [{ a: 15, b: 13 }]);
  setScore('S1-M5', [{ a: 15, b: 9 }]);
  setScore('S1-M6', [{ a: 15, b: 14 }]);

  setScore('S2-M1', [{ a: 15, b: 11 }]);
  setScore('S2-M2', [{ a: 15, b: 10 }]);
  setScore('S2-M3', [{ a: 15, b: 12 }]);
  setScore('S2-M4', [{ a: 12, b: 15 }]);
  setScore('S2-M5', [{ a: 15, b: 8 }]);
  setScore('S2-M6', [{ a: 11, b: 15 }]);

  return demo;
}

export function App() {
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    return saved ? saved === 'dark' : false;
  });

  useEffect(() => {
    document.documentElement.classList.toggle('dark', isDark);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, isDark ? 'dark' : 'light');
    } catch {
      // ignore
    }
  }, [isDark]);

  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('admin') === '1';
  });

  const [data, setData] = useState<TournamentData>(() => {
    const draft = loadLocalDraft();
    return draft ?? createDefaultTournament();
  });
  const [hasUnsavedDraft, setHasUnsavedDraft] = useState<boolean>(() => Boolean(loadLocalDraft()));
  const [view, setView] = useState<MainView>('bracket');
  const [division, setDivision] = useState<Division>('O');
  const [timetableScope, setTimetableScope] = useState<TimetableScope>('O');
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);
  const [pickedTeamId, setPickedTeamId] = useState<string | null>(null);
  const [activeScoreMatchId, setActiveScoreMatchId] = useState<string | null>(null);
  const [playoffTarget, setPlayoffTarget] = useState<{
    poolId: string;
    tieKey: string;
    slotIds: string[];
  } | null>(null);

  useEffect(() => {
    const draft = loadLocalDraft();
    if (!draft) {
      fetchPublishedTournament().then((published) => {
        setData(published);
      });
    }
  }, []);

  const updateData = (updater: (prev: TournamentData) => TournamentData) => {
    setData((prev) => {
      const next = { ...updater(prev), updatedAt: new Date().toISOString() };
      saveLocalDraft(next);
      setHasUnsavedDraft(true);
      return next;
    });
  };

  const resolved = useMemo(() => resolveTournament(data), [data]);

  const handleAssignTeamToSlot = (teamId: string, targetSlotId: string) => {
    updateData((prev) => {
      const nextAssignments = { ...prev.slotAssignments };
      const prevSlot = Object.entries(nextAssignments).find(([, tid]) => tid === teamId)?.[0];
      const existingOccupant = nextAssignments[targetSlotId] ?? null;

      if (prevSlot) {
        nextAssignments[prevSlot] = existingOccupant;
      }
      nextAssignments[targetSlotId] = teamId;
      return { ...prev, slotAssignments: nextAssignments };
    });
    setPickedTeamId(null);
  };

  const handleSwapSlots = (fromSlotId: string, toSlotId: string) => {
    updateData((prev) => {
      const nextAssignments = { ...prev.slotAssignments };
      const temp = nextAssignments[fromSlotId] ?? null;
      nextAssignments[fromSlotId] = nextAssignments[toSlotId] ?? null;
      nextAssignments[toSlotId] = temp;
      return { ...prev, slotAssignments: nextAssignments };
    });
  };

  const handleClearSlot = (slotId: string) => {
    updateData((prev) => ({
      ...prev,
      slotAssignments: { ...prev.slotAssignments, [slotId]: null },
    }));
  };

  const handleRandomDraw = (div: Division) => {
    updateData((prev) => {
      const divSlots = prev.slots.filter((s) => s.division === div);
      const divTeams = [...prev.teams.filter((t) => t.division === div)];
      for (let i = divTeams.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [divTeams[i], divTeams[j]] = [divTeams[j], divTeams[i]];
      }
      const nextAssignments = { ...prev.slotAssignments };
      divSlots.forEach((slot, idx) => {
        nextAssignments[slot.id] = divTeams[idx]?.id ?? null;
      });
      return { ...prev, slotAssignments: nextAssignments };
    });
  };

  const handleClearDivisionSlots = (div: Division) => {
    updateData((prev) => {
      const nextAssignments = { ...prev.slotAssignments };
      prev.slots
        .filter((s) => s.division === div)
        .forEach((s) => {
          nextAssignments[s.id] = null;
        });
      return { ...prev, slotAssignments: nextAssignments };
    });
  };

  const handleSaveScore = (
    matchId: string,
    scores: SetScore[],
    court?: CourtId,
    bestOf?: 1 | 3
  ) => {
    updateData((prev) => ({
      ...prev,
      matches: prev.matches.map((m) =>
        m.id === matchId
          ? {
              ...m,
              scores,
              court: court ?? m.court,
              bestOf: bestOf ?? m.bestOf,
            }
          : m
      ),
    }));
  };

  const handleSavePlayoff = (result: PlayoffResult) => {
    const key = `${result.poolId}::${result.tieKey}`;
    updateData((prev) => ({
      ...prev,
      playoffs: { ...prev.playoffs, [key]: result },
    }));
  };

  const handleClearPlayoff = (poolId: string, tieKey: string) => {
    const key = `${poolId}::${tieKey}`;
    updateData((prev) => {
      const next = { ...prev.playoffs };
      delete next[key];
      return { ...prev, playoffs: next };
    });
  };

  const handleResetToPublished = async () => {
    clearLocalDraft();
    setHasUnsavedDraft(false);
    const published = await fetchPublishedTournament();
    setData(published);
  };

  const activeScoreMatch = activeScoreMatchId ? resolved.matchesById[activeScoreMatchId] ?? null : null;

  return (
    <div className="min-h-screen bg-slate-100 text-slate-900 dark:bg-[#0B0F17] dark:text-slate-100 pb-16 transition-colors">
      <Header
        data={data}
        view={view}
        onChangeView={setView}
        division={division}
        onChangeDivision={setDivision}
        timetableScope={timetableScope}
        onChangeTimetableScope={setTimetableScope}
        isAdmin={isAdmin}
        onToggleAdmin={() => {
          setIsAdmin((v) => !v);
          setPickedTeamId(null);
        }}
        hasUnsavedDraft={hasUnsavedDraft}
        isDark={isDark}
        onToggleTheme={() => setIsDark((v) => !v)}
      />

      <main className="mx-auto max-w-[1380px] px-4 py-5 sm:px-6 space-y-5">
        {isAdmin && (
          <AdminPanel
            data={data}
            activeDivision={division}
            pickedTeamId={pickedTeamId}
            onPickTeam={setPickedTeamId}
            onUpdateData={updateData}
            onRandomDraw={handleRandomDraw}
            onClearDivisionSlots={handleClearDivisionSlots}
            onLoadDemoScenario={() => updateData(() => buildDemoScenario())}
            onResetToPublished={handleResetToPublished}
          />
        )}

        <TeamLookupBar
          data={data}
          division={division}
          showAllDivisions={view === 'timetable' && timetableScope === 'ALL'}
          selectedSlotId={selectedSlotId}
          onSelectSlot={(sid) => {
            setSelectedSlotId(sid);
            if (sid) {
              const slot = data.slots.find((s) => s.id === sid);
              if (slot) setDivision(slot.division);
            }
          }}
        />

        {view === 'bracket' && (
          <BracketTree
            division={division}
            data={data}
            resolved={resolved}
            isAdmin={isAdmin}
            isDark={isDark}
            selectedSlotId={selectedSlotId}
            pickedTeamId={pickedTeamId}
            onSelectSlot={(sid) => setSelectedSlotId(sid)}
            onAssignTeamToSlot={handleAssignTeamToSlot}
            onSwapSlots={handleSwapSlots}
            onClearSlot={handleClearSlot}
            onOpenScoreModal={setActiveScoreMatchId}
            onOpenPlayoffModal={setPlayoffTarget}
          />
        )}

        {view === 'standings' && (
          <StandingsView
            resolved={resolved}
            division={division}
            selectedSlotId={selectedSlotId}
            isAdmin={isAdmin}
            onSelectSlot={(sid) => setSelectedSlotId(sid)}
            onOpenPlayoffModal={setPlayoffTarget}
          />
        )}

        {view === 'timetable' && (
          <TimetableView
            data={data}
            scope={timetableScope}
            resolved={resolved}
            selectedSlotId={selectedSlotId}
            isAdmin={isAdmin}
            onOpenScoreModal={setActiveScoreMatchId}
          />
        )}

        {view === 'roster' && (
          <RosterView
            data={data}
            division={division}
            selectedSlotId={selectedSlotId}
            onSelectSlot={(sid) => setSelectedSlotId(sid)}
          />
        )}
      </main>

      <TeamScheduleDrawer
        slotId={selectedSlotId}
        data={data}
        resolved={resolved}
        isAdmin={isAdmin}
        onClose={() => setSelectedSlotId(null)}
        onOpenScoreModal={setActiveScoreMatchId}
      />

      <ScoreModal
        resolvedMatch={activeScoreMatch}
        startTime={data.startTime}
        isAdmin={isAdmin}
        onClose={() => setActiveScoreMatchId(null)}
        onSave={handleSaveScore}
      />

      <PlayoffModal
        playoffTarget={playoffTarget}
        data={data}
        onClose={() => setPlayoffTarget(null)}
        onSave={handleSavePlayoff}
        onClear={handleClearPlayoff}
      />
    </div>
  );
}

export default App;
