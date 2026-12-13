/**
 * Honor of Empires — Build 3.0 Cultural Portrait Forge & Unique Plate Compositor
 *  - 6 Culture Groups × 16 Painted Faces (96 new portraits) × 8 visual/era lighting & mirror variants
 *    = 128 presentation variants per culture group; not 768 distinct people.
 *  - Deterministic per-entity unique plate styling so no two units, techs, or buildings render identically.
 */

import {presentationForName} from '../data/person_identity.js';
import {resolvePilotPortrait} from '../data/gp_portrait_dna.js';
const CULTURE_GROUPS = ['woodland', 'mountain', 'plains', 'coastal', 'desert', 'arctic'];
// Presentation tags on the 102 fictional paintings, reviewed from the actual WebP files.
// Not a classifier of real people or nationality. A covered or unclear figure is not
// used as a gender-specific fallback.
const FEMININE_ART=new Set([
 'woodland_02','woodland_04','woodland_08','woodland_11','woodland_14',
 'mountain_04','mountain_11','mountain_16',
 'plains_02','plains_08','plains_14','wo002_plains',
 'coastal_07','coastal_08','coastal_09','coastal_10','coastal_11','coastal_14',
 'desert_02','desert_08','desert_11','desert_16',
 'arctic_02','arctic_04','arctic_08','arctic_11','arctic_13','arctic_15'
]);
const UNCLASSIFIED_ART=new Set(['desert_01','desert_15','arctic_16']);
export const paintingPresentation=id=>/^[mf]0[1-7]_(neutral|general|governor|minister|diplomat|aged)(?:_aged)?$/.test(id)?(id[0]==='f'?'female':'male'):/^commander_.+_(?:ancient|bronze|iron|medieval|renaissance|industrial|modern|future)_[fm]$/.test(id)?(id.endsWith('_f')?'female':'male'):UNCLASSIFIED_ART.has(id)?null:FEMININE_ART.has(id)?'female':'male';
const PERIOD_ART={
 early:['woodland_01','woodland_02','woodland_08','woodland_09','mountain_01','mountain_02','mountain_03','mountain_10','mountain_11','coastal_01','coastal_02','coastal_09','desert_02','desert_03','desert_11','arctic_01','arctic_02','arctic_04','arctic_09','wo002_woodland','wo002_coastal','wo002_mountain','wo002_desert'],
 medieval:['woodland_03','woodland_04','woodland_05','woodland_06','woodland_10','woodland_11','mountain_05','mountain_06','mountain_08','mountain_09','plains_01','plains_08','plains_10','coastal_03','desert_04','desert_06','desert_07','desert_10','arctic_03','arctic_07','arctic_08','arctic_11','wo002_plains'],
 renaissance:['woodland_07','woodland_11','woodland_15','mountain_13','plains_02','plains_03','plains_10','plains_13','plains_14','coastal_05','coastal_11','coastal_13','desert_05','desert_07','desert_10','arctic_11'],
 industrial:['woodland_12','mountain_14','plains_04','plains_05','plains_06','plains_07','plains_09','plains_15','coastal_06','coastal_14','desert_09','arctic_05','arctic_10'],
 modern:['woodland_13','woodland_16','mountain_15','plains_11','coastal_07','coastal_15','desert_12','arctic_05','arctic_12','arctic_13'],
 future:['woodland_14','mountain_07','plains_12','plains_16','coastal_08','coastal_16','arctic_14']
};

// ART-WO-025: painterly historical reconstructions. Names match the live roster
// or its cultural name pools, not generated names or dynamic Great Person IDs.
const NAMED_PORTRAITS = new Map([
  ["Wu Ding", "gp01_wu_ding_512x683.webp"],
  ["Fu Hao", "gp02_fu_hao_512x683.webp"],
  ["Chandragupta", "gp03_chandragupta_maurya_512x683.webp"],
  ["Ashoka", "gp04_ashoka_512x683.webp"],
  ["Pericles", "gp05_pericles_512x683.webp"],
  ["Songtsen Gampo", "gp06_songtsen_gampo_512x683.webp"],
  ["Lalibela", "gp07_lalibela_512x683.webp"],
  ["Ulugh Beg", "gp08_ulugh_beg_512x683.webp"],
  ["Al-Khwarizmi", "gp09_al_khwarizmi_512x683.webp"],
  ["Ibn Khaldun", "gp10_ibn_khaldun_512x683.webp"],
  ["Justinian I", "gp11_justinian_i_512x683.webp"],
  ["Nicolaus Copernicus", "gp12_nicolaus_copernicus_512x683.webp"],
  ["Cardinal Richelieu", "gp13_cardinal_richelieu_512x683.webp"],
  ["Marie Curie", "gp14_marie_curie_512x683.webp"],
  ["Maryam Mirzakhani", "gp15_maryam_mirzakhani_512x683.webp"],
  ["Yang Liwei", "gp16_yang_liwei_512x683.webp"],
  ["Chandragupta Maurya", "gp03_chandragupta_maurya_512x683.webp"],
]);


