/**
 * What the nations of 1871 and 2026 could really pay for and really had under arms (CEO, 23 Dec 2026).
 * Rounded public estimates: SIPRI (defence spending, warheads), the IMF (economies), FAS (nuclear forces) and general
 * reference works. Small states are not listed; they keep the forces their weight on the map gives them.
 *
 * modern:      name: [economy in market dollars, economy at purchasing power (both $bn), defence budget $bn,
 *                     land soldiers (thousands), battle tanks, combat aircraft, heavy bombers,
 *                     carriers, major escorts, attack submarines, missile submarines, amphibious ships,
 *                     intercontinental and submarine missiles, medium-range missiles, cruise and tactical missiles, warheads]
 * industrial:  name: [economic weight (Britain 87: output and state revenue together), land soldiers (thousands), armoured warships]
 */
const rows = text => Object.fromEntries(text.trim().split('\n').map(l => { const [name, nums] = l.split(':'); return [name.trim(), nums.trim().split(/\s+/).map(Number)]; }));

import { INTERWAR_POWERS } from './interwar.js';
export const REAL_POWERS = {
  1930: INTERWAR_POWERS,
  1871: rows(`
British Empire: 87 200 50
United States of America: 87 37 12
French Third Republic: 83 450 45
British Raj: 82 190 0
Russian Empire: 77 750 24
Qing Empire: 69 800 0
German Empire: 66 420 5
Austria-Hungary: 57 250 11
Kingdom of Italy: 43 200 17
Kingdom of Spain: 22 150 7
Ottoman Empire: 21 200 21
Kingdom of the Netherlands: 17 60 14
Empire of Japan: 16 30 2
Kingdom of Belgium: 11 40 0
Empire of Brazil: 8 25 16
Sweden-Norway: 7.5 55 8
Australian Colonies: 7 10 1
Khedivate of Egypt: 6.4 60 2
Dominion of Canada: 5 30 0
Mexican Republic: 5 40 0
Kingdom of Portugal: 4 30 0
Kingdom of Denmark: 3.4 35 6
Swiss Neutral Republic: 3.4 80 0
Argentine Republic: 2.6 15 0`),
  2026: rows(`
United States: 32380 32380 954 620 2640 2600 140 11 83 50 14 31 680 0 6000 3700
People's Republic of China: 20850 43500 336 1000 4700 2400 220 3 105 54 6 12 270 1500 1500 620
Russian Federation: 2650 7300 190 900 3000 1250 110 1 32 38 12 20 525 0 1000 4400
Republic of India: 4150 19100 92 1240 3700 530 0 2 27 17 2 5 0 70 500 180
Federal Republic of Germany: 5450 6300 110 64 310 200 0 0 11 6 0 0 0 0 300 0
Japan: 4380 6900 62 150 450 330 0 2 44 24 0 3 0 0 300 0
United Kingdom: 4260 4700 85 80 213 160 0 2 14 5 4 2 48 0 100 225
French Republic: 3600 4700 68 118 200 270 0 1 21 5 4 3 64 0 250 290
Italian Republic: 2700 3850 48 100 150 200 0 2 17 8 0 3 0 0 0 0
Canada: 2400 2750 37 23 74 85 0 0 12 4 0 0 0 0 0 0
Federative Republic of Brazil: 2400 5200 24 215 290 180 0 0 8 5 0 2 0 0 0 0
Commonwealth of Australia: 2100 2050 36 30 75 100 0 0 10 6 0 3 0 0 50 0
Republic of Korea: 1930 3500 48 385 2150 440 0 0 26 21 0 4 0 0 1500 0
Kingdom of Spain: 2080 2950 40 75 330 150 0 1 11 2 0 3 0 0 0 0
Islamic Republic of Pakistan: 410 1750 11 560 2500 400 0 0 9 5 0 0 0 60 200 170
Islamic Republic of Iran: 380 1800 8 450 1500 200 0 0 5 10 0 5 0 400 800 0
Kingdom of Saudi Arabia: 1300 2700 80 150 1000 380 0 0 9 0 0 0 0 50 100 0
State of Israel: 720 600 48 130 1300 310 0 0 7 5 0 0 0 50 500 90
Republic of Indonesia: 1550 5400 14 310 100 80 0 0 9 4 0 5 0 0 0 0
Arab Republic of Egypt: 400 2500 5 310 2400 450 0 0 13 8 0 2 0 0 100 0
Turkey: 1600 3900 30 350 2230 290 0 1 17 13 0 5 0 0 300 0
Ukraine: 225 690 84 700 1100 90 0 0 0 0 0 0 0 0 300 0
Republic of Poland: 1110 2100 47 160 800 90 0 0 2 1 0 5 0 0 50 0
United Mexican States: 2030 3500 13 290 0 40 0 0 5 0 0 0 0 0 0 0
Argentine Republic: 690 1500 4 55 200 30 0 0 7 0 0 0 0 0 0 0
Kingdom of the Netherlands: 1410 1550 27 23 18 50 0 0 6 3 0 2 0 0 0 0
Kingdom of Sweden: 760 760 16 15 110 96 0 0 0 4 0 0 0 0 0 0
Kingdom of Norway: 560 590 15 9 36 45 0 0 4 6 0 0 0 0 0 0
Republic of Finland: 340 375 7 20 200 60 0 0 0 0 0 0 0 0 50 0
Swiss Confederation: 1070 930 7 20 134 50 0 0 0 0 0 0 0 0 0 0
United Arab Emirates: 620 950 25 45 330 130 0 0 1 0 0 0 0 0 0 0
Republic of Kazakhstan: 330 940 2 25 350 100 0 0 0 0 0 0 0 0 0 0
Kingdom of Thailand: 580 1900 6 245 390 100 0 0 7 0 0 2 0 0 0 0
Republic of the Philippines: 510 1580 6 110 20 12 0 0 4 0 0 0 0 0 20 0
Socialist Republic of Vietnam: 510 1930 10 412 1350 75 0 0 6 6 0 0 0 0 0 0
Federal Republic of Nigeria: 330 2300 3 100 300 60 0 0 1 0 0 0 0 0 0 0
Federal Democratic Republic of Ethiopia: 125 550 1 400 300 20 0 0 0 0 0 0 0 0 0 0
Kingdom of Morocco: 200 430 5 175 700 80 0 0 6 0 0 0 0 0 0 0
Republic of Peru: 330 680 3 80 100 60 0 0 6 6 0 0 0 0 0 0
Denmark: 500 520 14 9 44 30 0 0 5 0 0 0 0 0 0 0
South Africa: 440 1050 3 40 150 20 0 0 4 3 0 0 0 0 0 0
Algeria: 290 890 22 110 1500 240 0 0 8 6 0 1 0 0 50 0
Greece: 280 480 9 94 1350 230 0 0 13 10 0 5 0 0 0 0
Syria: 20 60 1 80 500 20 0 0 0 0 0 0 0 0 0 0
Iraq: 270 720 6 190 390 60 0 0 0 0 0 0 0 0 0 0
North Korea: 25 45 4 1100 3500 545 80 0 3 60 1 5 15 100 600 50
Taiwan: 900 2050 20 94 800 400 0 0 26 4 0 1 0 0 1000 0
Belgium: 720 900 14 10 0 45 0 0 2 0 0 0 0 0 0 0
Malaysia: 490 1550 5 80 48 40 0 0 6 2 0 0 0 0 0 0`),
};

