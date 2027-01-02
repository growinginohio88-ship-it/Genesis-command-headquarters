import { shortDuration } from './util.js';
export const DIPLOMACY_OFFER_LIFETIME_TURNS = 12;
export function offerExpiresTurn(createdOnTurn, state = null) {
  if (!Number.isFinite(createdOnTurn)) throw new TypeError('createdOnTurn must be a finite turn number');
  return createdOnTurn + shortDuration(state,DIPLOMACY_OFFER_LIFETIME_TURNS);
}
export function isOfferExpired(offer, currentTurn) {
  return !Number.isFinite(offer?.expiresTurn) || offer.expiresTurn <= currentTurn;
}