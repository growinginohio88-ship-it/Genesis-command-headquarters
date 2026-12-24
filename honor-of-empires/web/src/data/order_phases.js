// Dependency-light order registry: safe during circular simulation module initialization.
import { RETURN_ORDERS } from './return_to_earth.js';
export const FUTURE_ORDERS = { ...RETURN_ORDERS, launch_colony: 2, develop_colony: 2, fortify_colony:2, recruit_colony:2, transfer_colony_force:2, assault_colony:2, build_megaproject: 2, sponsor_treaty: 1, wmd_strike: 4, cyber_strike: 1, proxy_arms: 1, kinetic_strike: 4 };
// 22 Dec 2026: ways to spend a full treasury (sim/spending.js)
// 22 Dec 2026: siege works and the defender's answers (sim/siege_works.js)
export const SIEGE_ORDERS = { siege_work: 3, siege_answer: 3 };
export const SPENDING_ORDERS = { set_programme: 1, rush_work: 2, rush_wonder: 2, hire_company: 2, build_missiles: 2, canal_passage: 1 };
export const TOWN_ORDERS = { found_town: 2, upgrade_town: 2, set_town_focus: 1 };
