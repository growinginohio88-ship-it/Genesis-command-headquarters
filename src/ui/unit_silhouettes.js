/**
 * Honor of Empires — Build 2.2 Cultural & Era-Unique Map Unit Silhouettes.
 * Draws crisp, unmistakable miniature silhouettes on map counters & flying air patrols
 * tailored to both unit makeup (Tank, Infantry, Cavalry, Artillery, Mech, Fighter, Bomber, Ship)
 * and nation/culture identity (German Panzer/Stuka, Japanese Samurai/Zero, British Redcoat/Spitfire,
 * Roman Legionary, Mongol Horse-Archer, Soviet T-34, US Abrams/Stealth, Future Walker/Starfighter).
 */
import { UNIT_BY_ID } from '../data/rules.js';

export function nationStyleOf(civ) {
  const n = ((civ?.displayName || '') + ' ' + (civ?.nationId || '') + ' ' + (civ?.cultureId || '')).toLowerCase();
  if (/german|pruss|teuton|reich|austria|bavaria/.test(n)) return 'german';
  if (/japan|shogun|yamato|edo|nippon/.test(n)) return 'japanese';
  if (/brit|engla|scot|united kingdom|commonwealth/.test(n)) return 'british';
  if (/rome|roman|latin|byzant|ital/.test(n)) return 'roman';
  if (/russia|soviet|muscov|tsar|slav/.test(n)) return 'russian';
  if (/america|united states|usa|union/.test(n)) return 'american';
  if (/france|french|frank|gaul|napoleon/.test(n)) return 'french';
  if (/mongol|steppe|hun|turk|ottoman|tatar|khagan/.test(n)) return 'steppe';
  if (/china|ming|qing|han|tang|sinitic|korea/.test(n)) return 'east_asian';
  if (/arab|egypt|persia|iran|mamluk|caliph|morocco/.test(n)) return 'mena';
  if (/zulu|ethiop|mali|bantu|africa|aztec|maya|inca/.test(n)) return 'tribal_shield';
  return 'generic';
}

/** Determine the dominant visual archetype of an army from its live unit makeup. */
export function dominantArchetype(army) {
  const units = army?.units || {};
  let bestId = null, bestScore = -1;
  for (const [uid, cnt] of Object.entries(units)) {
    if (cnt <= 0) continue;
    const d = UNIT_BY_ID[uid]; if (!d) continue;
    const weight = cnt * (d.role === 'support' ? 0.4 : 1) * ((d.attack || 1) + (d.defense || 1));
    if (weight > bestScore) { bestScore = weight; bestId = uid; }
  }
  const d = bestId ? UNIT_BY_ID[bestId] : null;
  if (!d) return { kind: 'inf', era: 'ancient', id: '' };
  if (/walker|mech|titan/.test(d.id)) return { kind: 'walker', era: d.era, id: d.id };
  if (/hover_tank|grav/.test(d.id)) return { kind: 'hover_tank', era: d.era, id: d.id };
  if (/powered_armour|exo|odst|cyber_shock/.test(d.id)) return { kind: 'exo', era: d.era, id: d.id };
  if (d.role === 'armor' || /tank|landship/.test(d.id)) return { kind: 'tank', era: d.era, id: d.id };
  if (d.role === 'elephant') return { kind: 'elephant', era: d.era, id: d.id };
  if (d.role === 'art' || d.role === 'siege') return { kind: 'artillery', era: d.era, id: d.id };
  if (d.role === 'cav' || d.role === 'lightcav' || d.mounted) return { kind: 'cavalry', era: d.era, id: d.id };
  if (d.role === 'ranged' || d.role === 'at') return { kind: 'ranged', era: d.era, id: d.id };
  if (d.role === 'aa') return { kind: 'aa', era: d.era, id: d.id };
  if (d.role === 'gunship') return { kind: 'gunship', era: d.era, id: d.id };
  if (d.role === 'spear') return { kind: 'spear', era: d.era, id: d.id };
  return { kind: 'inf', era: d.era, id: d.id };
}

