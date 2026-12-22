/* Lands that were cut into several: old id -> the new lands cut out of it. Core Build 0.17 (tools/split_states.py) and the
 * December 2026 map corrections (tools/map_border_redraw.py). An old save gets the new lands owned by whoever held the old
 * one (see migrateTerritories in sim/session.js). The keys are read in rising order, so a land cut out of a land that was
 * itself cut out of another comes after it. Ids never change meaning. */
export const TERRITORY_SPLITS = {
  '1060': ['1089', '1559'],               // New York -> + New England (0.17), New Jersey (2026-12; open sea on the old map)
  '1080': ['1079'],                       // North Carolina -> + South Carolina
  '1081': ['1107', '1083', '1106', '1074'], // Virginia -> + West Virginia, Maryland, Tennessee, Mississippi
  '1083': ['1560'],                       // Maryland -> + Delaware (2026-12)
  '1089': ['1554', '1555', '1556', '1557', '1558'], // New England, now Massachusetts -> + Maine, New Hampshire, Vermont, Connecticut, Rhode Island (2026-12)
  '1104': ['1058', '1108'],               // Kentucky -> + Ohio, Indiana
};

/** Lands renamed by the December 2026 corrections, because the old name was a place that is not on that land:
 *  id -> [old name, new name]. A city in an old save that still carries the old name follows. */
export const TERRITORY_RENAMES = {
  '20': ['Rio Gallegos', 'Comodoro Rivadavia'],
  '52': ['Puerto Montt', 'Santiago'],
  '592': ['Yeghegnadzor', 'Yerevan'],
  '611': ['Phongsaly', 'Vientiane'],
  '823': ['Split', 'Banja Luka'],
  '870': ['Sofala', 'Tete'],
  '883': ['Concepcion', 'Asunción'],
  '921': ['Sharjah', 'Chabahar'],
  '964': ['Luanda', 'Libreville'],
  '1089': ['New England', 'Massachusetts'],
  '1217': ['Niari', 'Pointe-Noire'],
  '1222': ['Malanje', 'Luanda'],
};

/** Lands that no longer touch the sea after the December 2026 corrections: id -> the sea they used to touch. A fleet an old
 *  save left in port there puts to sea, because no road out of the harbour is left. */
export const COASTS_LOST = { '611': 'Z241', '823': 'Z226', '825': 'Z226', '911': 'Z080' };
