/**
 * Named conflicts (27 Dec 2026): the wars that hang over a historical start, as branched events. Nothing here is fated.
 * The nation named first (a) has the first move, the other (b) may see it coming, everybody else can take a side.
 * Either side can be the player's; a computer ruler decides by temperament and strength (sim/conflicts.js).
 *
 * One entry: { id, era, a, b, from, to, title, a: card, w: card after war, p: card after pressure, b: card, history?, art }.
 *   card = [subtitle, text, [first label, second label, third label]]
 * Side names are those of sim/world.js historicalRealms. '*strong' and '*weak' are cast from the world as it stands, so
 * those conflicts can also come up in a campaign that began in an earlier age.
 * Writing rules: present tense, no real person named, both sides given their own reasons, no claim about how it ends.
 */
const C = (id, era, a, b, from, to, title, cards, art, extra = {}) => ({ id, era, a, b, from, to, title, cards, art, ...extra });

export const CONFLICTS = [
  // ---------------------------------------------------------------- 2026
  C('ukraine', 'modern', 'Russian Federation', 'Ukraine', 3, 16, 'The Eastern Front', {
    a: ['Columns at the Border', 'Your staff lays the map on the table. The divisions are in place. {partner} will not bend, and the generals want an answer tonight: go, wait, or go home.', ['Give the order', 'Keep the pressure on', 'Bring the divisions home']],
    w: ['The War Will Not End', 'It was to be over in weeks. The front has set hard, the coffins come home by night, and {partner} still stands. Your generals ask for more men. Your bankers ask for peace.', ['One more offensive', 'Offer terms', 'Pull back to our border']],
    p: ['The Price of Pressure', 'The divisions still wait at the border and cost a fortune each week. {partner} is digging in, and its friends are sending arms.', ['Now or never', 'Meet in a neutral capital', 'Stand the army down']],
    b: ['Engines in the Night', 'Satellites show columns massing on your border with {partner}. The capital is quiet. People fill bathtubs with water and wait for you to speak.', ['Call up everyone', 'Offer talks on neutrality', 'Hit the columns first']],
  }, ['tree_coalition_mobilization', 'tree_modern_reconstruction']),
  C('taiwan', 'modern', "People's Republic of China", 'Taiwan', 8, 34, 'The Strait', {
    a: ['A Hundred Miles of Water', 'The exercise around {partner} has been running for nine days. The admirals say it can end as a drill or as a landing. The world is watching the same satellite pictures as you.', ['Turn the drill into a landing', 'Close the shipping lanes', 'End the exercise']],
    w: ['Beachheads', 'The first wave is ashore. Ports burn on both sides of the water, and the factories that make the world’s chips have gone dark.', ['Send the second wave', 'Offer a settlement', 'Bring the fleet home']],
    p: ['The Quiet Blockade', 'No shot has been fired. Insurers will no longer cover a ship bound for {partner}, and markets everywhere are falling, yours included.', ['Land now', 'Open a back channel', 'Reopen the lanes']],
    b: ['The Horizon Is Full of Ships', 'The exercise has not ended. Tankers are turning around. Schoolchildren are being shown the way to the shelters.', ['Man the coast', 'Propose talks without conditions', 'Sink the first ship that crosses the line']],
  }, ['tree_ww2_cuba', 'tree_modern_rivalry']),
  C('korea', 'modern', 'North Korea', 'Republic of Korea', 10, 44, 'The Thirty-Eighth Parallel', {
    a: ['Loudspeakers', 'A patrol has vanished in the zone between the two armies. {partner} says it was a mine. Your guns have been trained on its capital for seventy years.', ['Open fire', 'Put the guns on alert', 'Ask for a joint inquiry']],
    w: ['Seventy Years in One Night', 'The armistice is over. Both capitals are within range of each other’s guns, and both are burning.', ['Break through', 'Ask for a new armistice', 'Go back behind the line']],
    p: ['The Hotline Rings', '{partner} has answered your alert with one of its own. An officer on the hotline asks, very politely, what you want.', ['War', 'A summit at the border', 'Nothing at all']],
    b: ['Sirens in the Subway', 'The north says its patrol was murdered. Ten million people live within range of its guns, and they are all looking at their phones.', ['Raise the alert', 'Offer an inquiry and food aid', 'Take out the guns']],
  }, ['tree_border_envoys', 'tree_modern_rivalry']),
  C('kashmir', 'modern', 'Republic of India', 'Islamic Republic of Pakistan', 6, 30, 'The Line of Control', {
    a: ['Snow and Gunfire', 'Gunmen have attacked a convoy in the mountains. Your ministers say the trail leads to {partner}. {partner} denies it. Both of you own weapons nobody wants to name.', ['Cross the line', 'Demand the men', 'Investigate first']],
    w: ['The Highest Battlefield', 'Men are fighting where it is hard to breathe. Both staffs have opened the drawer with the other plans in it.', ['Take the pass', 'Agree on a ceasefire', 'Return to the line']],
    p: ['No Answer', 'The trail has gone cold and so have the talks. Crowds in your cities want to know why nothing has been done.', ['Strike the camps', 'Share the evidence', 'Let it rest']],
    b: ['They Blame Us', 'A convoy has been attacked across the line and {partner} blames you. Its armor is moving. Your own generals did not wait for orders.', ['Reinforce the passes', 'Offer to investigate together', 'Strike before they do']],
  }, ['tree_frontier_council', 'tree_border_pact']),
  C('iran', 'modern', 'State of Israel', 'Islamic Republic of Iran', 5, 28, 'The Mountain Site', {
    a: ['Under Ninety Meters of Rock', 'Your intelligence says the halls under the mountain will be finished within months. {partner} says they are for power stations. The air force says it has one good night.', ['Send the aircraft', 'Demand inspections', 'Work in the shadows']],
    w: ['Missiles Both Ways', 'The halls are hit, how badly nobody knows. Now missiles fly in both directions each night, and neighbors have closed their skies.', ['Strike again', 'Accept a ceasefire', 'Declare it done']],
    p: ['The Inspectors Wait', 'The inspectors have been standing at the gate for a week. Every day of delay costs one side its patience and gives the other time.', ['Enough waiting', 'Trade inspections for trade', 'Step back']],
    b: ['Eyes on the Mountain', 'Aircraft have been counted at bases within reach of you. {partner} calls your work a threat. Your scientists call it a right. Your generals want to disperse everything tonight.', ['Disperse and arm', 'Open the gates to inspectors', 'Fire first']],
  }, ['evt_modern_energy_shock', 'tree_h_edicts_start']),
  C('hormuz', 'modern', 'United States', 'Islamic Republic of Iran', 12, 46, 'The Narrow Sea', {
    a: ['A Fifth of the World’s Oil', 'Two tankers are on fire in the narrows. {partner} says it knows nothing. Prices have doubled since breakfast and your allies ask what you will do.', ['Clear the narrows by force', 'Escort every tanker', 'Leave it to the insurers']],
    w: ['Fire on the Water', 'Mines, small boats, missiles from the shore. Your fleet rules the open sea, and none of this is open sea.', ['Land on the coast', 'Reopen the narrows by treaty', 'Withdraw the fleet']],
    p: ['Escort Duty', 'The convoys get through. Each one costs more than its cargo, and every boat that comes too close could start a war.', ['Destroy the batteries', 'Lift some sanctions', 'End the escorts']],
    b: ['Their Fleet Is in the Narrows', 'A fleet of {partner} stands within sight of your coast. The narrows are the one card everybody at the table respects.', ['Mine the approaches', 'Promise safe passage', 'Attack the fleet']],
  }, ['tree_h2_energy_crisis_start', 'tree_h_container_start']),
  C('reef', 'modern', "People's Republic of China", 'Republic of the Philippines', 14, 48, 'A Rusting Ship on a Reef', {
    a: ['Nine Sailors and a Flag', 'A wreck sits on a reef that both of you claim. Nine sailors live aboard and hold it for {partner}. Your coast guard can keep their food from arriving.', ['Take the reef', 'Turn back the supply boats', 'Share the fishing grounds']],
    w: ['A War over a Rock', 'It is above water for six hours a day, and men have died for it. Others along the coast are choosing sides.', ['Take the next reef', 'Agree on a code of the sea', 'Leave the reef']],
    p: ['Water Cannon', 'The pictures of your ships hosing a wooden boat are on every screen in the world. {partner} has invited the press aboard.', ['Board the wreck', 'Joint patrols', 'Let the boats through']],
    b: ['The Supplies Did Not Arrive', 'Your nine sailors on the reef have rice for eleven days. The boats of {partner} are waiting for yours.', ['Send the navy', 'Go to the court at The Hague', 'Ram them']],
  }, ['tree_h2_lost_ship_start', 'tree_h_galleon_start']),
  C('essequibo', 'modern', 'Venezuela', 'Guyana', 10, 40, 'Oil under the Border', {
    a: ['An Old Map', 'Oil has been found off a coast your schoolbooks have always painted in your colors. {partner} is already selling it.', ['March to the river', 'Grant licenses of our own', 'Leave it to the judges']],
    w: ['The River Has No Bridges', 'The jungle is eating your trucks. {partner} is small, but it has friends with aircraft carriers.', ['Push on to the coast', 'Share the field', 'Go home']],
    p: ['Two Flags on One Rig', 'Your licenses are sold and nobody dares to drill. {partner} has asked its friends for help.', ['Seize the rigs', 'Split the income', 'Withdraw the licenses']],
    b: ['Two Thirds of the Country', '{partner} has printed a new map, and most of your country is on it. Your army could fit in one stadium.', ['Ask every friend for arms', 'Offer a share of the oil', 'Blow the river crossings']],
  }, ['tree_frontier_petition', 'tree_navigator_rival']),
  C('niledam', 'modern', 'Arab Republic of Egypt', 'Federal Democratic Republic of Ethiopia', 12, 46, 'The Great Dam', {
    a: ['The River Is Lower', 'Ninety-five in a hundred of your people live on one river. Upstream, {partner} has shut the gates of the largest dam in Africa.', ['Bomb the dam', 'Demand a timetable', 'Build desalination plants']],
    w: ['Water and Fire', 'The dam is cracked but standing. If it breaks, the flood will not ask whose side a village was on.', ['Finish it', 'Sign a water treaty', 'Call the aircraft back']],
    p: ['One Dry Season', 'The harvest will tell you what the diplomats will not: how much water {partner} means to let through.', ['No more waiting', 'Buy power from the dam', 'Ration and endure']],
    b: ['Every Bulb in the Country', 'The dam was paid for with schoolchildren’s coins. {partner} says it will not allow it. The turbines are ready to turn.', ['Ring it with missiles', 'Agree on a slow filling', 'Strike their airfields']],
  }, ['tree_h_river_start', 'tree_h2_waterworks_start']),
  // ---------------------------------------------------------------- the modern age, whoever holds the stage
  C('weapons', 'modern', '*strong', 'Iraq|*weak', 18, 70, 'The Weapons File', {
    a: ['Aluminum Tubes', 'The file says {partner} is hiding weapons it swore it had destroyed. Half of your analysts have signed it. The other half asked for their doubts to be written down.', ['Invade and disarm them', 'Give the inspectors more time', 'Close the file']],
    w: ['Nothing in the Warehouses', 'The capital fell in weeks. The warehouses are empty. Now there is a country to run, a bomb on the airport road every morning, and a question nobody wants to answer.', ['Send more troops', 'Hand power to a new government', 'Admit it and go home']],
    p: ['The Inspectors Report', 'Four hundred sites visited, nothing found, and the inspectors want more time. Your army in the desert cannot wait there through the summer.', ['Go in anyway', 'Accept the report', 'Keep them in a box']],
    b: ['They Do Not Believe Us', '{partner} says you hide forbidden weapons. Half of your own generals believe it too, because you let them. Its army is already in the desert.', ['Dig in around the capital', 'Open every door', 'Burn the bridges first']],
  }, ['evt_global_summit', 'tree_h2_peace_mission_start'], { history: 'In 2003 a coalition led by the United States invaded Iraq over weapons of mass destruction. No stockpiles were found, and the occupation lasted until 2011.' }),
  C('proxy', 'modern', '*strong', '*weak', 30, 110, 'Somebody Else’s War', {
    a: ['Advisers Only', 'The government of {partner} is tottering, and the wrong people are ready to catch it. Your service offers advisers, then arms, then, if it comes to that, an army.', ['Send the army', 'Arm the opposition', 'Stay out of it']],
    w: ['The War That Has No Front', 'You win every battle. The next morning the villages belong to somebody else. At home the students have stopped going to class.', ['Escalate', 'Peace with honor', 'Lift the last ones off the roof']],
    p: ['The Arms Turn Up Elsewhere', 'The rifles you sent to {partner} have been seen in three other wars. The men you trained want more, and want it now.', ['Finish it ourselves', 'Broker a unity government', 'Cut them off']],
    b: ['Foreign Rifles', 'The rebels in the hills carry new rifles, and the crates have the writing of {partner} on them.', ['Hunt them down', 'Bring the rebels into government', 'Strike at the source']],
  }, ['tree_h2_media_satellite_start', 'tree_h_airlift_start']),
  // ---------------------------------------------------------------- 1871
  C('maine', 'industrial', 'United States of America', 'Kingdom of Spain', 16, 60, 'Remember the Ship', {
    a: ['An Explosion in the Harbor', 'Your battleship has blown up at anchor in a harbor of {partner}, with two hundred and sixty men. The newspapers know who did it. The engineers do not.', ['Give the papers their war', 'Demand satisfaction', 'Wait for the engineers']],
    w: ['A Short War, a Long Bill', 'The old fleet of {partner} is on the bottom. Now islands you could not have found on a map are asking who governs them.', ['Take the islands', 'Sign the peace', 'Go home']],
    p: ['Headlines', '{partner} has offered regrets, and nothing more. A publisher tells you he will furnish the war if you will furnish the pictures.', ['War', 'Buy the island', 'Close the matter']],
    b: ['It Was Not Us', 'A foreign battleship has exploded in your harbor. {partner} is mad with grief and print. Your admirals beg you not to make them fight.', ['Coal the fleet', 'Offer a joint inquiry', 'Sink their squadron']],
  }, ['tree_h2_lost_ship_start', 'tree_navigator_rival'], { history: 'The USS Maine blew up at Havana in 1898. Spain lost Cuba, Puerto Rico, Guam and the Philippines. The cause of the explosion is still disputed.' }),
  C('portarthur', 'industrial', 'Empire of Japan', 'Russian Empire', 18, 64, 'The Ice-Free Port', {
    a: ['A Harbor That Never Freezes', '{partner} has leased the best harbor on the Yellow Sea and is laying rails toward it. Everyone tells you that no Asian power can beat a European one.', ['Torpedo boats, tonight', 'Offer to divide the spheres', 'Build ten more ships']],
    w: ['Trenches in Manchuria', 'Your men take hill after hill at a price nobody has printed. {partner} has sent a second fleet around half the world.', ['One decisive battle', 'Ask a neutral to mediate', 'Settle for the port']],
    p: ['They Have Not Replied', 'Your note on the spheres has been in the capital of {partner} for four months. Every week another train arrives in the east.', ['The fleet sails', 'Send a prince', 'Let them have it']],
    b: ['A Small Victorious War', 'Your ministers say {partner} would never dare. One of them says a short war might even calm the streets.', ['Reinforce the port', 'Recognize their sphere', 'Strike their harbors']],
  }, ['evt_railway_mania', 'tree_greatwar_trenches'], { history: 'Japan attacked the Russian fleet at Port Arthur in 1904 and won the war in 1905. Defeat helped to bring revolution to Russia.' }),
  C('fashoda', 'industrial', 'British Empire', 'French Third Republic', 14, 52, 'Two Flags on the Nile', {
    a: ['A Mud Fort', 'Eight officers and a hundred and twenty soldiers of {partner} have walked across Africa for two years and raised their flag on your river. They have offered your general champagne.', ['Take the fort', 'Demand that they leave', 'Draw a line together']],
    w: ['Over a Swamp', 'Two great powers are at war for a place without a road. In every other capital they are smiling.', ['Blockade their ports', 'Partition the river', 'Give up the swamp']],
    p: ['The Fleet Is Coaling', 'The papers of both countries have found words for each other that will be hard to take back.', ['War', 'Trade Egypt for Morocco', 'Let them keep the fort']],
    b: ['Our Flag Is on the Nile', 'Your men have done the impossible, and {partner} orders them to undo it. There are twenty thousand rifles facing the fort.', ['Mobilize the fleet', 'Offer to talk about spheres', 'Fire on the gunboats']],
  }, ['canal_suez_dig', 'tree_greatwar_conference'], { history: 'At Fashoda in 1898 France withdrew without a shot. Six years later the two were allies in all but name.' }),
  C('nitrate', 'industrial', 'Republic of Chile', 'Bolivia', 8, 40, 'The White Gold Desert', {
    a: ['Ten Cents a Hundredweight', 'Nothing grows in this desert, and it feeds the fields of Europe. {partner} has raised the tax on your miners and threatens to auction their works.', ['Land in the port', 'Demand the tax be lifted', 'Pay the tax']],
    w: ['A War for a Desert', 'The desert is yours and so are its flies. {partner} has pulled its neighbors in, and the war is climbing into the mountains.', ['March on the capital', 'Keep the coast, make peace', 'Give the port back']],
    p: ['The Auction Is Set', 'Valentine’s Day, ten in the morning: your works go to the highest bidder.', ['Send the fleet', 'Buy them ourselves', 'Let them be sold']],
    b: ['Our Only Coast', 'Your one strip of sea is full of foreign miners who do not pay. {partner} has bought two new ironclads.', ['Call on our allies', 'Drop the tax', 'Seize the mines']],
  }, ['tree_h_tin_start', 'evt_industrial_telegraph'], { history: 'In the War of the Pacific (1879 to 1884) Chile defeated Bolivia and Peru. Bolivia lost its coast and has been landlocked since.' }),
  // ---------------------------------------------------------------- 1600
  C('bohemia', 'renaissance', 'Habsburg Austria', 'Kingdom of Bohemia', 8, 36, 'Out of the Window', {
    a: ['Twenty Meters Down', 'The nobles of {partner} have thrown your governors out of a castle window. They lived. Your priests say angels caught them. The nobles say it was a dung heap.', ['Restore order by force', 'Demand the guilty men', 'Let them pray as they wish']],
    w: ['It Is Spreading', 'It began with three men and a window. Now half of Europe is hiring soldiers, and the soldiers live off whatever village they are in.', ['Teach them obedience', 'Peace by each prince’s faith', 'Leave them their crown']],
    p: ['They Have Chosen Another King', '{partner} has offered its crown to a prince of the other church.', ['March on the city', 'Recognize him, for a price', 'Bide our time']],
    b: ['The Window Is Still Open', 'The deed is done and the Emperor will answer it. Some of you want an army. Some want to say that they slipped.', ['Raise the estates', 'Send an apology', 'March on his capital']],
  }, ['evt_border_peace_boom', 'tree_print_debate'], { history: 'The Defenestration of Prague in 1618 began the Thirty Years’ War, which killed millions of people in Central Europe.' }),
  C('grievances', 'renaissance', 'Jianzhou Jurchens', 'Ming Dynasty', 10, 44, 'The Seven Grievances', {
    a: ['A List Read to Heaven', 'They killed your father and your grandfather and called it a mistake. You have united the clans, and tonight you will read seven grievances against {partner} to heaven.', ['Read them, and ride', 'Send them to the emperor', 'Burn the list']],
    w: ['The Wall Has Gates', 'The border forts have fallen one after another. Generals of {partner} are writing to you in secret, asking what you pay.', ['Ride for the capital', 'Take tribute and go home', 'Keep the forts we have']],
    p: ['The Emperor Is Busy', 'Four months, and the answer is a crate of silk and a clerk’s signature.', ['Now they will read it', 'Ask for trading rights', 'Wear the silk']],
    b: ['Horsemen in the Northeast', 'A chieftain beyond the wall has united the clans. Your clerks filed the report under horse trading.', ['Garrison the wall', 'Grant him a title and silver', 'Cross the wall first']],
  }, ['evt_steppe_kurultai', 'evt_renaissance_artillery_foundry'], { history: 'The Jurchens declared their grievances in 1618. Their descendants, the Manchus, took Beijing in 1644 and ruled China until 1912.' }),
  C('spice', 'renaissance', 'Dutch Republic', 'Portuguese Empire', 6, 32, 'The Price of Nutmeg', {
    a: ['Sixty Thousand Percent', 'A pound of nutmeg costs a penny on the islands and a house at home. {partner} has held those islands for ninety years with a few old forts.', ['Send warships with the merchants', 'Ask for a share of the trade', 'Trade elsewhere']],
    w: ['Forts Change Hands', 'You hold four forts and hate all of them. The islanders sell to whoever burned their village least recently.', ['Take every island', 'Divide the ocean', 'Keep to the open sea']],
    p: ['The Holds Are Empty', 'Your captains were told that there was no nutmeg this year. They could smell it from the harbor.', ['Load it by force', 'Pay their price', 'Sail home']],
    b: ['Strange Sails', 'Ships of {partner} are lying off your spice forts, very polite and very well armed.', ['Repair the forts', 'Sell them a license', 'Fire on them']],
  }, ['tree_h_galleon_start', 'evt_maritime_charts'], { history: 'The Dutch East India Company took the fort at Ambon from Portugal in 1605 and later held the nutmeg islands by force.' }),
  // ---------------------------------------------------------------- 1200
  C('otrar', 'medieval', 'Mongol Empire', 'Khwarazmian Empire', 5, 28, 'The Merchants of Otrar', {
    a: ['Four Hundred and Fifty Men', 'You sent a caravan to {partner}, camels loaded with silver and fur. The governor of the border town called them spies, killed them, and kept the camels.', ['Climb the hill, pray, and ride', 'Send three envoys', 'Count it as a loss']],
    w: ['Cities Like Sand', 'Your riders came out of the desert where no army can cross. City after city opens its gates or loses them.', ['Ride after the Shah', 'Take tribute', 'Turn back with the silver']],
    p: ['One Envoy Came Back', 'You sent three. Two came home with their beards burned off. The third did not come home.', ['Then it is war', 'Ask for the governor alone', 'Send nobody else']],
    b: ['Merchants or Spies?', 'Your governor has seized a caravan from the east. He says they were counting your soldiers. An envoy is at the door, and he is very calm.', ['Man the cities', 'Give up the governor', 'Ride to meet them']],
  }, ['tree_khan_caravans', 'tree_khan_horde'], { history: 'The massacre at Otrar in 1218 brought the Mongols into Central Asia. Within three years the Khwarazmian Empire was gone.' }),
  C('constantinople', 'medieval', 'Republic of Venice', 'Byzantine Empire', 6, 30, 'The Crusade That Turned', {
    a: ['They Cannot Pay for the Ships', 'You built a fleet for a crusade and the crusaders cannot pay. A young prince of {partner} promises everything, if they will put him on his father’s throne first.', ['Turn the fleet around', 'Ask {partner} to pay the debt', 'Sail where we said we would']],
    w: ['The Richest City on Earth', 'The walls had held for nine hundred years. Your men are carrying off bronze horses and weighing the relics.', ['Take it all', 'Take trading rights and leave', 'Give the city back']],
    p: ['The Prince Has No Money Either', 'He has been emperor for a month and has melted the icons. It is not nearly enough.', ['Collect it ourselves', 'Take harbors instead', 'Write off the debt']],
    b: ['Sails in the Golden Horn', 'A fleet of {partner} lies under your walls, full of crusaders who were meant to be somewhere else.', ['Raise the chain', 'Pay part of the debt', 'Send in the fire ships']],
  }, ['tree_h_goldpilgrim_start', 'evt_sea_peoples'], { history: 'In 1204 the Fourth Crusade sacked Constantinople. The bronze horses are still in Venice.' }),
  C('normandy', 'medieval', 'Kingdom of France', 'Kingdom of England', 4, 26, 'The Disobedient Vassal', {
    a: ['He Did Not Come', 'The ruler of {partner} holds half of your kingdom as your vassal. You summoned him to your court to answer for a stolen bride. The chair stayed empty.', ['Take back his lands', 'Summon him again', 'Forgive the empty chair']],
    w: ['Castle by Castle', 'The great castle on the river has fallen: your men climbed in through the latrine. His barons are asking which oath they should keep.', ['Take the rest', 'Accept his homage', 'Give him back the coast']],
    p: ['A Letter with Many Seals', 'He writes that he would gladly come, if he were promised a safe journey home. He was not promised that.', ['Declare his lands forfeit', 'Promise him safety', 'Drop the case']],
    b: ['A Summons', '{partner} orders you to appear at his court like any other vassal. You are a king. You are also, on paper, his man.', ['Hold the castles', 'Go and kneel', 'Invade first']],
  }, ['tree_h_tournament_start', 'tree_h2_siege_engineer_start'], { history: 'By 1204 the king of France had taken Normandy and most other English lands in his kingdom.' }),
  // ---------------------------------------------------------------- 200 BC
  C('carthage', 'iron', 'Roman Republic', 'Carthage', 8, 40, 'Fresh Figs', {
    a: ['Three Days’ Sail', 'A senator drops a handful of figs on the floor of the house. They are still fresh, he says, and they were picked in {partner}. That is how near the enemy is.', ['It must be destroyed', 'Demand three hundred hostages', 'Eat the figs']],
    w: ['The City Will Not Fall', 'They gave up their weapons, and then they made new ones. Women cut off their hair for bowstrings. Your legions are in the third summer of the siege.', ['Storm the harbor', 'Move the city inland', 'Leave them their walls']],
    p: ['They Agreed', 'The hostages came. The weapons came. Some of your senators look disappointed.', ['Ask for the city too', 'Keep our word', 'Send the hostages home']],
    b: ['Whatever They Ask', '{partner} has asked for hostages, then for weapons. The old men say to give everything. The young men have started to hide swords.', ['Close the gates', 'Send the hostages', 'Bring back the elephants']],
  }, ['tree_h_elephants_start', 'evt_iron_legion_drill'], { history: 'Rome destroyed Carthage in 146 BC, after a siege of three years.' }),
  C('xiongnu', 'iron', 'Xiongnu Confederacy', 'Han Dynasty', 5, 30, 'A Letter from the Steppe', {
    a: ['Two Lonely Rulers', 'Your riders can reach the granaries of {partner} in nine days. They have more people than you have horses, and they are afraid of you.', ['Ride for the granaries', 'Demand silk and a princess', 'Trade horses for grain']],
    w: ['The Emperor on the Mountain', 'You have surrounded their emperor on a hill for seven days. His men’s fingers are falling off from the cold.', ['Close the ring', 'Let him buy his way out', 'Ride home with the herds']],
    p: ['The Silk Has Arrived', 'The silk is good. The princess is, as everybody knows, not a princess.', ['An insult is an insult', 'Pretend not to notice', 'Ask for more silk']],
    b: ['Dust in the North', 'The horsemen have come for the third autumn in a row. Your generals want glory. Your treasurer has compared the price of an army with the price of silk.', ['Lengthen the wall', 'Send silk and a bride', 'March into the steppe']],
  }, ['tree_horse_raiders', 'tree_h_silkroad_start'], { history: 'In 200 BC the Xiongnu surrounded the first Han emperor for seven days. The Han paid for peace with silk and brides for sixty years.' }),
  // ---------------------------------------------------------------- 1500 BC
  C('troy', 'bronze', 'Mycenaean Greece', 'Wilusa (Troy)', 4, 26, 'The Face That Launched Them', {
    a: ['A Bed Gone Cold', 'A guest from {partner} has sailed home with a queen. Every king who once courted her swore an oath to bring her back. Their ships are drawn up on your beach, waiting for wind.', ['Launch a thousand ships', 'Send two kings to ask for her', 'Let her stay where she chose']],
    w: ['The Tenth Year', 'The walls stand, the heroes are dead, and a carpenter wants to show you a drawing of a very large horse.', ['Build the horse', 'Take the gold and sail', 'Burn the tents and go home']],
    p: ['She Will Not Come Down', 'Your envoys saw her on the wall. She looked well. {partner} offers gold for the insult, but not the queen.', ['Then we take her', 'Take the gold', 'Sail home']],
    b: ['Your Son Has Brought a Guest', 'Your son has come home from {partner} with new ships, new songs, and another man’s wife. The people on the wall say she is worth it. Your daughter says the city will burn.', ['Bar the gates', 'Send her back with gifts', 'Burn their ships on the beach']],
  }, ['evt_sea_peoples', 'tree_horse_riders'], { history: 'Homer’s poem tells of ten years of war. Diggers have found a burned city at Troy, and still argue about who burned it.' }),
];
/** Nobody is only a spectator: what every other nation of the age can do about it. {other} struck first, {partner} was struck. */
export const WATCH = ['The World Looks to You', '{other} and {partner} are at war. Both of their envoys were at your door this morning, and each of them left a list.', ['Send help to {partner}', 'Send help to {other}', 'Offer to mediate', 'Stay out of it']];

