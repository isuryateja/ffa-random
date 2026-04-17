import type { Civilization } from '../types/session';

export const AOE4_CIVS: Civilization[] = [
  'Abbasid Dynasty',
  'Chinese',
  'Delhi Sultanate',
  'English',
  'French',
  'Holy Roman Empire',
  'Malians',
  'Mongols',
  'Ottomans',
  'Rus',
  'Byzantines',
  'Japanese',
  'Ayyubids',
  "Jeanne d'Arc",
  'Order of the Dragon',
  "Zhu Xi's Legacy",
  'House of Lancaster',
  'The Knights Templar',
  'Golden Horde',
  'Macedonian Dynasty',
  'Sengoku Daimyo',
  'Tughlaq Dynasty',
];

export const BASE_CIVS = new Set<Civilization>([
  'Abbasid Dynasty',
  'Chinese',
  'Delhi Sultanate',
  'English',
  'French',
  'Holy Roman Empire',
  'Malians',
  'Mongols',
  'Ottomans',
  'Rus',
]);

export const CIV_LABELS: Record<Civilization, string> = {
  'Abbasid Dynasty': 'Base',
  Chinese: 'Base',
  'Delhi Sultanate': 'Base',
  English: 'Base',
  French: 'Base',
  'Holy Roman Empire': 'Base',
  Malians: 'Base',
  Mongols: 'Base',
  Ottomans: 'Base',
  Rus: 'Base',
  Byzantines: 'Sultans Ascend',
  Japanese: 'Sultans Ascend',
  Ayyubids: 'Sultans Ascend',
  "Jeanne d'Arc": 'Sultans Ascend Variant',
  'Order of the Dragon': 'Sultans Ascend Variant',
  "Zhu Xi's Legacy": 'Sultans Ascend Variant',
  'House of Lancaster': 'Knights of Cross and Rose',
  'The Knights Templar': 'Knights of Cross and Rose',
  'Golden Horde': 'Dynasties of the East',
  'Macedonian Dynasty': 'Dynasties of the East',
  'Sengoku Daimyo': 'Dynasties of the East',
  'Tughlaq Dynasty': 'Dynasties of the East',
};

export const SORTED_AOE4_CIVS = [...AOE4_CIVS].sort((left, right) =>
  left.localeCompare(right),
);

export function getAvailableCivs(includeDlcVariants: boolean) {
  return includeDlcVariants
    ? SORTED_AOE4_CIVS
    : SORTED_AOE4_CIVS.filter((civ) => BASE_CIVS.has(civ));
}