/** The Modern Age opens on the world of today (CEO, 27 Dec 2026: the opening of 2000 is gone). */
export const PRESENT_DAY = { era: 'modern', year: 2026, knowledge: 0.85 }; // knowledge: at most this share of what the Future Era asks for
/** Millions of people in 2026, by the name shown. Nations not listed grew by `usual` since 2000. */
import { SMALL_PEOPLE_2026 } from './opening_powers.js';
export const PRESENT_POPULATION = { usual: 1.35, ...SMALL_PEOPLE_2026, "People's Republic of China": 1405, 'Republic of India': 1465, 'United States': 347, 'Russian Federation': 144, 'Federative Republic of Brazil': 213, Canada: 41, 'French Republic': 67, Japan: 123, 'United Kingdom': 70,
  'Federal Republic of Germany': 84, 'Commonwealth of Australia': 27, 'Republic of Indonesia': 286, 'Kingdom of Spain': 49, Turkey: 88, 'Argentine Republic': 46, 'Italian Republic': 59, 'Arab Republic of Egypt': 118, 'Islamic Republic of Iran': 92, 'United Mexican States': 132,
  'Islamic Republic of Pakistan': 255, 'DR Congo': 113, 'Republic of Kazakhstan': 21, 'South Africa': 65, 'Kingdom of Saudi Arabia': 35, Sudan: 52, 'Republic of Korea': 52, Iraq: 47, 'Federal Republic of Nigeria': 238, Tanzania: 71, Ukraine: 39, 'Republic of Peru': 35, Chile: 20, Algeria: 47,
  Myanmar: 55, Colombia: 53, 'Republic of Poland': 37, 'Socialist Republic of Vietnam': 101, 'Kingdom of Thailand': 72, Bangladesh: 176, 'Republic of the Philippines': 117, Denmark: 6, 'Federal Democratic Republic of Ethiopia': 135, 'State of Israel': 9.6, 'United Arab Emirates': 11, Malaysia: 36, Belgium: 11.8, 'Kingdom of the Netherlands': 18.4, 'Kingdom of Sweden': 10.7, 'Kingdom of Norway': 5.6, 'Republic of Finland': 5.6, 'Swiss Confederation': 9.1, 'Kingdom of Morocco': 38.5, 'North Korea': 26.6, Taiwan: 23, Romania: 19, Hungary: 9.6, Bulgaria: 6.6, Greece: 10, Serbia: 6.6, Syria: 26 };

