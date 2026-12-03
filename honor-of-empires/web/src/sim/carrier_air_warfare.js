/**
 * Carrier air-wing accounting. Carrier aircraft are abstracted as an embarked air group,
 * not separate land-based units. Losses persist on the fleet and recover only in a friendly port.
 */
const clamp = (value, min, max) => Math.max(min, Math.min(max, Number.isFinite(value) ? value : min));

export function carrierAirPower(units, unitById, loss = 0, knows = () => true) {
  let fighters = 0, bombers = 0, fighterPower = 0, bomberPower = 0;
  let radius = 0, bomberRadius = 0, carrierShips = 0;
  for (const [unitId, rawCount] of Object.entries(units || {})) {
    const count = Math.max(0, Math.floor(rawCount || 0));
    const wing = unitById[unitId]?.carrierAir;
    if (!count || !wing) continue;
    const requirements = wing.requiresTech || [];
    if (!requirements.every(knows)) continue;
    carrierShips += count;
    fighters += (wing.fighters || 0) * count;
    bombers += (wing.bombers || 0) * count;
    fighterPower += (wing.fighterPower || 0) * count;
    bomberPower += (wing.bomberPower || 0) * count;
    radius = Math.max(radius, wing.radius || 0);
    bomberRadius = Math.max(bomberRadius, wing.bomberRadius || 0);
  }
  const readiness = 1 - clamp(loss, 0, 0.85);
  return {
    carrierShips,
    fighters: Math.floor(fighters * readiness),
    bombers: Math.floor(bombers * readiness),
    aircraft: Math.floor((fighters + bombers) * readiness),
    fight: fighterPower * readiness,
    bomb: bomberPower * readiness,
    radius,
    bradius: bomberRadius,
    readiness,
  };
}

export function applyCarrierAirLoss(army, lossShare, unitById, knows = () => true) {
  if (!army || !(lossShare > 0)) return 0;
  const before = carrierAirPower(army.units, unitById, army.carrierAirLoss, knows).aircraft;
  const addedLoss = clamp(lossShare * 0.35, 0, 0.25);
  army.carrierAirLoss = clamp((army.carrierAirLoss || 0) + addedLoss, 0, 0.85);
  const after = carrierAirPower(army.units, unitById, army.carrierAirLoss, knows).aircraft;
  return Math.max(0, before - after);
}

export function recoverCarrierAirWing(army, recovery = 0.12) {
  if (!army || !(army.carrierAirLoss > 0)) return 0;
  const before = army.carrierAirLoss;
  army.carrierAirLoss = Math.max(0, before - clamp(recovery, 0, 0.5));
  return before - army.carrierAirLoss;
}
