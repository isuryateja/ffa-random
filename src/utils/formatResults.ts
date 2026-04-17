import type { SessionState } from '../types/session';

export function formatResults(session: SessionState, mode: 'concise' | 'verbose') {
  const lines = ['FFA Random Civ Results'];

  session.players.forEach((player) => {
    const assigned = player.assignedCiv ?? 'Unassigned';

    if (mode === 'verbose') {
      lines.push(`${player.name}: ${player.selectedCivs.join(', ')} -> ${assigned}`);
      return;
    }

    lines.push(`${player.name} -> ${assigned}`);
  });

  return lines.join('\n');
}