/**
 * economy: gold a year of the leading economy at that opening. Others follow (their economy / the leader's) ^ power,
 *   and never fall below `floor`: a poor nation must still be fun to play.
 * dollars: billions of real money one gold stood for that year (state revenue), only used to show figures.
 */
export const ECONOMY = { power: 0.8, floor: [18, 0.12], 1871: { leader: 900, dollars: 0.0005 }, 1930: { leader: 1750, dollars: 0.0023 }, 2000: { leader: 2500, dollars: 0.8 } /* only for campaigns saved before the opening of 2000 was removed */, 2026: { leader: 3300, dollars: 1.55 }, inflation: 1.025 };
/** Catching up: land poorer than `level` closes 1.2% of the gap a turn in a settled, peaceful nation, half at war.
 * Each funding level of the public works programme raises the level by `works` and the pace by `speed`. */
export const CATCH_UP = { level: 1.45, today: 2.6 /* the rich world of 2026 stands at 2 to 5, so a poor giant has much further to climb */, rate: 0.012, war: 0.5, works: 0.12, speed: 0.4 };
/**
 * Economies of scale. A nation (or an alliance ordering together) with a large income builds its arms in long series:
 * from nothing off at the low income to `most` off the gold price at the high one. Allies count for half of theirs,
 * and lift a nation to at most three times its own weight. Missiles and warheads get `missiles` of the discount.
 */
export const ARMS_SCALE = { most: 0.35, missiles: 0.6, ally: 0.5, allyCap: 3, industrial: [100, 900], modern: [150, 2500], future: [300, 6000] };
/** How much real equipment one unit on the map stands for. */
export const EQUIPMENT = { tanks: 300, wing: 72, bombers: 36, squadron: 5, men: 10 };
/** Missiles in one conventional strike, and warheads made in one order. A nuclear strike uses one missile and one warhead. */
export const SALVO = { rocket: 50, tactical: 30, cruise: 30, medium: 10, icbm: 5, warheads: 10 };
/** Strikes' worth of missiles in one series built for the store. Ordered ahead, they cost what one rushed strike would. */
export const SERIES = 4;
/** The standing force of an opening may cost at most this share of a nation's gold income. */
export const OPENING_UPKEEP = 0.5;
