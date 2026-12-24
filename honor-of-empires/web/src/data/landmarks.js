/* Core Build 0.35: natural landmarks (Civilization-style natural wonders) at their real coordinates.
 * Each sits in the territory that holds it (resolved by tools/build_landmarks.mjs) and gives its owner a lasting bonus.
 * The future-era sprites (orbital tether, energy spire) are not landmarks: they mark megaprojects at a capital. */
import { IS_ISLES, LATITUDE, TERRITORIES } from './active_map.js';
import { ISLES_LANDMARKS } from './isles_campaign.js';

export const LANDMARK_TYPES = {
  volcano_active:        { name: 'Active Volcano',    effects: { foodPct: 15, research: 0.3 },            text: 'Volcanic soil and a mountain to study: +15% food, +0.3 research/yr.' },
  desert_oasis:          { name: 'Desert Oasis',      effects: { foodPct: 30, gold: 0.5 },                text: 'Springs in the sand and a caravan stop: +30% food, +0.5 gold/yr.' },
  waterfall_canyon:      { name: 'Falls & Canyon',    effects: { gold: 0.6, stability: 4 },               text: 'A wonder that draws travellers and pride: +0.6 gold/yr, +4 stability.' },
  coral_reef_atoll:      { name: 'Coral Reef',        effects: { foodPct: 15, gold: 0.6 },                text: 'Rich fishing grounds and pearl beds: +15% food, +0.6 gold/yr.' },
  ancient_ruins:         { name: 'Ancient Ruins',     effects: { research: 0.4, influence: 0.4 },         text: 'Stones of a forgotten people: +0.4 research/yr, +0.4 influence/yr.' },
  sacred_mountain_peak:  { name: 'Sacred Mountain',   effects: { influence: 0.6, stability: 6 },          text: 'A holy peak and its pilgrims: +0.6 influence/yr, +6 stability.' },
  giant_tree_grove:      { name: 'Ancient Forest',    effects: { wood: 1, stability: 3 },                 text: 'Giant trees and a sacred grove: +1 wood/yr, +3 stability.' },
  arctic_glacier:        { name: 'Great Glacier',     effects: { research: 0.3, foodPct: 10, stability: 2 }, text: 'Meltwater and the record of the ice: +10% food, +0.3 research/yr, +2 stability.' },
  meteor_crystal_crater: { name: 'Impact Crater',     effects: { research: 0.5, stone: 0.6 },             text: 'Rare metals from the sky: +0.5 research/yr, +0.6 stone/yr.' },
  geothermal_hot_springs:{ name: 'Hot Springs',       effects: { stability: 5, gold: 0.4, growth: 0.1 },  text: 'Healing waters and spas: +5 stability, +0.4 gold/yr, faster growth.' },
};
const WORLD_LANDMARKS = [
  {"id":"vesuvius","type":"volcano_active","name":"Mount Vesuvius","x":972.2,"y":245.9,"tid":"1401","text":"Buried Pompeii and Herculaneum in 79 AD; its ash made Campania some of the richest farmland in Italy."},
  {"id":"krakatoa","type":"volcano_active","name":"Krakatoa","x":1427.1,"y":480.5,"tid":"1155","text":"Its 1883 eruption was heard 4,800 km away and cooled the whole planet for a year."},
  {"id":"kilauea","type":"volcano_active","name":"Kīlauea","x":123.6,"y":353,"tid":"1091","text":"One of the most active volcanoes on Earth, home of Pele in Hawaiian tradition, still building new land."},
  {"id":"siwa","type":"desert_oasis","name":"Siwa Oasis","x":1027.6,"y":304,"tid":"1198","text":"Seat of the Oracle of Amun, consulted by Alexander the Great; date palms fed by deep springs."},
  {"id":"ghadames","type":"desert_oasis","name":"Ghadames","x":947.5,"y":299.4,"tid":"857","text":"The \"Pearl of the Desert\", a walled oasis town on the trans-Saharan caravan road."},
  {"id":"azraq","type":"desert_oasis","name":"Azraq Oasis","x":1084.1,"y":290.9,"tid":"1536","text":"The only permanent water in 12,000 km² of desert; a stopping place on the road to Arabia since prehistory."},
  {"id":"victoria_falls","type":"waterfall_canyon","name":"Victoria Falls","x":1029.3,"y":539.6,"tid":"936","text":"Mosi-oa-Tunya, \"the smoke that thunders\": the largest sheet of falling water on Earth."},
  {"id":"iguazu","type":"waterfall_canyon","name":"Iguazu Falls","x":627.8,"y":578.5,"tid":"260","text":"Some 275 cascades along nearly 3 km of the Iguazu River."},
  {"id":"grand_canyon","type":"waterfall_canyon","name":"Grand Canyon","x":339.4,"y":269.5,"tid":"1064","text":"Carved by the Colorado River through two billion years of rock, 1.8 km deep."},
  {"id":"angel_falls","type":"waterfall_canyon","name":"Angel Falls","x":587.3,"y":420.1,"tid":"1134","text":"The highest uninterrupted waterfall on Earth, 979 m, falling from the tepui Auyán-tepui."},
  {"id":"barrier_reef","type":"coral_reef_atoll","name":"Great Barrier Reef","x":1630,"y":532.5,"tid":"1306","text":"The largest living structure on Earth: 2,900 reefs along 2,300 km of the Queensland coast."},
  {"id":"fiji_reefs","type":"coral_reef_atoll","name":"Great Sea Reef of Fiji","x":1790,"y":538.5,"tid":"1387","text":"One of the longest barrier reefs in the world, fishing ground of Fiji for three thousand years."},
  {"id":"gobekli_tepe","type":"ancient_ruins","name":"Göbekli Tepe","x":1094.6,"y":263.9,"tid":"593","text":"Carved stone pillars raised about 9500 BC, older than farming, writing or the wheel."},
  {"id":"nan_madol","type":"ancient_ruins","name":"Nan Madol","x":1691.7,"y":415.8,"tid":"1389","text":"A city of basalt islets built on a coral reef, seat of the Saudeleur dynasty of Pohnpei."},
  {"id":"stonehenge","type":"ancient_ruins","name":"Stonehenge","x":890.8,"y":194.1,"tid":"1275","text":"A ring of standing stones raised from about 3000 BC, aligned to the midsummer sunrise."},
  {"id":"fuji","type":"sacred_mountain_peak","name":"Mount Fuji","x":1593.7,"y":273.2,"tid":"1343","text":"The sacred peak of Japan, climbed by pilgrims for over a thousand years."},
  {"id":"everest","type":"sacred_mountain_peak","name":"Mount Everest","x":1334.6,"y":310.1,"tid":"924","text":"Chomolungma, \"Goddess Mother of the World\": at 8,849 m the highest point on Earth."},
  {"id":"olympus","type":"sacred_mountain_peak","name":"Mount Olympus","x":1011.8,"y":249.5,"tid":"1499","text":"Home of the twelve gods in Greek belief, and the highest mountain in Greece."},
  {"id":"sinai","type":"sacred_mountain_peak","name":"Mount Sinai","x":1069.9,"y":307.3,"tid":"1553","text":"Where the Law was given to Moses in the Bible and the Quran; Saint Catherine's Monastery stands at its foot."},
  {"id":"kilimanjaro","type":"sacred_mountain_peak","name":"Kilimanjaro","x":1086.8,"y":465.3,"tid":"249","text":"The roof of Africa: a snow-capped volcano standing alone 5,895 m above the savanna."},
  {"id":"redwoods","type":"giant_tree_grove","name":"Redwood Forests","x":280,"y":243.5,"tid":"1065","text":"The tallest trees on Earth, some over 115 m and two thousand years old."},
  {"id":"bialowieza","type":"giant_tree_grove","name":"Białowieża Forest","x":1019.1,"y":186.5,"tid":"667","text":"The last primeval lowland forest of Europe, royal hunting ground of Polish kings and Russian tsars."},
  {"id":"yakushima","type":"giant_tree_grove","name":"Yakushima Cedars","x":1552.6,"y":298.2,"tid":"1340","text":"Island forest of ancient cedars; Jōmon Sugi may be over 2,000 years old."},
  {"id":"vatnajokull","type":"arctic_glacier","name":"Vatnajökull","x":816,"y":128,"tid":"1353","text":"The largest ice cap in Iceland, lying over active volcanoes."},
  {"id":"perito_moreno","type":"arctic_glacier","name":"Perito Moreno Glacier","x":534.8,"y":702.4,"tid":"18","text":"A 30 km river of ice in Patagonia, one of the few glaciers still advancing."},
  {"id":"greenland_ice","type":"arctic_glacier","name":"Greenland Ice Sheet","x":700,"y":90,"tid":"1356","text":"Ice up to 3 km thick holding a hundred thousand years of the planet's climate record."},
  {"id":"chicxulub","type":"meteor_crystal_crater","name":"Chicxulub Crater","x":452.4,"y":343,"tid":"1120","text":"The 180 km scar of the asteroid that ended the age of the dinosaurs, 66 million years ago."},
  {"id":"vredefort","type":"meteor_crystal_crater","name":"Vredefort Dome","x":1037.5,"y":585,"tid":"386","text":"The largest proven impact structure on Earth, struck two billion years ago."},
  {"id":"tunguska","type":"meteor_crystal_crater","name":"Tunguska","x":1409.5,"y":145.5,"tid":"532","text":"In 1908 an airburst over the Siberian taiga flattened 80 million trees."},
  {"id":"yellowstone","type":"geothermal_hot_springs","name":"Yellowstone","x":347,"y":227.8,"tid":"1093","text":"Over half the world's geysers, above one of the largest volcanic systems on Earth."},
  {"id":"pamukkale","type":"geothermal_hot_springs","name":"Pamukkale","x":1045.6,"y":260.4,"tid":"1519","text":"\"Cotton castle\": white travertine terraces of hot springs, the spa of Roman Hierapolis."},
  {"id":"rotorua","type":"geothermal_hot_springs","name":"Rotorua","x":1781.3,"y":640.7,"tid":"1385","text":"Geysers and boiling mud pools at the heart of Te Arawa land in Aotearoa."},
];
/** The tutorial map places its landmarks by latitude and longitude, measured from the seat of their province. */
function onIsles(l) {
  const t = TERRITORIES.find(x => x.id === l.tid), k = LATITUDE[1];
  return { ...l, x: Math.round((t.lx + (l.lo - t.lon) * k * 0.575) * 10) / 10, y: Math.round((t.ly - (l.la - t.lat) * k) * 10) / 10 };
}
export const LANDMARKS = IS_ISLES ? ISLES_LANDMARKS.map(onIsles) : WORLD_LANDMARKS;
export const LANDMARK_BY_TID = new Map(LANDMARKS.map(l => [l.tid, l]));
