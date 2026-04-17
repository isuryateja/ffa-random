import {
  useDeferredValue,
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import { CIV_LABELS, getAvailableCivs } from './constants/civs';
import type { Civilization, PlayerEntry, SessionState } from './types/session';
import { formatResults } from './utils/formatResults';
import { clearAssignments, randomizeAssignments } from './utils/randomize';
import { createInitialSession, loadSessionState, saveSessionState } from './utils/storage';
import { validateSession } from './utils/validation';

type Screen = 'landing' | 'builder' | 'results';
type ToastTone = 'success' | 'warning' | 'error';

const DEMO_PLAYERS = [
  { name: 'Surya', selectedCivs: ['Japanese', 'Rus', 'English'] },
  { name: 'Ravi', selectedCivs: ['Mongols', 'Ottomans', 'French'] },
  {
    name: 'Kiran',
    selectedCivs: ['Byzantines', 'Delhi Sultanate', 'Abbasid Dynasty'],
  },
];

const MAX_PLAYERS = 12;

function createPlayer(name = '', selectedCivs: Civilization[] = []): PlayerEntry {
  return {
    id: crypto.randomUUID(),
    name,
    selectedCivs,
  };
}

function inferInitialScreen(session: SessionState): Screen {
  if (session.players.some((player) => player.assignedCiv)) {
    return 'results';
  }

  const hasWorkInProgress = session.players.some(
    (player) => player.name.trim() || player.selectedCivs.length > 0,
  );

  return hasWorkInProgress || session.sessionName ? 'builder' : 'landing';
}

function getRevealIds(session: SessionState) {
  return session.settings.revealMode === 'all-at-once'
    ? session.players.map((player) => player.id)
    : [];
}

function App() {
  const [session, setSession] = useState<SessionState>(() => loadSessionState());
  const [screen, setScreen] = useState<Screen>(() => inferInitialScreen(loadSessionState()));
  const [targetPlayers, setTargetPlayers] = useState(() =>
    String(Math.max(2, loadSessionState().players.length)),
  );
  const [revealedIds, setRevealedIds] = useState<string[]>([]);
  const [toast, setToast] = useState<{ message: string; tone: ToastTone } | null>(null);

  const civPool = getAvailableCivs(session.settings.includeDlcVariants);
  const globallyTakenCivs = new Set(
    session.settings.allowDuplicateCivsAcrossPlayers
      ? []
      : session.players.flatMap((player) => player.selectedCivs),
  );
  const validation = validateSession(session);

  useEffect(() => {
    saveSessionState(session);
  }, [session]);

  useEffect(() => {
    if (!toast) {
      return undefined;
    }

    const timeoutId = window.setTimeout(() => setToast(null), 2400);
    return () => window.clearTimeout(timeoutId);
  }, [toast]);

  function showToast(message: string, tone: ToastTone = 'success') {
    setToast({ message, tone });
  }

  function startNewSession() {
    const fresh = createInitialSession();
    setSession(fresh);
    setTargetPlayers('2');
    setRevealedIds([]);
    setScreen('builder');
    showToast('Fresh council chamber opened.');
  }

  function loadDemoSession() {
    setSession({
      sessionName: 'Friday Night FFA',
      players: DEMO_PLAYERS.map((player) => createPlayer(player.name, player.selectedCivs)),
      settings: {
        includeDlcVariants: true,
        allowDuplicateCivsAcrossPlayers: true,
        revealMode: 'one-by-one',
      },
    });
    setTargetPlayers(String(DEMO_PLAYERS.length));
    setRevealedIds([]);
    setScreen('builder');
    showToast('Demo war council loaded.');
  }

  function updateSession(updater: (current: SessionState) => SessionState) {
    setSession((current) => updater(current));
  }

  function updatePlayer(playerId: string, updater: (player: PlayerEntry) => PlayerEntry) {
    updateSession((current) => ({
      ...current,
      players: current.players.map((player) =>
        player.id === playerId ? updater(player) : player,
      ),
    }));
  }

  function addPlayer() {
    if (session.players.length >= MAX_PLAYERS) {
      showToast('The table is full at 12 players.', 'warning');
      return;
    }

    updateSession((current) => ({
      ...current,
      players: [...current.players, createPlayer()],
    }));
    setTargetPlayers(String(Math.max(2, session.players.length + 1)));
  }

  function removePlayer(playerId: string) {
    updateSession((current) => {
      const nextPlayers = current.players.filter((player) => player.id !== playerId);

      return {
        ...current,
        players: nextPlayers.length > 0 ? nextPlayers : [createPlayer()],
      };
    });
  }

  function syncPlayerCount() {
    const desired = Number(targetPlayers);

    if (!Number.isInteger(desired) || desired < 2 || desired > MAX_PLAYERS) {
      showToast('Choose a player count between 2 and 12.', 'warning');
      return;
    }

    updateSession((current) => {
      const players = [...current.players];

      while (players.length < desired) {
        players.push(createPlayer());
      }

      while (players.length > desired) {
        players.pop();
      }

      return { ...current, players };
    });
  }

  function handleRandomize() {
    const nextValidation = validateSession(session);

    if (nextValidation.errors.length > 0) {
      showToast(nextValidation.errors[0], 'error');
      return;
    }

    const randomized = randomizeAssignments(session);
    setSession(randomized);
    setRevealedIds(getRevealIds(randomized));
    setScreen('results');
    showToast('The banners have been drawn.');
  }

  function handleReroll() {
    const rerolled = randomizeAssignments(clearAssignments(session));
    setSession(rerolled);
    setRevealedIds(getRevealIds(rerolled));
    setScreen('results');
    showToast('A fresh draw is underway.');
  }

  function handleClearResults() {
    setSession((current) => clearAssignments(current));
    setRevealedIds([]);
    setScreen('builder');
    showToast('Results cleared. Picks remain intact.');
  }

  function handleResetSession() {
    const fresh = createInitialSession();
    setSession(fresh);
    setTargetPlayers('2');
    setRevealedIds([]);
    setScreen('landing');
    showToast('Session reset.');
  }

  function handleCopy(mode: 'concise' | 'verbose') {
    const text = formatResults(session, mode);

    navigator.clipboard
      .writeText(text)
      .then(() => showToast(`Copied ${mode} results.`))
      .catch(() => showToast('Copy failed. Try again.', 'error'));
  }

  function revealAll() {
    setRevealedIds(session.players.map((player) => player.id));
  }

  function revealNext() {
    const hiddenPlayer = session.players.find((player) => !revealedIds.includes(player.id));

    if (!hiddenPlayer) {
      return;
    }

    setRevealedIds((current) => [...current, hiddenPlayer.id]);
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,_rgba(196,164,95,0.16),_transparent_42%),linear-gradient(180deg,_#130f0a_0%,_#0b0907_58%,_#090806_100%)] text-stone-100">
      <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-4 py-6 sm:px-6 lg:px-8">
        <header className="mb-6 rounded-[2rem] border border-amber-200/15 bg-black/25 px-5 py-4 shadow-[0_30px_80px_rgba(0,0,0,0.35)] backdrop-blur">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-200/70">
                AoE4 FFA Random Civ Picker
              </p>
              <h1 className="mt-2 font-[Georgia] text-3xl font-bold tracking-[0.03em] text-amber-50 sm:text-4xl">
                FFA Random Civ Mode
              </h1>
              <p className="mt-2 max-w-2xl text-sm text-stone-300 sm:text-base">
                Pick 3 civs. Fate picks 1. Built for private custom-lobby chaos,
                without forcing anyone into a completely blind roll.
              </p>
            </div>
            <div className="rounded-[1.5rem] border border-amber-300/20 bg-amber-50/8 px-4 py-3 text-sm text-amber-50/90">
              <p className="font-semibold text-amber-100">Session Snapshot</p>
              <p>{session.players.length} players on the slate</p>
              <p>{session.randomizedAt ? 'Assignments ready' : 'Awaiting the draw'}</p>
            </div>
          </div>
        </header>

        {screen === 'landing' && (
          <LandingScreen
            canResume={
              session.players.some(
                (player) => player.name.trim() || player.selectedCivs.length > 0,
              ) || Boolean(session.sessionName)
            }
            onDemo={loadDemoSession}
            onResume={() => {
              setRevealedIds(getRevealIds(session));
              setScreen(inferInitialScreen(session));
            }}
            onStart={startNewSession}
          />
        )}

        {screen === 'builder' && (
          <main className="grid gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
            <aside className="space-y-5 rounded-[2rem] border border-amber-200/10 bg-stone-950/65 p-5 shadow-[0_24px_60px_rgba(0,0,0,0.28)]">
              <section className="rounded-[1.5rem] border border-amber-300/15 bg-gradient-to-b from-amber-100/12 to-transparent p-4">
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-amber-200/70">
                  Rules
                </p>
                <ul className="mt-3 space-y-2 text-sm text-stone-200/90">
                  <li>Each player selects exactly 3 civilizations.</li>
                  <li>No duplicate civs within a single player's pool.</li>
                  <li>One civ is randomly assigned from those 3 choices.</li>
                  <li>Assigned civ is final unless the group manually rerolls.</li>
                </ul>
              </section>

              <section className="rounded-[1.5rem] border border-amber-200/10 bg-black/20 p-4">
                <label className="mb-2 block text-sm font-semibold text-amber-50">
                  Session Name
                </label>
                <input
                  value={session.sessionName}
                  onChange={(event) =>
                    updateSession((current) => ({
                      ...current,
                      sessionName: event.target.value,
                    }))
                  }
                  placeholder="Friday Night FFA"
                  className="field"
                />

                <label className="mb-2 mt-4 block text-sm font-semibold text-amber-50">
                  Number of Players
                </label>
                <div className="flex gap-2">
                  <input
                    value={targetPlayers}
                    onChange={(event) => setTargetPlayers(event.target.value)}
                    inputMode="numeric"
                    className="field"
                    aria-label="Desired player count"
                  />
                  <button className="secondary-button whitespace-nowrap" onClick={syncPlayerCount}>
                    Match Count
                  </button>
                </div>
                <p className="mt-2 text-xs text-stone-400">
                  Helper only. Keeps the board tidy for 2 to 12 players.
                </p>
              </section>

              <SessionSettingsPanel
                session={session}
                onUpdate={setSession}
                showToast={showToast}
              />

              {(validation.errors.length > 0 || validation.warnings.length > 0) && (
                <section className="rounded-[1.5rem] border border-rose-300/20 bg-rose-950/25 p-4">
                  <p className="text-sm font-semibold text-rose-200">Validation</p>
                  <div className="mt-3 space-y-2 text-sm text-rose-100/90">
                    {validation.errors.map((error, index) => (
                      <p key={`${error}-${index}`}>{error}</p>
                    ))}
                    {validation.warnings.map((warning, index) => (
                      <p key={`${warning}-${index}`} className="text-amber-100/90">
                        {warning}
                      </p>
                    ))}
                  </div>
                </section>
              )}
            </aside>

            <section className="space-y-5">
              <div className="flex flex-col gap-3 rounded-[2rem] border border-amber-200/10 bg-stone-950/55 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.3em] text-amber-200/70">
                    War Council
                  </p>
                  <p className="mt-2 text-sm text-stone-300">
                    Add between 2 and 12 players, then give each one a safe 3-civ pool.
                  </p>
                </div>
                <button className="primary-button" onClick={addPlayer}>
                  Add Player
                </button>
              </div>

              <div className="grid gap-4 xl:grid-cols-2">
                {session.players.map((player, index) => (
                  <PlayerCard
                    key={player.id}
                    allowDuplicateCivsAcrossPlayers={
                      session.settings.allowDuplicateCivsAcrossPlayers
                    }
                    civPool={civPool}
                    globallyTakenCivs={globallyTakenCivs}
                    index={index}
                    onRemove={removePlayer}
                    onUpdate={updatePlayer}
                    player={player}
                  />
                ))}
              </div>

              <div className="flex flex-wrap gap-3 rounded-[2rem] border border-amber-200/10 bg-black/20 p-5">
                <button className="primary-button" onClick={handleRandomize}>
                  Randomize Assignments
                </button>
                <button className="secondary-button" onClick={loadDemoSession}>
                  Load Example
                </button>
                <button className="secondary-button" onClick={handleClearResults}>
                  Clear Results Only
                </button>
                <button className="danger-button" onClick={handleResetSession}>
                  Reset Entire Session
                </button>
              </div>
            </section>
          </main>
        )}

        {screen === 'results' && (
          <ResultsView
            onBackToEdit={() => {
              setRevealedIds([]);
              setScreen('builder');
            }}
            onClearResults={handleClearResults}
            onCopy={handleCopy}
            onRevealAll={revealAll}
            onRevealNext={revealNext}
            onReroll={handleReroll}
            revealedIds={revealedIds}
            session={session}
          />
        )}

        {toast && <Toast message={toast.message} tone={toast.tone} />}
      </div>
    </div>
  );
}

interface LandingScreenProps {
  canResume: boolean;
  onStart: () => void;
  onDemo: () => void;
  onResume: () => void;
}

function LandingScreen({ canResume, onStart, onDemo, onResume }: LandingScreenProps) {
  return (
    <main className="grid flex-1 gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
      <section className="rounded-[2rem] border border-amber-100/10 bg-[linear-gradient(160deg,rgba(245,222,179,0.12),rgba(34,24,14,0.1)_45%,rgba(0,0,0,0.18))] p-6 shadow-[0_28px_90px_rgba(0,0,0,0.32)] sm:p-8">
        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-200/65">
          Private Lobby Tool
        </p>
        <h2 className="mt-4 max-w-xl font-[Georgia] text-4xl leading-tight text-amber-50 sm:text-5xl">
          Pick 3 civs. Fate picks 1.
        </h2>
        <p className="mt-5 max-w-2xl text-base leading-7 text-stone-200/90">
          This is a lightweight party tool for Age of Empires IV free-for-all groups.
          Everyone curates a small pool they can actually play, then the app makes the
          final call with a little ceremony.
        </p>

        <div className="mt-8 grid gap-4 md:grid-cols-3">
          <RuleCard
            body="Each player enters their name and chooses exactly 3 civs."
            number="01"
            title="Build The Pool"
          />
          <RuleCard
            body="No duplicate civ inside a player. Optional global duplicate lock too."
            number="02"
            title="Seal The Picks"
          />
          <RuleCard
            body="The app randomly assigns 1 civ from each player's own 3 choices."
            number="03"
            title="Draw The Banner"
          />
        </div>

        <div className="mt-8 flex flex-wrap gap-3">
          <button className="primary-button" onClick={onStart}>
            Start New Session
          </button>
          <button className="secondary-button" onClick={onDemo}>
            Demo Session
          </button>
          {canResume && (
            <button className="secondary-button" onClick={onResume}>
              Resume Current Session
            </button>
          )}
        </div>
      </section>

      <aside className="rounded-[2rem] border border-amber-200/10 bg-stone-950/65 p-6">
        <p className="text-xs font-semibold uppercase tracking-[0.3em] text-amber-200/70">
          Setup Notes
        </p>
        <div className="mt-5 space-y-4 text-sm leading-6 text-stone-300">
          <p>Recommended group size: 2 to 12 players.</p>
          <p>Assignments stay local in the browser for v1. No login, no backend, no syncing.</p>
          <p>Assigned civ is final unless your group agrees to reroll the entire session.</p>
          <p>Copy results instantly when the draw is done and drop them into chat or Discord.</p>
        </div>
      </aside>
    </main>
  );
}

interface RuleCardProps {
  number: string;
  title: string;
  body: string;
}

function RuleCard({ number, title, body }: RuleCardProps) {
  return (
    <div className="rounded-[1.5rem] border border-amber-200/10 bg-black/20 p-4">
      <p className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-300/70">
        {number}
      </p>
      <h3 className="mt-3 font-[Georgia] text-xl text-amber-50">{title}</h3>
      <p className="mt-2 text-sm leading-6 text-stone-300">{body}</p>
    </div>
  );
}

interface SessionSettingsPanelProps {
  session: SessionState;
  onUpdate: Dispatch<SetStateAction<SessionState>>;
  showToast: (message: string, tone?: ToastTone) => void;
}

function SessionSettingsPanel({
  session,
  onUpdate,
  showToast,
}: SessionSettingsPanelProps) {
  function updateSettings<T extends keyof SessionState['settings']>(
    key: T,
    value: SessionState['settings'][T],
  ) {
    onUpdate((current) => ({
      ...current,
      settings: {
        ...current.settings,
        [key]: value,
      },
    }));

    if (key === 'allowDuplicateCivsAcrossPlayers' && value === false) {
      showToast(
        'Cross-player duplicates are now locked. Existing picks stay untouched.',
        'warning',
      );
    }
  }

  return (
    <section className="rounded-[1.5rem] border border-amber-200/10 bg-black/20 p-4">
      <p className="text-sm font-semibold text-amber-50">Session Settings</p>
      <div className="mt-4 space-y-4">
        <ToggleRow
          checked={session.settings.includeDlcVariants}
          description="When off, only the base roster is shown."
          onChange={(checked) => updateSettings('includeDlcVariants', checked)}
          title="Include DLC / Variant Civs"
        />
        <ToggleRow
          checked={session.settings.allowDuplicateCivsAcrossPlayers}
          description="When off, the same civ cannot be selected by different players."
          onChange={(checked) =>
            updateSettings('allowDuplicateCivsAcrossPlayers', checked)
          }
          title="Allow Duplicate Civs Across Players"
        />
        <div>
          <p className="text-sm font-semibold text-amber-50">Reveal Mode</p>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {(['all-at-once', 'one-by-one'] as const).map((mode) => (
              <button
                key={mode}
                className={
                  session.settings.revealMode === mode
                    ? 'toggle-chip-active'
                    : 'toggle-chip'
                }
                onClick={() => updateSettings('revealMode', mode)}
              >
                {mode === 'all-at-once' ? 'All At Once' : 'One By One'}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

interface ToggleRowProps {
  title: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

function ToggleRow({ title, description, checked, onChange }: ToggleRowProps) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-3 rounded-[1.2rem] border border-amber-100/10 bg-amber-50/5 p-3">
      <div>
        <p className="text-sm font-semibold text-amber-50">{title}</p>
        <p className="mt-1 text-xs leading-5 text-stone-400">{description}</p>
      </div>
      <span
        className={`relative mt-1 inline-flex h-7 w-12 shrink-0 rounded-full border transition ${
          checked
            ? 'border-amber-300/40 bg-amber-400/80'
            : 'border-stone-600 bg-stone-700/80'
        }`}
      >
        <input
          type="checkbox"
          checked={checked}
          onChange={(event) => onChange(event.target.checked)}
          className="sr-only"
          aria-label={title}
        />
        <span
          className={`absolute top-0.5 h-5 w-5 rounded-full bg-stone-950 transition ${
            checked ? 'left-6' : 'left-1'
          }`}
        />
      </span>
    </label>
  );
}

interface PlayerCardProps {
  index: number;
  player: PlayerEntry;
  civPool: Civilization[];
  globallyTakenCivs: Set<Civilization>;
  allowDuplicateCivsAcrossPlayers: boolean;
  onUpdate: (playerId: string, updater: (player: PlayerEntry) => PlayerEntry) => void;
  onRemove: (playerId: string) => void;
}

function PlayerCard({
  index,
  player,
  civPool,
  globallyTakenCivs,
  allowDuplicateCivsAcrossPlayers,
  onUpdate,
  onRemove,
}: PlayerCardProps) {
  return (
    <article className="rounded-[2rem] border border-amber-200/10 bg-[linear-gradient(180deg,rgba(245,222,179,0.12),rgba(20,15,9,0.55)_35%,rgba(4,3,2,0.78))] p-5 shadow-[0_20px_50px_rgba(0,0,0,0.25)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold uppercase tracking-[0.3em] text-amber-200/65">
            Player {index + 1}
          </p>
          <label className="mt-3 block text-sm font-semibold text-amber-50">
            Player Name
          </label>
          <input
            value={player.name}
            onChange={(event) =>
              onUpdate(player.id, (current) => ({ ...current, name: event.target.value }))
            }
            placeholder="Enter player name"
            className="field mt-2"
          />
        </div>
        <button
          className="text-sm font-semibold text-rose-200 hover:text-rose-100"
          onClick={() => onRemove(player.id)}
        >
          Remove
        </button>
      </div>

      <div className="mt-5">
        <p className="text-sm font-semibold text-amber-50">Choose exactly 3 civs</p>
        <CivSelector
          allowDuplicateCivsAcrossPlayers={allowDuplicateCivsAcrossPlayers}
          availableCivs={civPool}
          globallyTakenCivs={globallyTakenCivs}
          onAdd={(civ) =>
            onUpdate(player.id, (current) => ({
              ...current,
              selectedCivs: [...current.selectedCivs, civ],
            }))
          }
          onRemove={(civ) =>
            onUpdate(player.id, (current) => ({
              ...current,
              selectedCivs: current.selectedCivs.filter((entry) => entry !== civ),
            }))
          }
          selectedCivs={player.selectedCivs}
        />
      </div>
    </article>
  );
}

interface CivSelectorProps {
  availableCivs: Civilization[];
  selectedCivs: Civilization[];
  globallyTakenCivs: Set<Civilization>;
  allowDuplicateCivsAcrossPlayers: boolean;
  onAdd: (civ: Civilization) => void;
  onRemove: (civ: Civilization) => void;
}

function CivSelector({
  availableCivs,
  selectedCivs,
  globallyTakenCivs,
  allowDuplicateCivsAcrossPlayers,
  onAdd,
  onRemove,
}: CivSelectorProps) {
  const [search, setSearch] = useState('');
  const deferredSearch = useDeferredValue(search);
  const normalizedSearch = deferredSearch.trim().toLocaleLowerCase();
  const filteredOptions = availableCivs.filter((civ) =>
    normalizedSearch ? civ.toLocaleLowerCase().includes(normalizedSearch) : true,
  );
  const canAddMore = selectedCivs.length < 3;

  return (
    <div className="mt-3">
      <div className="mb-3 flex min-h-12 flex-wrap gap-2 rounded-[1.25rem] border border-amber-100/10 bg-black/20 p-3">
        {selectedCivs.length === 0 && (
          <p className="text-sm text-stone-400">No civs selected yet.</p>
        )}
        {selectedCivs.map((civ) => (
          <button
            key={civ}
            className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-200/10 px-3 py-1 text-sm text-amber-50"
            onClick={() => onRemove(civ)}
          >
            {civ}
            <span aria-hidden="true" className="text-amber-200/70">
              x
            </span>
          </button>
        ))}
      </div>

      <input
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Search civilizations"
        className="field"
        aria-label="Search civilizations"
      />

      <div className="mt-3 max-h-72 overflow-auto rounded-[1.25rem] border border-amber-100/10 bg-black/20 p-2">
        <div className="grid gap-2">
          {filteredOptions.map((civ) => {
            const selected = selectedCivs.includes(civ);
            const disabledGlobally =
              !allowDuplicateCivsAcrossPlayers &&
              globallyTakenCivs.has(civ) &&
              !selected;
            const disabled = selected || !canAddMore || disabledGlobally;

            return (
              <button
                key={civ}
                disabled={disabled}
                onClick={() => {
                  if (!disabled) {
                    onAdd(civ);
                  }
                }}
                className={`flex items-center justify-between rounded-[1rem] border px-3 py-2 text-left transition ${
                  selected
                    ? 'border-amber-300/30 bg-amber-100/10 text-amber-50'
                    : disabled
                      ? 'border-stone-800 bg-stone-900/50 text-stone-500'
                      : 'border-amber-100/10 bg-stone-900/70 text-stone-100 hover:border-amber-300/30 hover:bg-amber-100/7'
                }`}
              >
                <span className="text-sm">{civ}</span>
                <span className="rounded-full border border-amber-100/10 px-2 py-1 text-[11px] uppercase tracking-[0.2em] text-stone-300">
                  {CIV_LABELS[civ]}
                </span>
              </button>
            );
          })}
          {filteredOptions.length === 0 && (
            <p className="rounded-[1rem] border border-dashed border-amber-100/10 px-3 py-4 text-sm text-stone-400">
              No civs match that search.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

interface ResultsViewProps {
  session: SessionState;
  revealedIds: string[];
  onRevealAll: () => void;
  onRevealNext: () => void;
  onBackToEdit: () => void;
  onReroll: () => void;
  onCopy: (mode: 'concise' | 'verbose') => void;
  onClearResults: () => void;
}

function ResultsView({
  session,
  revealedIds,
  onRevealAll,
  onRevealNext,
  onBackToEdit,
  onReroll,
  onCopy,
  onClearResults,
}: ResultsViewProps) {
  const hasHiddenCards = session.players.some((player) => !revealedIds.includes(player.id));

  return (
    <main className="space-y-6">
      <section className="rounded-[2rem] border border-amber-200/10 bg-[linear-gradient(180deg,rgba(245,222,179,0.12),rgba(6,5,4,0.6))] p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-200/70">
              Results
            </p>
            <h2 className="mt-3 font-[Georgia] text-3xl text-amber-50">
              {session.sessionName || 'FFA Random Civ Results'}
            </h2>
            <p className="mt-2 text-sm text-stone-300">
              Reveal everything at once or pace it out one banner at a time.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button className="primary-button" onClick={onRevealAll}>
              Reveal All
            </button>
            <button
              className="secondary-button"
              onClick={onRevealNext}
              disabled={!hasHiddenCards}
            >
              Reveal One by One
            </button>
            <button className="secondary-button" onClick={onReroll}>
              Reroll Entire Session
            </button>
            <button className="secondary-button" onClick={onBackToEdit}>
              Back to Edit
            </button>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {session.players.map((player) => (
          <ResultCard
            key={player.id}
            isRevealed={revealedIds.includes(player.id)}
            player={player}
          />
        ))}
      </section>

      <section className="flex flex-wrap gap-3 rounded-[2rem] border border-amber-200/10 bg-black/20 p-5">
        <button className="secondary-button" onClick={() => onCopy('concise')}>
          Copy Results
        </button>
        <button className="secondary-button" onClick={() => onCopy('verbose')}>
          Copy Verbose
        </button>
        <button className="secondary-button" onClick={onClearResults}>
          Clear Results Only
        </button>
      </section>
    </main>
  );
}

interface ResultCardProps {
  player: PlayerEntry;
  isRevealed: boolean;
}

function ResultCard({ player, isRevealed }: ResultCardProps) {
  return (
    <article
      className={`result-card rounded-[2rem] border p-5 ${
        isRevealed
          ? 'border-amber-300/25 bg-[linear-gradient(180deg,rgba(255,235,180,0.2),rgba(18,13,8,0.9))]'
          : 'border-stone-700/60 bg-[linear-gradient(180deg,rgba(35,30,24,0.9),rgba(12,10,9,0.95))]'
      }`}
    >
      <p className="text-xs font-semibold uppercase tracking-[0.3em] text-amber-200/70">
        {player.name || 'Unnamed Player'}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {player.selectedCivs.map((civ) => (
          <span
            key={civ}
            className={`rounded-full border px-3 py-1 text-sm ${
              civ === player.assignedCiv && isRevealed
                ? 'border-amber-300/40 bg-amber-200/20 text-amber-50'
                : 'border-stone-600/50 bg-stone-800/70 text-stone-300'
            }`}
          >
            {civ}
          </span>
        ))}
      </div>
      <div className="mt-6 rounded-[1.5rem] border border-amber-100/10 bg-black/25 p-5 text-center">
        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-amber-200/60">
          Assigned Civilization
        </p>
        <div
          className={`mt-4 rounded-[1.25rem] border px-4 py-6 transition ${
            isRevealed
              ? 'border-amber-300/30 bg-amber-100/12 shadow-[0_0_40px_rgba(244,191,72,0.12)]'
              : 'border-stone-700/50 bg-stone-900/70'
          }`}
        >
          <p className="font-[Georgia] text-2xl text-amber-50">
            {isRevealed ? player.assignedCiv : 'Awaiting Reveal'}
          </p>
        </div>
      </div>
    </article>
  );
}

interface ToastProps {
  message: string;
  tone: ToastTone;
}

function Toast({ message, tone }: ToastProps) {
  const toneClass =
    tone === 'error'
      ? 'border-rose-300/30 bg-rose-900/80 text-rose-50'
      : tone === 'warning'
        ? 'border-amber-300/30 bg-amber-900/80 text-amber-50'
        : 'border-emerald-300/30 bg-emerald-900/80 text-emerald-50';

  return (
    <div
      className={`fixed bottom-4 right-4 z-50 rounded-2xl border px-4 py-3 text-sm shadow-lg ${toneClass}`}
    >
      {message}
    </div>
  );
}

export default App;
