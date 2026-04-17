import { BASE_CIVS } from '../constants/civs';
import type { Civilization, SessionState } from '../types/session';

export interface ValidationResult {
  errors: string[];
  warnings: string[];
}

function hasDuplicateCivs(civs: Civilization[]) {
  return new Set(civs).size !== civs.length;
}

export function validateSession(session: SessionState): ValidationResult {
  const errors: string[] = [];
  const warnings: string[] = [];
  const trimmedNames = session.players.map((player) => player.name.trim());
  const normalizedNames = trimmedNames
    .filter(Boolean)
    .map((name) => name.toLocaleLowerCase());

  if (session.players.length < 2) {
    errors.push('You need at least 2 players to start.');
  }

  if (session.players.length > 12) {
    errors.push('Keep the session to 12 players or fewer.');
  }

  if (trimmedNames.some((name) => !name)) {
    errors.push('Every player needs a name.');
  }

  if (new Set(normalizedNames).size !== normalizedNames.length) {
    errors.push('Player names must be unique.');
  }

  session.players.forEach((player) => {
    if (player.selectedCivs.length !== 3) {
      errors.push('Each player must choose exactly 3 civs.');
    }

    if (hasDuplicateCivs(player.selectedCivs)) {
      errors.push('You already picked this civ for this player.');
    }

    if (
      !session.settings.includeDlcVariants &&
      player.selectedCivs.some((civ) => !BASE_CIVS.has(civ))
    ) {
      errors.push('Turn DLC back on or replace picks that are outside the base roster.');
    }
  });

  if (!session.settings.allowDuplicateCivsAcrossPlayers) {
    const seen = new Set<Civilization>();
    let hasGlobalDuplicates = false;

    session.players.forEach((player) => {
      player.selectedCivs.forEach((civ) => {
        if (seen.has(civ)) {
          hasGlobalDuplicates = true;
        }
        seen.add(civ);
      });
    });

    if (hasGlobalDuplicates) {
      errors.push(
        'Duplicate civs across players are off, so every selected civ must be unique.',
      );
      warnings.push(
        'Current picks still contain cross-player duplicates. Adjust them before randomizing.',
      );
    }
  }

  return { errors, warnings };
}