function hash32(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

/** Resolve one of the 6 primary culture groups for a Great Person / Civilization. */
export function cultureGroupFor(gp, civ) {
  const people = String(civ?.people || '').toLowerCase();
  const cid = String(gp?.cultureId || civ?.cultureId || '').toLowerCase();
  if (people.includes('woodland') || /celt|german|frank|english|british|japan|maya|iroquois/.test(cid)) return 'woodland';
  if (people.includes('mountain') || /italic|roman|persian|iran|andean|inca|ethiop|anatol|scot|balk/.test(cid)) return 'mountain';
  if (people.includes('plains') || /steppe|mongol|slav|rus|pol|sinic|chin|french|amer/.test(cid)) return 'plains';
  if (people.includes('coastal') || /aegean|greek|phoenic|venet|iber|portug|ocean|polyn|se_asia/.test(cid)) return 'coastal';
  if (people.includes('desert') || /nile|egypt|mesopot|arab|ottoman|maghreb|west_afric|mali|nubia|indic/.test(cid)) return 'desert';
  if (people.includes('arctic') || /norse|viking|nordic|inuit|finn|arctic|siberia/.test(cid)) return 'arctic';
  const idx = hash32(cid || gp?.name || 'default') % CULTURE_GROUPS.length;
  return CULTURE_GROUPS[idx];
}

/**
 * Deterministic portrait descriptor for any Great Person:
 * 17 generic faces per culture, plus distinct named historical portraits. Lighting variants do not create new identities.
 */
export function forgedPortraitFor(gp, civ) {
  const group = cultureGroupFor(gp, civ);
  const named = gp?.historical === true && NAMED_PORTRAITS.get(gp.portraitName??gp.name);
  if (named) return { src: `./src/assets/portraits/${named}`, group, faceIdx: 0, variant: 0, uniqueIndex: 137 + Number(named.slice(2,4)), style: '', named: true };

  const pilot = resolvePilotPortrait(gp);
  if (pilot) return pilot;

  const key = `${gp?.id || ''}|${gp?.portraitName ?? gp?.name ?? ''}|${gp?.cultureId || civ?.cultureId || ''}`;
  const h = hash32(key);
  const faceIdx = (h % 17) + 1;
  const variant = (h >>> 4) % 8;
  const pad = String(faceIdx).padStart(2, '0');
  let src = faceIdx === 17
    ? `./src/assets/portraits/wo002_${group}.webp`
    : `./src/assets/portraits/${group}_${pad}.webp`;

  // Terrain groups contain unrelated civilizations and historical periods.
  // Prefer visually reviewed culture-specific assets; never choose an unrelated
  // face merely to fill a slot. The generic emblem is a neutral fallback.
  const cid=String(gp?.cultureId||civ?.cultureId||'').toLowerCase();
  const era=gp?.portraitEra||civ?.eraId||'ancient';
  const early=['ancient','bronze','iron'].includes(era);
  const medieval=era==='medieval',renaissance=era==='renaissance',industrial=era==='industrial',modern=era==='modern',future=era==='future';
  // Explicitly reviewed existing paintings, indexed by cultural tradition and period.
  // A blank slot is preferable to a misleading costume or cultural identity.
  const P={
    italic:{early:['mountain_01','mountain_10','coastal_01','wo002_coastal','wo002_mountain'],medieval:['coastal_03','wo002_mountain'],renaissance:['coastal_05','coastal_11','coastal_13'],industrial:['coastal_06','mountain_14'],modern:['coastal_15'],future:['plains_16']},
    aegean:{early:['coastal_01','coastal_09','wo002_coastal','mountain_01','wo002_mountain'],medieval:['coastal_03','wo002_coastal'],renaissance:['coastal_05','coastal_13'],industrial:['coastal_06'],modern:['coastal_15'],future:['plains_16']},
    nile:{early:['desert_02','desert_11'],medieval:['desert_04','desert_07','wo002_desert'],renaissance:['desert_04','desert_07'],industrial:['desert_09'],modern:['desert_12'],future:['desert_15']},
    mesopotamian:{early:['desert_03','mountain_02','wo002_desert'],medieval:['desert_04','desert_07','desert_10'],renaissance:['desert_05','desert_07'],industrial:['desert_09'],modern:['desert_12'],future:['desert_15']},
    levantine:{early:['wo002_desert','wo002_coastal','coastal_10'],medieval:['desert_04','desert_07','desert_10'],renaissance:['desert_05','desert_07'],industrial:['desert_09'],modern:['desert_12'],future:['desert_15']},
    anatolian:{early:['mountain_02','wo002_mountain'],medieval:['mountain_06','mountain_09'],renaissance:['desert_05','mountain_13'],industrial:['desert_09'],modern:['desert_12'],future:['desert_15']},
    iranian:{early:['mountain_02','desert_03','wo002_mountain'],medieval:['mountain_06','mountain_09','mountain_13'],renaissance:['mountain_13','desert_05'],industrial:['desert_09'],future:['desert_15']},
    iberian:{early:['wo002_coastal','wo002_mountain'],medieval:['woodland_03','woodland_04'],renaissance:['coastal_05','coastal_11','coastal_13'],industrial:['coastal_06','coastal_14'],modern:['coastal_15'],future:['plains_16']},
    berber:{early:['desert_08','desert_13','desert_16','wo002_desert'],medieval:['desert_13','desert_04'],renaissance:['desert_13','desert_10'],modern:['desert_13','desert_16'],future:['desert_15']},
    celtic:{early:['woodland_01','woodland_02','woodland_08','wo002_woodland'],medieval:['mountain_05','woodland_03','woodland_04','wo002_woodland'],renaissance:['woodland_07','coastal_11'],industrial:['woodland_12','coastal_06'],modern:['woodland_16','coastal_15'],future:['arctic_14','plains_16']},
    germanic:{early:['woodland_01','woodland_08','wo002_woodland'],medieval:['woodland_03','woodland_04','woodland_05','woodland_10','arctic_01','arctic_03'],renaissance:['woodland_07','coastal_11'],industrial:['woodland_12','plains_09'],modern:['woodland_13','woodland_16'],future:['arctic_14','plains_16']},
    balkan:{early:['wo002_mountain','mountain_10'],medieval:['arctic_07','woodland_05'],renaissance:['plains_03','plains_13'],industrial:['mountain_14','plains_04'],modern:['woodland_16'],future:['plains_16']},
    steppe:{early:['wo002_plains'],medieval:['plains_01','plains_08','wo002_plains'],renaissance:['plains_01','plains_13'],industrial:['arctic_05'],modern:['arctic_05'],future:['plains_12']},
    indic:{early:['coastal_10','wo002_mountain'],medieval:['mountain_06','coastal_10'],renaissance:['mountain_06','mountain_13'],future:['desert_15']},
    sinitic:{medieval:['plains_10'],renaissance:['plains_10','plains_02'],industrial:['plains_02','plains_10'],future:['plains_12','mountain_07']},
    east_asian:{medieval:['woodland_06','woodland_11'],renaissance:['woodland_06','woodland_11','woodland_15'],industrial:['woodland_15'],future:['mountain_07','woodland_14','plains_12']},
    bantu:{early:['mountain_04','desert_14'],medieval:['mountain_08','desert_06','desert_14'],renaissance:['desert_06','mountain_08'],modern:['mountain_15'],future:['coastal_08','coastal_16']},
    andean:{early:['mountain_03','mountain_11'],medieval:['mountain_03','mountain_11'],renaissance:['mountain_03','mountain_11']},
    oceanian:{early:['coastal_04','coastal_12'],medieval:['coastal_04','coastal_12'],renaissance:['coastal_04','coastal_12']},
    austronesian:{early:['coastal_04','coastal_12'],medieval:['coastal_04','coastal_12'],renaissance:['coastal_04','coastal_12']},
    arctic:{early:['arctic_04','arctic_09'],medieval:['arctic_04','arctic_09','arctic_16'],renaissance:['arctic_04','arctic_09','arctic_16'],industrial:['arctic_04','arctic_09'],modern:['arctic_13'],future:['arctic_13']},
  };
  let family=cid;
  if(!P[family]){
    if(/italic|roman/.test(cid))family='italic';else if(/aegean|greek|byzant/.test(cid))family='aegean';
    else if(/egypt|nile/.test(cid))family='nile';else if(/persian|iran/.test(cid))family='iranian';
    else if(/mesopot|arab|abbasid/.test(cid))family='mesopotamian';else if(/anatol|ottoman/.test(cid))family='anatolian';
    else if(/norse|scand|viking|english|british|german/.test(cid))family='germanic';
    else if(/china|chinese|sinitic/.test(cid))family='sinitic';else if(/japan|korea|east_asian/.test(cid))family='east_asian';
    else if(/mali|african|ethiop/.test(cid))family='bantu';else if(/inca|andean/.test(cid))family='andean';
    else if(/mongol|timurid|steppe/.test(cid))family='steppe';else if(/indic|indian|maurya/.test(cid))family='indic';
  }
  const period=early?'early':era;
  let pool=P[family]?.[period]||[];
  // For the ancient Roman/Greek examples, use the known female given names
  // and avoid assigning the female portrait to a male name or vice versa.
  if(early&&(family==='italic'||family==='aegean')){
    const female=/^(Cornelia|Julia|Aemilia|Claudia|Valeria|Octavia|Ismene|Kleobule|Melissa|Phaidra|Xanthippe|Diotima|Praxagora)\b/i.test(gp?.portraitName??gp?.name??'');
    pool=female?['coastal_09']:pool.filter(x=>x!=='coastal_09');
  }
  const presentation=gp?.portraitPresentation||(!gp?.historical?presentationForName(cid,gp?.portraitName??gp?.name):null);
  const coverage={iranian:['modern'],berber:['industrial'],indic:['industrial','modern'],sinitic:['ancient','bronze','iron','modern'],east_asian:['ancient','bronze','iron','modern'],bantu:['industrial'],andean:['industrial','modern','future'],oceanian:['industrial','modern','future'],austronesian:['industrial','modern','future']};
  if(coverage[family]?.includes(era)){
    const sex=presentation==='female'?'f':presentation==='male'?'m':(h%2?'f':'m');
    return {src:'./src/assets/phase104/commander_'+family+'_'+era+'_'+sex+'.webp',group,faceIdx,variant,uniqueIndex:(faceIdx-1)*8+variant+1,style:'',artGap:false};
  }
  let artGap=false;
  if(presentation){
    const same=pool.filter(id=>paintingPresentation(id)===presentation);
    if(same.length)pool=same;
    else{
      // Match the fictional character's authored presentation and period.
      // Generic era art is a temporary gap-fill, NOT a nationality assertion.
      pool=(PERIOD_ART[period]||PERIOD_ART.early).filter(id=>paintingPresentation(id)===presentation);
      artGap=true;
      if(!pool.length)pool=PERIOD_ART.medieval.filter(id=>paintingPresentation(id)===presentation);
    }
  }
  if(pool.length)src='./src/assets/portraits/'+pool[h%pool.length]+'.webp';

  // 8 subtle painterly lighting/mirror variants so 16 base faces yield 128 distinct visual identities per culture
  const filters = [
    'none',
    'contrast(1.06) saturate(1.08)',
    'sepia(0.14) contrast(1.04)',
    'hue-rotate(-8deg) saturate(1.06)',
    'hue-rotate(8deg) brightness(1.03)',
    'contrast(1.08) brightness(0.96)',
    'saturate(0.92) contrast(1.05)',
    'sepia(0.10) hue-rotate(-5deg) contrast(1.06)',
  ];
  const mirror = variant >= 4 ? 'scaleX(-1)' : '';
  const scale = variant % 2 === 1 ? ' scale(1.05)' : '';
  const style = `filter:${filters[variant]};${(mirror || scale) ? `transform:${(mirror + scale).trim()};` : ''}`;
  return { src, group, faceIdx, variant, uniqueIndex: (faceIdx - 1) * 8 + variant + 1, style, artGap };
}

/** Deterministic unique framing & subtle color-grade signature per unit / tech / building ID. */
export function uniquePlateStyle(entityId) {
  const h = hash32(String(entityId || 'x'));
  const v = h % 6;
  const posX = 46 + (h % 9); // 46%..54%
  const posY = 46 + ((h >>> 4) % 9);
  const filt = [
    'none',
    'contrast(1.05) saturate(1.07)',
    'brightness(1.03) contrast(1.03)',
    'hue-rotate(-5deg) saturate(1.05)',
    'hue-rotate(5deg) contrast(1.04)',
    'sepia(0.08) contrast(1.06)',
  ][v];
  return `object-position:${posX}% ${posY}%;filter:${filt};`;
}
