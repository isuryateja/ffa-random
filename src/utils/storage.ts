import type { PlayerEntry, SessionSettings, SessionState } from '../types/session';

const STORAGE_KEY = 'aoe4-ffa-random-civ-session';

const DEFAULT_SETTINGS: SessionSettings = {
  includeDlcVariants: true,
  allowDuplicateCivsAcrossPlayers: true,
  revealMode: 'all-at-once',
};

function createPlayer(name = '', selectedCivs: string[] = []): PlayerEntry {
  return {
    id: crypto.randomUUID(),
    name,
    selectedCivs,
  };
}

export function createInitialSession(): SessionState {
  return {
    sessionName: '',
    players: [createPlayer()],
    settings: DEFAULT_SETTINGS,
  };
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((entry) => typeof entry === 'string');
}

export function loadSessionState(): SessionState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);

    if (!raw) {
      return createInitialSession();
    }

    const parsed = JSON.parse(raw) as Partial<SessionState> & {
      players?: Array<Partial<PlayerEntry>>;
      settings?: Partial<SessionSettings>;
    };

    if (!Array.isArray(parsed.players)) {
      return createInitialSession();
    }

    const players = parsed.players
      .filter((player) => player && typeof player === 'object')
      .map((player) => ({
        id: typeof player.id === 'string' ? player.id : crypto.randomUUID(),
        name: typeof player.name === 'string' ? player.name : '',
        selectedCivs: isStringArray(player.selectedCivs) ? player.selectedCivs : [],
        assignedCiv:
          typeof player.assignedCiv === 'string' ? player.assignedCiv : undefined,
      }));

    return {
      sessionName: typeof parsed.sessionName === 'string' ? parsed.sessionName : '',
      players: players.length > 0 ? players : [createPlayer()],
      settings: {
        includeDlcVariants:
          typeof parsed.settings?.includeDlcVariants === 'boolean'
            ? parsed.settings.includeDlcVariants
            : DEFAULT_SETTINGS.includeDlcVariants,
        allowDuplicateCivsAcrossPlayers:
          typeof parsed.settings?.allowDuplicateCivsAcrossPlayers === 'boolean'
            ? parsed.settings.allowDuplicateCivsAcrossPlayers
            : DEFAULT_SETTINGS.allowDuplicateCivsAcrossPlayers,
        revealMode:
          parsed.settings?.revealMode === 'one-by-one'
            ? 'one-by-one'
            : DEFAULT_SETTINGS.revealMode,
      },
      randomizedAt:
        typeof parsed.randomizedAt === 'string' ? parsed.randomizedAt : undefined,
    };
  } catch {
    window.localStorage.removeItem(STORAGE_KEY);
    return createInitialSession();
  }
}

export function saveSessionState(session: SessionState) {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
}
