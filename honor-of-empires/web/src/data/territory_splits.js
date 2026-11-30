/* Lands that were cut into several in Core Build 0.17 (tools/split_states.py): old id -> the new lands cut out of it.
 * An old save gets the new lands owned by whoever held the old one (see migrateTerritories in sim/session.mjs). Ids never change meaning. */
export const TERRITORY_SPLITS = {
  '1060': ['1089'],                       // New York -> + New England
  '1104': ['1058', '1108'],               // Kentucky -> + Ohio, Indiana
  '1081': ['1107', '1083', '1106', '1074'], // Virginia -> + West Virginia, Maryland, Tennessee, Mississippi
  '1080': ['1079'],                       // North Carolina -> + South Carolina
};
