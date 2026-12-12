/** Institutional integrity, not an inherent moral ranking of peoples or faiths. */
export const CORRUPTION_GOVERNMENTS=Object.freeze({
 tribal_council:[4,'patronage','clan accountability'],tribal_despotism:[12,'military','direct discipline'],
 tribal_horde:[8,'military','confederate oversight'],chiefdom:[7,'patronage','local elders'],
 theocracy:[6,'faith','clerical accountability'],city_state:[8,'trade','merchant oversight'],
 despotic_empire:[12,'occupation','central inspection'],monarchy:[7,'patronage','royal courts'],
 republic:[5,'patronage','civic oversight'],absolute_monarchy:[10,'patronage','royal inspection'],
 constitutional_monarchy:[3,'patronage','institutional oversight'],democratic_republic:[3,'trade','public scrutiny'],
 vanguard_state:[8,'patronage','party discipline'],military_junta:[10,'military','military discipline'],
 corporate_directorate:[9,'trade','financial audit'],planetary_hegemony:[7,'occupation','regional oversight'],
 synth_collective:[4,'research','algorithmic auditing'],feudal_monarchy:[10,'occupation','local stewardship']
});
export const CORRUPTION_CULTURES=Object.freeze({
 'Woodland People':['patronage','elders and local stewardship','elders_council'],
 'Mountain People':['occupation','provincial inspection','civil_service'],
 'Plains People':['military','accountable muster rolls','code_of_laws'],
 'Coastal People':['trade','port and customs records','currency'],
 'Desert People':['trade','caravan accounts','accounting'],
 'Arctic People':['military','community supply records','writing']
});
export const CORRUPTION_FAITHS=Object.freeze({
 folk:['community accountability','patronage','elders_council'],pagan:['temple accounts','faith','writing'],
 dharmic:['ethical instruction','faith','philosophy'],abrahamic:['religious accountability','faith','code_of_laws'],
 iranic:['ethical administration','faith','philosophy'],east_asian:['ethical scholarship','research','civil_service'],
 secular:['public accountability','research','printing_press']
});
// Each faith has a distinct institutional practice. All use the same maximum
// oversight bonus; access depends on historical institutions and research, not identity.
export const CORRUPTION_FAITH_PRACTICES=Object.freeze({
 REL_ANIMISM:['elders as witnesses','elders_council'],REL_SKY_FATHER:['oath and muster records','elders_council'],
 REL_EARTH_MOTHER:['communal storehouse accounts','writing'],REL_AFRICAN:['community councils','elders_council'],
 REL_SOLAR:['temple treasury records','writing'],REL_MESOPOTAMIAN:['scribed temple accounts','writing'],
 REL_VEDIC:['ethical instruction','philosophy'],REL_MESOAMERICAN:['tribute accounting','writing'],REL_ANDEAN:['communal tribute oversight','census'],
 REL_JUDAISM:['legal and communal accountability','code_of_laws'],REL_HELLENIC:['civic magistrates','statecraft'],
 REL_ZOROASTRIAN:['ethical public service','philosophy'],REL_DRUIDIC:['council arbitration','elders_council'],
 REL_NORSE:['assembly witnesses','elders_council'],REL_HINDUISM:['ethical administration','philosophy'],
 REL_BUDDHISM:['monastic accountability','philosophy'],REL_JAINISM:['ethical commerce','currency'],
 REL_CONFUCIAN:['merit and civil examinations','civil_service'],REL_TAOISM:['ethical scholarship','philosophy'],
 REL_SHINTO:['institutional stewardship','writing'],REL_ABRAHAMIC_CHR:['community stewardship','code_of_laws'],
 REL_CATHOLIC:['diocesan records','theology'],REL_ORTHODOX:['synodal accountability','theology'],
 REL_ABRAHAMIC_ISL:['charitable and commercial accounts','currency'],REL_SUNNI:['legal scholarship','scholasticism'],
 REL_SHIA:['scholarly oversight','scholasticism'],REL_PROTESTANT:['public scripture and records','printing_press'],
 REL_SIKHISM:['community stewardship and service','printing_press'],REL_SECULAR:['public scrutiny','printing_press']
});
export const CORRUPTION_TECHS=Object.freeze({elders_council:2,writing:2,census:2,code_of_laws:3,accounting:3,civil_service:4,statecraft:2,printing_press:3,bureaucracy:3,state_bureaus:2,telegraph:2,computers:3,internet:3,planetary_governance:4,neural_networks:3});
export const CORRUPTION_LAW_MODS=Object.freeze({clan_assemblies:3,press_freedom:4,provincial_administration:4,professional_army:2,central_bank:2,religious_tolerance:2,censorship:-3,harsh_rule:-3,coin_debasement:-3,land_grants:-2,serfdom:-2});
export const CORRUPTION_LAWS=[
 {id:'public_accounts',name:'Public Accounts',category:'administration',requires:'elders_council',group:'integrity_policy',effects:{corruptionResistance:8,goldPct:-2},text:'Local accounts and independent witnesses reduce corruption pressure by 8; −2% gold for oversight.'},
 {id:'merit_appointments',name:'Merit Appointments',category:'administration',requires:'civil_service',group:'integrity_policy',effects:{corruptionResistance:13,influence:-0.2},text:'Merit-based appointments reduce corruption pressure by 13; −0.2 influence/year.'},
 {id:'transparent_contracts',name:'Transparent Contracts',category:'administration',requires:'printing_press',group:'integrity_policy',effects:{corruptionResistance:17,goldPct:-3},text:'Open records and independent audits reduce corruption pressure by 17; −3% gold.'},
 {id:'patronage_networks',name:'Patronage Networks',category:'administration',requires:'elders_council',group:'integrity_policy',effects:{corruptionResistance:-10,influence:0.3,buildSpeed:5},text:'Expedite appointments and contracts: +0.3 influence/year, +5% construction speed, +10 corruption pressure.'}
];
export const CORRUPTION_DECISIONS=[
 {id:'integrity_inquiry',name:'Investigate Corruption',category:'administration',requires:'elders_council',cost:{gold:25,influence:10},scaleByEra:true,cooldown:10,special:'corruption_inquiry',text:'Expose abuse and recover oversight. Reduce corruption by 8 and end the active scandal.'},
 {id:'integrity_reform',name:'Administrative Integrity Reform',category:'administration',requires:'code_of_laws',cost:{gold:60,influence:20},scaleByEra:true,cooldown:18,turns:12,special:'corruption_reform',effects:{corruptionResistance:12},text:'Reduce corruption by 12, end the active scandal and reduce pressure by 12 for 12 turns.'},
 {id:'integrity_pay',name:'Fund Official Salaries',category:'administration',requires:'currency',cost:{gold:75,influence:5},scaleByEra:true,cooldown:16,turns:12,special:'corruption_pay',effects:{corruptionResistance:15},text:'Reduce corruption by 5 and lower pressure by 15 for 12 turns; pay officials in advance.'},
 {id:'integrity_purge',name:'Dismiss Corrupt Officials',category:'administration',requires:'code_of_laws',cost:{influence:18},scaleByEra:true,cooldown:18,turns:5,special:'corruption_purge',effects:{stability:-5},text:'Reduce corruption by 18 and end the scandal, at a cost of 5 stability for 5 turns.'},
 {id:'integrity_faith',name:'Institutional Accountability',category:'administration',requires:'mysticism',cost:{gold:30,influence:12},scaleByEra:true,cooldown:14,turns:10,special:'corruption_faith',effects:{corruptionResistance:10},text:'Faith institutions and clergy or civic ethical leaders strengthen accountability; reduce corruption by 7 and pressure by 10 for 10 turns.'}
];
export const CORRUPTION_EVENTS=Object.freeze({
 patronage:['Favoritism exposed','influence'],trade:['Treasury and customs scandal','gold'],military:['Military procurement scandal','military'],
 occupation:['Provincial extortion exposed','occupation'],faith:['Institutional misconduct exposed','faith'],research:['Research funds misused','research']
});