/**
 * Draw a crisp cultural/era unit silhouette inside a small box centered at (cx, cy) of radius `r`.
 */
export function drawUnitSilhouette(ctx, army, civ, cx, cy, r) {
  const style = nationStyleOf(civ);
  const arch = dominantArchetype(army);
  ctx.save();
  ctx.translate(cx, cy);
  ctx.strokeStyle = '#18140d';
  ctx.fillStyle = '#18140d';
  ctx.lineWidth = 1.2;

  if (arch.kind === 'tank' || arch.kind === 'hover_tank') {
    // Distinct tank silhouettes: German angular Panzer/Tiger, Soviet sloped T-34, British rhomboid, Hover-Tank
    if (arch.kind === 'hover_tank') {
      ctx.beginPath();
      ctx.moveTo(-r * 0.9, r * 0.15); ctx.lineTo(-r * 0.5, -r * 0.35); ctx.lineTo(r * 0.65, -r * 0.35);
      ctx.lineTo(r * 0.95, r * 0.15); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#65e0ff'; ctx.lineWidth = 1.1;
      ctx.beginPath(); ctx.moveTo(-r * 0.75, r * 0.42); ctx.lineTo(r * 0.75, r * 0.42); ctx.stroke();
    } else if (style === 'german') {
      // Boxy Panzer/Tiger hull + long 88mm barrel
      ctx.fillRect(-r * 0.85, 0, r * 1.65, r * 0.52);
      ctx.fillRect(-r * 0.48, -r * 0.42, r * 0.92, r * 0.44);
      ctx.beginPath(); ctx.moveTo(r * 0.44, -r * 0.22); ctx.lineTo(r * 1.05, -r * 0.22); ctx.stroke();
    } else if (style === 'russian') {
      // Sloped T-34 glacis & rounded forward turret
      ctx.beginPath();
      ctx.moveTo(-r * 0.85, r * 0.48); ctx.lineTo(-r * 0.72, 0); ctx.lineTo(r * 0.52, 0);
      ctx.lineTo(r * 0.88, r * 0.48); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.arc(0, -r * 0.2, r * 0.34, Math.PI, 0); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.28, -r * 0.24); ctx.lineTo(r * 1.0, -r * 0.3); ctx.stroke();
    } else {
      // Classic MBT / Sherman / Abrams silhouette
      ctx.fillRect(-r * 0.82, r * 0.05, r * 1.64, r * 0.45);
      ctx.beginPath(); ctx.moveTo(-r * 0.4, 0.05); ctx.lineTo(-r * 0.25, -r * 0.38); ctx.lineTo(r * 0.35, -r * 0.38); ctx.lineTo(r * 0.5, 0.05); ctx.closePath(); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r * 0.38, -r * 0.22); ctx.lineTo(r * 1.02, -r * 0.22); ctx.stroke();
    }
  } else if (arch.kind === 'walker') {
    // Original Armored Siege Strider silhouette (hex-dome hull + shoulder rail-pod + bipedal legs)
    ctx.beginPath();
    ctx.moveTo(-r * 0.42, -r * 0.52); ctx.lineTo(r * 0.22, -r * 0.62);
    ctx.lineTo(r * 0.52, -r * 0.32); ctx.lineTo(r * 0.40, -r * 0.02);
    ctx.lineTo(-r * 0.38, -r * 0.02); ctx.closePath();
    ctx.fill(); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(r * 0.15, -r * 0.42); ctx.lineTo(r * 0.82, -r * 0.46);
    ctx.moveTo(-r * 0.22, -r * 0.02); ctx.lineTo(-r * 0.40, r * 0.34); ctx.lineTo(-r * 0.26, r * 0.72);
    ctx.moveTo(r * 0.20, -r * 0.02); ctx.lineTo(r * 0.08, r * 0.36); ctx.lineTo(r * 0.28, r * 0.72);
    ctx.stroke();
  } else if (arch.kind === 'exo') {
    // Sci-fi Exo-Trooper helmet visor
    ctx.beginPath(); ctx.arc(0, -r * 0.05, r * 0.58, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#65e0ff';
    ctx.fillRect(-r * 0.38, -r * 0.18, r * 0.76, r * 0.22);
  } else if (arch.kind === 'artillery') {
    // Wheeled cannon / howitzer barrel
    ctx.beginPath(); ctx.arc(-r * 0.2, r * 0.22, r * 0.34, 0, Math.PI * 2); ctx.stroke();
    ctx.lineWidth = 2.0;
    ctx.beginPath(); ctx.moveTo(-r * 0.45, r * 0.15); ctx.lineTo(r * 0.85, -r * 0.45); ctx.stroke();
  } else if (arch.kind === 'cavalry') {
    // Cultural horse / lance / steppe bow crest
    ctx.beginPath();
    ctx.moveTo(-r * 0.65, r * 0.45); ctx.lineTo(-r * 0.35, -r * 0.15);
    ctx.lineTo(r * 0.35, -r * 0.15); ctx.lineTo(r * 0.65, -r * 0.55);
    ctx.lineTo(r * 0.78, -r * 0.3); ctx.lineTo(r * 0.45, r * 0.45);
    ctx.stroke();
    // Lance diagonal
    ctx.beginPath(); ctx.moveTo(-r * 0.7, r * 0.5); ctx.lineTo(r * 0.8, -r * 0.6); ctx.stroke();
  } else if (arch.kind === 'elephant') {
    ctx.beginPath(); ctx.arc(-r * 0.1, 0, r * 0.45, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.moveTo(r * 0.3, -r * 0.1); ctx.quadraticCurveTo(r * 0.85, 0, r * 0.65, r * 0.55); ctx.stroke();
  } else if (style === 'japanese' && (arch.era === 'medieval' || arch.era === 'renaissance' || arch.era === 'iron')) {
    // Samurai Kabuto helmet with crescent kuwagata horns!
    ctx.beginPath(); ctx.arc(0, r * 0.15, r * 0.52, Math.PI, 0); ctx.fill();
    ctx.strokeStyle = '#f6e3a1'; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(0, -r * 0.35, r * 0.45, 0.25 * Math.PI, 0.75 * Math.PI); ctx.stroke();
  } else if (style === 'british' && (arch.era === 'renaissance' || arch.era === 'industrial')) {
    // British Redcoat tall shako / bearskin + crossed bayonets
    ctx.fillStyle = '#b91c1c';
    ctx.fillRect(-r * 0.38, -r * 0.1, r * 0.76, r * 0.65);
    ctx.fillStyle = '#18140d';
    ctx.fillRect(-r * 0.32, -r * 0.68, r * 0.64, r * 0.58);
  } else if (style === 'roman' && (arch.era === 'iron' || arch.era === 'bronze' || arch.era === 'ancient')) {
    // Roman Scutum rectangular shield with boss
    ctx.fillStyle = '#991b1b';
    ctx.fillRect(-r * 0.45, -r * 0.62, r * 0.9, r * 1.24);
    ctx.strokeStyle = '#f6e3a1'; ctx.strokeRect(-r * 0.45, -r * 0.62, r * 0.9, r * 1.24);
    ctx.fillStyle = '#f6e3a1'; ctx.beginPath(); ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2); ctx.fill();
  } else if (arch.kind === 'ranged') {
    // Bow / rifle crosshairs
    ctx.beginPath(); ctx.arc(-r * 0.15, 0, r * 0.55, -1.1, 1.1); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r * 0.55, 0); ctx.lineTo(r * 0.75, 0); ctx.stroke();
  } else {
    // Standard infantry crossed swords / bayonet X
    ctx.beginPath();
    ctx.moveTo(-r * 0.6, -r * 0.55); ctx.lineTo(r * 0.6, r * 0.55);
    ctx.moveTo(r * 0.6, -r * 0.55); ctx.lineTo(-r * 0.6, r * 0.55);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw an animated flying aircraft silhouette (Spitfire, Zero, Stuka, Stealth Jet, Starfighter)
 * rotated along its flight heading `ang`.
 */
export function drawAircraftSprite(ctx, x, y, ang, eraId, civ, scale = 1) {
  const style = nationStyleOf(civ);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(ang);
  ctx.scale(scale, scale);

  // Subtle drop shadow offset below plane
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath(); ctx.ellipse(2, 6, 5, 2, 0, 0, Math.PI * 2); ctx.fill();

  const future = eraId === 'future';
  const modern = eraId === 'modern';
  if (future) {
    // Original Forward-Swept Delta Exo-Interceptor silhouette
    ctx.fillStyle = '#e6f2ff';
    ctx.strokeStyle = '#141a24'; ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(9.5, 0); ctx.lineTo(2.2, -2.4); ctx.lineTo(4.0, -7.8); ctx.lineTo(-4.2, -3.2);
    ctx.lineTo(-7.2, -1.2); ctx.lineTo(-5.6, 0); ctx.lineTo(-7.2, 1.2);
    ctx.lineTo(-4.2, 3.2); ctx.lineTo(4.0, 7.8); ctx.lineTo(2.2, 2.4); ctx.closePath();
    ctx.fill(); ctx.stroke();
    // Twin cyan ion thrusters
    ctx.fillStyle = '#5ce1ff';
    ctx.beginPath(); ctx.arc(-6.8, -1.3, 1.3, 0, Math.PI * 2); ctx.arc(-6.8, 1.3, 1.3, 0, Math.PI * 2); ctx.fill();
  } else if (modern) {
    // Swept-wing Jet / Stealth Fighter
    ctx.fillStyle = style === 'russian' ? '#9aa9b8' : style === 'japanese' ? '#e2e8f0' : '#cbd5e1';
    ctx.strokeStyle = '#11161f'; ctx.lineWidth = 0.85;
    ctx.beginPath();
    ctx.moveTo(8.5, 0); ctx.lineTo(-2, -6.5); ctx.lineTo(-6.5, -5); ctx.lineTo(-4, -1.2);
    ctx.lineTo(-7, -2.5); ctx.lineTo(-7, 2.5); ctx.lineTo(-4, 1.2);
    ctx.lineTo(-6.5, 5); ctx.lineTo(-2, 6.5); ctx.closePath();
    ctx.fill(); ctx.stroke();
  } else {
    // WWII / Industrial Prop Fighter (Spitfire / Zero / Bf-109 / Stuka)
    ctx.fillStyle = style === 'german' ? '#6c757d' : style === 'japanese' ? '#d8decb' : style === 'british' ? '#7c8b68' : '#b8c0c8';
    ctx.strokeStyle = '#151515'; ctx.lineWidth = 0.8;
    // Fuselage
    ctx.beginPath(); ctx.moveTo(7.5, 0); ctx.lineTo(-6.5, -1.3); ctx.lineTo(-6.5, 1.3); ctx.closePath(); ctx.fill(); ctx.stroke();
    // Wings
    ctx.beginPath(); ctx.ellipse(0.5, 0, 2.2, 6.8, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    // Tailplane
    ctx.fillRect(-6.5, -2.8, 1.8, 5.6);
    // Cultural wing roundel!
    if (style === 'japanese') {
      ctx.fillStyle = '#dc2626';
      ctx.beginPath(); ctx.arc(0.5, -4, 1.3, 0, Math.PI * 2); ctx.arc(0.5, 4, 1.3, 0, Math.PI * 2); ctx.fill();
    } else if (style === 'british') {
      ctx.fillStyle = '#1d4ed8';
      ctx.beginPath(); ctx.arc(0.5, -4, 1.3, 0, Math.PI * 2); ctx.arc(0.5, 4, 1.3, 0, Math.PI * 2); ctx.fill();
    } else if (style === 'german') {
      ctx.fillStyle = '#111';
      ctx.fillRect(-0.3, -4.7, 1.6, 1.6); ctx.fillRect(-0.3, 3.1, 1.6, 1.6);
    }
  }
  ctx.restore();
}
