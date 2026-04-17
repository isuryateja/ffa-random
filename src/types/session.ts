export type Civilization = string;

export interface PlayerEntry {
  id: string;
  name: string;
  selectedCivs: Civilization[];
  assignedCiv?: Civilization;
}

export interface SessionSettings {
  includeDlcVariants: boolean;
  allowDuplicateCivsAcrossPlayers: boolean;
  revealMode: 'all-at-once' | 'one-by-one';
}

export interface SessionState {
  sessionName: string;
  players: PlayerEntry[];
  settings: SessionSettings;
  randomizedAt?: string;
}
