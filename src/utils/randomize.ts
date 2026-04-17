import type { SessionState } from '../types/session';

export function randomizeAssignments(session: SessionState): SessionState {
  return {
    ...session,
    players: session.players.map((player) => ({
      ...player,
      assignedCiv:
        player.selectedCivs[Math.floor(Math.random() * player.selectedCivs.length)],
    })),
    randomizedAt: new Date().toISOString(),
  };
}

export function clearAssignments(session: SessionState): SessionState {
  return {
    ...session,
    players: session.players.map((player) => ({
      ...player,
      assignedCiv: undefined,
    })),
    randomizedAt: undefined,
  };
}
