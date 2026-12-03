import test from 'node:test';
import assert from 'node:assert/strict';
import { DIPLOMACY_OFFER_LIFETIME_TURNS, offerExpiresTurn, isOfferExpired } from '../honor-of-empires/web/src/sim/diplomacy_offers.js';
import { readFileSync } from 'node:fs';
const main=readFileSync(new URL('../honor-of-empires/web/src/ui/main.js',import.meta.url),'utf8');
test('diplomatic offers last twelve turns and expire at the exclusive boundary',()=>{
 assert.equal(DIPLOMACY_OFFER_LIFETIME_TURNS,12);
 assert.equal(offerExpiresTurn(10),22);
 assert.equal(isOfferExpired({expiresTurn:22},21),false);
 assert.equal(isOfferExpired({expiresTurn:22},22),true);
 assert.equal(isOfferExpired({expiresTurn:22},23),true);
 assert.equal(isOfferExpired({},10),true);
});
test('Android Back closes an open panel before opening menu exit confirmation',()=>{
 assert.match(main,/document\.querySelectorAll\('\.panel\.open'\)/);
 assert.match(main,/if \(panels\['panel-exit'\]\) \{ openPanel\('panel-exit'\); return true; \}/);
 assert.doesNotMatch(main,/some\(p => !p\.hidden\)/);
});
