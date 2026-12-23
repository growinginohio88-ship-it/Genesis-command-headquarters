/** Contextual how-to guides: each screen owns its instructions. No generic handbook fallback. */
export const PAGE_HELP=Object.freeze({
 'realm:overview':['Realm overview','Check your population, stability and net resources. Open Government to change your constitution, Missions for optional goals, or Ledger for your detailed economy. AUTO manages delegated departments; review important requests before approving.'],
 'realm:gov':['Government and politics','Compare each government’s effects and requirements. Adopt your first constitution before ending turn zero for free; later changes cost influence and affect stability. Government-specific actions and offices change with your constitution.'],
 'realm:stability':['Stability and corruption','Read the positive and negative modifiers and administrative load. Use lower taxes, integration, governors, laws, infrastructure or political decisions to address their causes. Corruption grows with the size of your realm and with low stability; only technology, laws and decisions reduce it.'],
 'realm:ambitions':['Missions','Choose an optional objective, complete its requirements and claim its displayed reward. Council missions change with eras. You can ignore missions without losing the game.'],
 'realm:chronicle':['National chronicle','Expand a turn range to read important events. Distinguished careers are recorded when service ends. Your chronicle is preserved with your campaign.'],
 'realm:wonders':['World wonders','Select a city and inspect the required technology, construction costs and progress. Queue an eligible wonder; it is unique worldwide, so another nation may finish first. Wonders must be enabled in campaign settings.'],
 'realm:victory':['Victory paths','Compare each enabled victory path and its progress. Fulfil the listed conditions to achieve that outcome; a high legacy score alone does not guarantee victory.'],
 'realm:ages':['Era map','Review the eight eras and their new systems. Research the listed prerequisites and breakthrough to advance your nation. National technology and the world calendar can progress at different speeds.'],
 'realm:path':['Culture and identity','Review your culture and possible national transformations. Choose an eligible identity after meeting its conditions. Transformation changes national identity, not the technology you have learned.'],
 'realm:laws':['Laws and decrees','Enact persistent laws within available law capacity. Repeal or replace laws when eligible. Decrees are paid decisions with immediate or timed effects. Read their influence cost, prerequisites and cooldown before choosing.'],
 'realm:decisions':['National decisions','Choose a decree according to its cost, effects and cooldown. Some projects are permanent and completed once. Review active decisions and their expiry before spending resources.'],
 'realm:colonies':['Colonies','Inspect your overseas territory and integration. Establish or charter a colony where your technology and reach permit. Develop colonies, protect their supply and manage their administrative load.'],
 'realm:ideology':['Ideology','Compare available ideologies and their effects on your nation. Research the required technology and check costs before adopting one. Ideology may change your relations with other nations.'],
 'realm:space':['Space programme','Choose a celestial body and check launch costs, technology and travel time. Once a colony arrives, develop or defend it. Orbital forces and megaprojects have their own requirements and paid actions.'],
 'realm:doomsday':['Doomsday and arms control','Watch global nuclear tension, arsenals and treaties. Arms control can reduce escalation; hostile actions may raise it. Check consequences before authorizing an operation.'],
 'realm:people':['Great People','Inspect a person’s attributes, skills and career. Select an eligible appointment or keep the person in reserve. One person cannot occupy multiple posts.'],
 'realm:council':['Council','Appoint officials to available seats. Attributes and careers influence their bonuses. Enable only the duties you wish to delegate and review important approval requests.'],
 'realm:faith':['Religion','Adopt an available faith, choose a religious stance, appoint clergy and use eligible missions and institutions. Unity, conversion and tolerance affect national stability.'],
 'territory:actions':['Province and city','Open City for buildings, Recruit to train troops or Raise Army to form an eligible garrison force. Integrate conquered land to restore productivity. Read local yields and revolt warnings.'],
 'territory:works':['Provincial improvements','Build roads, rails and eligible improvements. Roads support movement and trade. Check terrain, technology, supply and construction costs before issuing an order.'],
 'territory:info':['Territory details','Inspect ownership, terrain, population, deposits and local conditions. Information outside your current sight may be outdated. Explore or exchange intelligence to learn more.'],
 'cityview:build':['City construction','Choose an available building, review cost, effects and requirements, then queue construction. Work progresses at End Turn; cancel queued projects if needed. Assign a governor for optional automation.'],
 'cityview:recruit':['Garrison and recruitment','Choose eligible land, sea or air units. Set the quantity and select an available destination. Training uses resources and manpower and takes time. Raise formations from completed garrison units.'],
 'cityview:expansion':['City expansion','Grow the city when its population, technology and resources meet the next level requirements. Expansion increases capacity and opens development opportunities. Manage satellite towns below.'],
 'cityview:towns':['Satellite towns','Found towns at eligible road sites, choose their focus and invest in growth. Available sites depend on the territory and city level. Towns supplement the central city.'],
 'cityview:wonders':['City wonders','Review each available wonder’s cost and completion requirements, then queue it in this city. If another nation finishes first, part of your gold and stone is returned.'],
 'cities':['City directory','Expand an owned city to access construction, garrison and expansion controls. Tap its map control to locate it. Review its development and appoint governors as needed.'],
 'military:command':['War command','The whole war on one page. Choose the opponent, how bold you are and who fights: you, your officials with your word, or your officials alone. Each arm has one card with its order and one button. New cards arrive with their technology: guns, fronts, aircraft, drones, missiles and orbit. Below, order single armies; the other tabs hold the details.'],
 'military:army':['Army command','Select a land formation for its roster, organization and orders. Raise forces from trained garrisons and manage fronts or doctrine as technology unlocks them. Watch manpower, supply and upkeep.'],
 'military:fleet':['Fleet command','Select a fleet to inspect its ships, officers, transport and orders. Fleets operate in navigable sea zones; ports support construction and servicing. Naval research unlocks new capabilities.'],
 'military:air':['Air force command','Inspect air groups, bases, recent operations and available missions. Aircraft require operational bases and range. Rebase or assign support when eligible; aircraft cannot occupy land.'],
 'army:roster':['Formation roster','Inspect units, health, strength, experience and service records. Recruit reinforcements through an eligible city; training takes time.'],
 'army:cmd':['Formation organization','Manage officers and the makeup of your formation. Appoint eligible Great People, replenish personnel with manpower, and check costs and facilities for upgrades.'],
 'army:orders':['Land army orders','Choose an available stance or tactical plan and a reachable destination. Attack requires war. Defend, raid or retreat as appropriate. Manual orders override delegation; battles advance over turns.'],
 'army:fleet:orders':['Fleet orders','Select an eligible naval mission and reachable sea zone or port. Check readiness, transport and ship capabilities. Naval tactics are separate from land tactics.'],
 'army:air:orders':['Air group orders','Rebase to an eligible city within range or assign support to a front when unlocked. Check base capacity and commanders. Air groups cannot capture provinces.'],
 'army:foreign':['Foreign formation intelligence','Review the estimated composition and last-known location of another nation’s formation. Fog of war may hide exact numbers or movement. You cannot command foreign forces.'],
 'armory:army':['Army armory','Select a land formation and compare rearm, upgrade or reinforcement options. These consume resources and require appropriate facilities and technology.'],
 'armory:fleet':['Naval armory','Select a fleet and compare ship refits and upgrades. Check port, technology and resource requirements before spending.'],
 'armory:air':['Air armory','Select an air group to review aircraft upgrades, refits and replenishment. Operational bases and research determine which actions are available.'],
 'research':['Technology and research','Choose an era tab, tap a technology and read its requirements. Research Now selects an available technology; Research Path plans the prerequisites. Research progresses over turns. Pinch to zoom or use the tree controls.'],
 'diplomacy:all':['Known nations','Select a known nation to see its relations and diplomatic actions. Trade, alliances and war have requirements and consequences. Unmet nations are not available for diplomacy.'],
 'diplomacy:nation':['Diplomatic relations','Review opinion and agreements. Choose a treaty or proposal; the other nation may refuse. Declare war with an eligible war goal or negotiate peace during conflict. Check costs before acting.'],
 'diplomacy:orgs':['International organizations','Review membership and requirements. Found, join or leave eligible organizations using the available actions. Membership and alliances are separate relationships.'],
 'diplomacy:offers':['Diplomatic offers','Review the sender, type and expiry. Accept or decline using the corresponding button. Expired or invalid offers cannot be accepted.'],
 'news:front':['Newspaper front page','Read the latest visible headlines. Navigate retained issues to see earlier news. Choose Battles, Your Nation or The World for focused coverage.'],
 'news:battles':['Battle reports','Review visible battle results, losses and outcomes. Open a report to inspect its details. Intelligence limits what you know about foreign engagements.'],
 'news:mine':['Your nation’s news','Read events involving your nation, including construction, diplomacy and war. Open World History for important records spanning the campaign.'],
 'news:world':['World news','Read public and intelligence-visible foreign events. Fog of war and intelligence agreements determine what you can learn.'],
 'victory':['Victory paths','Compare enabled victory conditions, their requirements and current progress. Plan toward one of the paths; legacy score alone is not a victory condition.'],
 'history':['World history','Expand turn ranges to read important national events. Distinguished careers appear below. Open the menu’s World History Timelapse to replay territorial changes.'],
 'era-map':['Era map','Inspect all eight eras and their major unlocks. Check the research and breakthrough needed for the next national era. The world calendar is separate from national technological progress.']
});
const defaults={realm:'overview',territory:'info',cityview:'build',military:'command',army:'roster',armory:'army',diplomacy:'all',news:'front'};
export function pageHelpFor(panel,tabs={},context={}){
 let key=panel;
 if(panel==='cityview')key='cityview:'+(context.cityPage||'build');
 else if(panel==='army'&&context.foreign)key='army:foreign';
 else if(panel==='army'&&tabs.army==='orders'&&['fleet','air'].includes(context.domain))key='army:'+context.domain+':orders';
 else if(panel==='diplomacy'&&context.selectedNation&&(!tabs.diplomacy||tabs.diplomacy==='all'))key='diplomacy:nation';
 else if(defaults[panel])key=panel+':'+(tabs[panel]||defaults[panel]);
 const entry=PAGE_HELP[key];if(!entry)return null;
 return {key,title:entry[0],text:entry[1]};
}
