/**
 * Who stood with whom, and who distrusted whom, on the opening date of each historical start (CEO, 27 Dec 2026: every
 * start should look like its own time). Names are those of sim/world.js historicalRealms; a name that is not on the map
 * is skipped. Pacts and blocs use the game's own organisations, so they can be joined, left and renamed like any other.
 * `hostile` is an opening opinion that then follows the ordinary rules; no start opens in the middle of a war.
 */
import { INTERWAR_TIES } from './interwar.js';
export const OPENING_TIES = {
  interwar: INTERWAR_TIES,
  modern: {
    pacts: [
      { kind: 'defence', name: 'NATO', members: 'United States|United Kingdom|French Republic|Federal Republic of Germany|Italian Republic|Canada|Kingdom of Spain|Republic of Poland|Kingdom of the Netherlands|Kingdom of Sweden|Kingdom of Norway|Republic of Finland|Republic of Iceland|Turkey|Denmark|Greece|Belgium|Portugal|Romania|Hungary|Czech Republic|North Macedonia|Croatia|Lithuania|Slovakia|Latvia|Bulgaria|Albania|Estonia|Luxembourg' },
      { kind: 'defence', name: 'Collective Security Treaty', members: 'Russian Federation|Belarus|Republic of Kazakhstan|Kyrgyzstan|Tajikistan' },
      { kind: 'defence', name: 'Alliance of Sahel States', members: 'Mali|Niger|Burkina Faso' },
      { kind: 'trade', name: 'European Union', members: 'Federal Republic of Germany|French Republic|Italian Republic|Kingdom of Spain|Republic of Poland|Kingdom of the Netherlands|Kingdom of Sweden|Republic of Finland|Republic of Ireland|Denmark|Greece|Belgium|Austria|Portugal|Romania|Hungary|Czech Republic|Croatia|Cyprus|Lithuania|Slovakia|Latvia|Bulgaria|Estonia|Luxembourg' },
      { kind: 'trade', name: 'North American Trade Agreement', members: 'United States|Canada|United Mexican States' },
      { kind: 'trade', name: 'Mercosur', members: 'Federative Republic of Brazil|Argentine Republic|Uruguay|Paraguay|Bolivia' },
      { kind: 'trade', name: 'ASEAN', members: 'Republic of Indonesia|Kingdom of Thailand|Republic of the Philippines|Socialist Republic of Vietnam|Malaysia|Myanmar|Cambodia|Laos' },
      { kind: 'trade', name: 'Gulf Cooperation Council', members: 'Kingdom of Saudi Arabia|United Arab Emirates|Oman|Qatar|Kuwait' },
      { kind: 'trade', name: 'Economic Community of West Africa', members: 'Federal Republic of Nigeria|Ivory Coast|Senegal|Benin|Ghana|Guinea|Liberia' },
      { kind: 'trade', name: 'Eurasian Economic Union', members: 'Russian Federation|Belarus|Republic of Kazakhstan|Kyrgyzstan|Armenia' },
      { kind: 'trade', name: 'East African Community', members: 'Kenya|Tanzania|Uganda|South Sudan|DR Congo|Somalia' },
      { kind: 'trade', name: 'Southern African Community', members: 'South Africa|Namibia|Botswana|Zimbabwe|Zambia|Mozambique|Angola|Malawi|Madagascar|Mauritius' },
      { kind: 'world', name: 'United Nations', members: '*', except: 'Taiwan|Cascadia' },
    ],
    allies: 'United States+Japan|United States+Republic of Korea|United States+Republic of the Philippines|United States+Commonwealth of Australia|Commonwealth of Australia+New Zealand|People\'s Republic of China+North Korea|Russian Federation+North Korea|Islamic Republic of Pakistan+Kingdom of Saudi Arabia',
    hostile: "Russian Federation+Ukraine -90|Republic of Korea+North Korea -70|State of Israel+Islamic Republic of Iran -85|United States+Islamic Republic of Iran -65|Republic of India+Islamic Republic of Pakistan -65|People's Republic of China+Taiwan -60|United States+North Korea -60|Japan+North Korea -45|Armenia+Azerbaijan -30|Federal Democratic Republic of Ethiopia+Eritrea -40|Algeria+Kingdom of Morocco -40|Russian Federation+United Kingdom -45|Russian Federation+Republic of Poland -45|Russian Federation+United States -30|Russian Federation+Georgia -45|Cuba+United States -40|Venezuela+Guyana -35|Sudan+South Sudan -30|People's Republic of China+Republic of India -20|People's Republic of China+Japan -20|Lebanon+State of Israel -50|Yemen+Kingdom of Saudi Arabia -35|Afghanistan+Islamic Republic of Pakistan -35",
  },
  industrial: {
    allies: 'British Empire+Kingdom of Portugal|Empire of Brazil+Uruguay',
    hostile: 'French Third Republic+German Empire -80|Russian Empire+Ottoman Empire -60|British Empire+Russian Empire -35|Austria-Hungary+German Empire 10|Republic of Chile+Bolivia -30|Republic of Chile+Republic of Peru -25|Empire of Brazil+Paraguay -60|Argentine Republic+Paraguay -50|Kingdom of Greece+Ottoman Empire -50|Qing Empire+Russian Empire -30|Emirate of Bukhara+Khanate of Khiva -25',
  },
  renaissance: {
    allies: 'Great Britain+Dutch Republic|Spanish Empire+Habsburg Austria',
    hostile: 'Spanish Empire+Dutch Republic -90|Spanish Empire+Great Britain -70|Habsburg Austria+Ottoman Empire -80|Safavid Empire+Ottoman Empire -70|Spanish Empire+Ottoman Empire -60|Republic of Venice+Ottoman Empire -30|Kingdom of France+Duchy of Savoy -50|Kingdom of France+Spanish Empire -40|Poland-Lithuania+Swedish Empire -65|Tsardom of Russia+Crimean Khanate -55|Poland-Lithuania+Tsardom of Russia -30|Mughal Empire+Ahmadnagar Sultanate -75|Toungoo Burma+Ayutthaya -70|Đại Việt (Trịnh)+Nguyễn Lords -45|Portuguese Empire+Aceh Sultanate -55|Denmark-Norway+Swedish Empire -30|Songhai Empire+Saadi Morocco -80|Khanate of Bukhara+Safavid Empire -50|Joseon+Tokugawa Shogunate -55',
  },
  medieval: {
    allies: 'Kingdom of Jerusalem+Kingdom of Cyprus',
    hostile: 'Kingdom of France+Kingdom of England -65|Kingdom of Jerusalem+Ayyubid Sultanate -70|Byzantine Empire+Sultanate of Rum -55|Byzantine Empire+Bulgarian Empire -60|Song Dynasty+Jin Dynasty -70|Crown of Castile+Almohad Caliphate -75|Kingdom of Portugal+Almohad Caliphate -55|Crown of Castile+Kingdom of León -35|Ghurid Sultanate+Khwarazmian Empire -75|Livonian Order+Estonians -75|Mongol Empire+Jin Dynasty -45|Georgian Kingdom+Eldiguzids -55|Republic of Pisa+Republic of Venice -30|Khmer Empire+Champa -75|Vladimir-Suzdal+Volga Bulgaria -40|Galicia-Volhynia+Cuman Confederation -35|Hoysala Kingdom+Seuna Yadavas -45|Kingdom of Hungary+Republic of Venice -50',
  },
  iron: {
    allies: 'Roman Republic+Massalia|Roman Republic+Pergamon',
    hostile: 'Roman Republic+Carthage -65|Roman Republic+Kingdom of Macedon -75|Roman Republic+Boii -75|Roman Republic+Celtiberians -55|Han Dynasty+Xiongnu Confederacy -70|Seleucid Empire+Ptolemaic Egypt -75|Seleucid Empire+Parthia -45|Numidia+Carthage -60|Xiongnu Confederacy+Yuezhi -70|Pergamon+Galatia -55|Kingdom of Macedon+Athens and Sparta -55|Seleucid Empire+Greco-Bactria -35',
  },
};