const c = (label, note, mood, friction = {}, extra = {}) => ({ label, note, mood, friction, ...extra });
const mod = (turns, effects) => ({ mod: { turns, effects } });
/** The rules behind the words are the same for every conflict, so a player who has seen one knows what a choice will do. */
const ROLES = {
  a: ([war, press, calm]) => [
    c(war, 'War with a just cause. +10% attack for 10 turns', 'war', { war: true, wronged: 25, renown: 10 }, { ...mod(10, { attackPct: 10 }), next: 'w', delay: 5 }),
    c(press, 'They must answer. −15 influence', 'firm', { demand: true, wronged: 12, opinion: -8 }, { instant: { influence: -15 }, next: 'p', delay: 4 }),
    c(calm, '+20 influence, +5 stability. Relations improve', 'peace', { opinion: 14 }, { instant: { influence: 20, stability: 5 } }),
  ],
  w: ([on, talk, leave]) => [
    c(on, '+18% attack for 10 turns, −8 stability', 'war', { renown: 10 }, { instant: { stability: -8 }, ...mod(10, { attackPct: 18 }) }),
    c(talk, 'Peace. +1 turn of income in settlement', 'firm', { peace: true, income: 1, renown: 10 }),
    c(leave, 'Peace. +8 stability, −25 influence', 'peace', { peace: true }, { instant: { stability: 8, influence: -25 } }),
  ],
  p: ([war, deal, drop]) => [
    c(war, 'War. −15 influence', 'war', { war: true, wronged: 10 }, { instant: { influence: -15 }, next: 'w', delay: 5 }),
    c(deal, '−1 turn of income to them. Better relations, +25 influence', 'peace', { income: -1, gives: true, opinion: 20, soothe: true, renown: 15 }, { instant: { influence: 25 } }),
    c(drop, 'It ends here. −4 stability', 'sly', { opinion: 4 }, { instant: { stability: -4 } }),
  ],
  b: ([arm, talk, first]) => [
    c(arm, '−1 turn of income, volunteers, +20% defense for 12 turns. They may still attack', 'firm', { income: -1, levy: true, provoke: .3 }, mod(12, { defensePct: 20 })),
    c(talk, '−30 influence. Relations improve, and an attack becomes unlikely', 'peace', { opinion: 14, soothe: true, provoke: .08 }, { instant: { influence: -30 }, requires: { minInfluence: 30 } }),
    c(first, 'War, on your terms. +12% attack for 6 turns, −20 influence', 'war', { war: true, wronged: 10 }, { instant: { influence: -20 }, ...mod(6, { attackPct: 12 }) }),
  ],
};
const node = (id, title, [subtitle, text, labels], choices, art, extra) => ({ id, friction: true, conflict: true, chainOnly: true, repeats: true, title, subtitle, text, art, choices: choices(labels), ...extra });
export const CONFLICT_EVENTS = [
  ...CONFLICTS.flatMap(x => Object.entries(ROLES).map(([role, make]) => {
    const ev = node(`cf_${x.id}_${role}`, x.title, x.cards[role], make, x.art[role === 'w' || role === 'p' ? 1 : 0], { conflictId: x.id, role, ...(x.history && role !== 'b' ? { history: x.history } : {}) });
    for (const ch of ev.choices) if (ch.next) ch.next = `cf_${x.id}_${ch.next}`;
    return ev;
  })),
  node('cf_watch', 'A War Abroad', WATCH, ([b, a, talk, out]) => [
    c(b, '−1 turn of income, all of it to {partner}', 'firm', { income: -1, gives: true, opinion: 18 }),
    c(a, '−1 turn of income, all of it to {other}', 'firm', { income: -1, gives: true, opinion: 18, on: 'other' }),
    c(talk, '−30 influence. If they listen, the war ends and you earn +25 Legacy', 'peace', { mediate: .45 }, { instant: { influence: -30 }, requires: { minInfluence: 30 } }),
    c(out, 'Your merchants sell to both. +½ turn of income', 'greedy', { income: .5 }),
  ], 'evt_global_summit', { role: 'watch' }),
];
