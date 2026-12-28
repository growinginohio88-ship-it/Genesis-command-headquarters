/**
 * Names for the people of real nations (Medieval to Future starts). The older lists in great_people.js follow broad
 * ancient cultures, which gave the German Empire Celtic names and the Mongol Empire Polynesian ones. Here the country
 * of the capital, the age and a few well-known exceptions decide. All people are invented; no pool pairs the first
 * and last name of a famous person on purpose.
 *
 * Pool: men | women | family names | family names of the Medieval and Renaissance ages (optional) | F = family name first
 */
const P = (text) => { const [m, f, fam, old, order] = text.split('|').map(s => s.trim()); const L = s => (s ? s.split(',').map(x => x.trim()) : []); return Object.freeze({ male: L(m), female: L(f), family: L(fam), old: old ? L(old) : null, order: order === 'F' ? 'fg' : 'gf' }); };
export const NATION_NAMES = Object.freeze({
  english: P('William,Henry,Edward,Thomas,Robert,John,Geoffrey,Richard,Hugh,Walter,Edmund,Philip,Arthur,George|Eleanor,Matilda,Margaret,Alice,Joan,Isabel,Charlotte|Whitmore,Ashdown,Harcourt,Pemberton,Fairfax,Langley,Thornton,Hargreaves,Blackwood,Aldridge,Kingsley,Winslow|of Lincoln,of Kent,Marshal,de Clare,Mortimer,Talbot,FitzAlan,de Warenne,of Gloucester,Beaumont,Lovell,Fitzroy'),
  scottish: P('Alasdair,Duncan,Malcolm,Iain,Hamish,Gillespie,Alan,Archibald|Marjorie,Fiona,Isla,Morag|Sinclair,Drummond,Lindsay,Murray,Fraser,Buchanan,Galbraith|of Moray,of Fife,of Galloway,Comyn,Murray,Lindsay,of Atholl'),
  irish: P('Aodh,Brian,Cathal,Conchobar,Diarmait,Domhnall,Donnchadh,Fearghal,Muircheartach,Ruaidhri,Tadhg,Toirdhealbhach|Aoife,Dearbhfhorghaill,Fionnuala,Gormlaith,Mor,Sadhbh|Byrne,Doyle,Kelly,Murphy,Nolan,Quinn|O Briain,O Conchobair,O Neill,O Domhnaill,Mac Carthaigh,O Cathain,O Ruairc,O Mordha,Mac Murchadha'),
  welsh: P('Cadwgan,Dafydd,Gruffydd,Hywel,Iorwerth,Llywelyn,Madog,Maredudd,Owain,Rhys,Tudur|Angharad,Gwenllian,Marared,Nest,Tangwystl|Bevan,Lloyd,Morgan,Powell,Rees,Vaughan|ap Gruffydd,ap Hywel,ap Iorwerth,ap Llywelyn,ap Madog,ap Rhys,Fychan,of Gwynedd,of Powys,of Deheubarth'),
  norse_isles: P('Magnus,Erling,Harald,Sigurd,Jon,Thorfinn,Olaf,Ragnvald|Ingibjorg,Gunnhild,Margrete,Thora|Flett,Linklater,Rendall,Halcro,Clouston,Heddle|of Kirkwall,of Birsay,of Orphir,Magnusson,Sigurdsson,Haraldsson'),
  american_us: P('James,Marcus,Daniel,Samuel,Benjamin,Walter,Anthony,David,Miguel,Isaac,Robert,Henry,Calvin,Ethan|Grace,Angela,Maria,Susan,Rachel,Evelyn,Diane|Carter,Bennett,Hayes,Reed,Ramirez,Sullivan,Whitaker,Morales,Brooks,Coleman,Harper,Lawson,Nguyen,Goldman,Dawson,Pierce'),
  french: P('Louis,Guillaume,Philippe,Henri,Etienne,Raoul,Gauthier,Antoine,Lucien,Mathieu,Olivier,Laurent|Jeanne,Alix,Marguerite,Camille,Helene,Colette|Moreau,Lefebvre,Girard,Beaumont,Delacroix,Rousselet,Fontaine,Mercier,Chevalier,Duvall,Lambert,Marchand|de Blois,de Courtenay,de Montfort,de Champagne,de Chatillon,de Nevers,de Dreux,de Coucy,de Vendome,de Rohan'),
  german: P('Friedrich,Otto,Heinrich,Konrad,Ludwig,Albrecht,Dietrich,Karl,Ernst,Johann,Matthias,Stefan|Hedwig,Gertrud,Mathilde,Elisabeth,Clara,Ingrid|Brandt,Hoffmann,Keller,Lindner,Steinbach,Vogel,Reinhardt,Falkner,Krueger,Weiss,Hartmann,Ziegler|von Hessen,von Zahringen,von Andechs,von Leiningen,von Meissen,von Babenberg,von Braunschweig,von Kyburg,von Plauen'),
  dutch: P('Willem,Jan,Pieter,Hendrik,Cornelis,Dirk,Maarten,Joost|Anna,Saskia,Margriet,Johanna|van Dijk,de Vries,van den Berg,Bakker,Janssen,Visser,de Groot,van Leeuwen,Claes,Peeters'),
  nordic: P('Erik,Magnus,Olaf,Harald,Sigurd,Knut,Birger,Gustav,Lars,Anders,Nils,Henrik|Ingrid,Astrid,Sigrid,Kristina,Ragnhild|Lindqvist,Bergstrom,Halvorsen,Dahl,Nygaard,Sorensen,Ekman,Holmberg,Rasmussen,Strand|Haraldsson,Magnusson,Sigurdsson,of Trondelag,of Uppsala,Knutsson,Eriksson,of Viken'),
  icelandic: P('Snorri,Sturla,Gissur,Einar,Jon,Bjarni|Gudrun,Hallveig,Sigridur|Einarsson,Gissurarson,Bjarnason,Thorsteinsson,Jonsson,Helgason'),
  polish: P('Kazimierz,Boleslaw,Leszek,Stanislaw,Wojciech,Jan,Zygmunt,Tadeusz,Marek,Andrzej|Jadwiga,Zofia,Katarzyna,Elzbieta|Zielinski,Nowicki,Sokolowski,Wojcik,Krawczyk,Lisowski,Dobrowolski,Kaminski|of Krakow,of Sandomierz,Odrowaz,Toporczyk,Gryf,of Mazovia,Leliwa,Jastrzebiec'),
  czech: P('Vaclav,Karel,Jaroslav,Tomas,Petr,Milan,Jan,Ondrej|Eliska,Ludmila,Hana,Bozena|Novak,Dvorsky,Svoboda,Cermak,Kolar,Hruby,Benda,Sykora|of Litomerice,of Hradec,of Lobkowicz,of Pernstejn,of Rozmberk'),
  hungarian: P('Istvan,Laszlo,Andras,Bela,Gabor,Miklos,Ferenc,Zoltan|Erzsebet,Ilona,Katalin,Margit|Nagy,Szabo,Kovacs,Varga,Farkas,Balogh,Molnar,Lakatos|Csak,Kan,Gutkeled,Ratot,Hont-Pazmany,Aba,Rozgonyi'),
  romanian: P('Mihai,Stefan,Radu,Vlad,Ion,Andrei,Constantin,Nicolae|Ana,Elena,Ruxandra,Ioana|Ionescu,Popa,Dumitrescu,Munteanu,Stoica,Radulescu,Moldoveanu,Lupu|Craiovescu,Movila,of Suceava,Cantemir,of Arges,Musat'),
  south_slavic: P('Stefan,Marko,Nikola,Milan,Dragan,Ivan,Petar,Boris,Luka,Georgi|Jelena,Milica,Marija,Desislava,Ana|Petrovic,Jovanovic,Kovacevic,Horvat,Dimitrov,Ilic,Babic,Todorov,Markovic,Stoyanov|of Ras,of Tarnovo,Vukanovic,Hrvatinic,Subic,of Zeta,Kotromanic,of Ohrid'),
  russian: P('Alexei,Mikhail,Dmitri,Vasily,Andrei,Sergei,Nikolai,Fyodor,Yuri,Pavel,Grigory,Konstantin|Anna,Olga,Yelena,Natalia,Irina|Volkov,Sokolov,Orlov,Morozov,Lebedev,Baranov,Vorontsov,Kuznetsov,Belov,Zaitsev|Vsevolodovich,Mstislavich,of Suzdal,of Rostov,Yaroslavich,of Smolensk,Glebovich,of Pskov'),
  ukrainian: P('Oleksandr,Taras,Bohdan,Andriy,Danylo,Roman,Ostap,Mykola|Oksana,Olena,Iryna,Sofiya|Shevchuk,Kovalenko,Bondarenko,Melnyk,Tkachenko,Lysenko,Hrytsenko,Savchuk|of Halych,of Volhynia,Romanovych,of Chernihiv,of Kyiv,Rostyslavych'),
  baltic: P('Mindaugas,Vytenis,Kestutis,Jonas,Andris,Janis,Tomas,Juris|Birute,Laima,Aldona,Ilze|Kazlauskas,Petraitis,Ozols,Berzins,Kalnins,Jankauskas,Balodis|of Nalsia,of Trakai,of Samogitia,of Vilnius,of Deltuva'),
  finnic: P('Juhani,Eero,Mikko,Antti,Lembit,Kalev,Toivo,Jaan|Aino,Helmi,Kaisa,Liisa|Virtanen,Laaksonen,Heikkinen,Tamm,Saar,Kask,Rautio,Salonen|of Sakala,of Ugandi,of Hame,of Karelia,of Saaremaa'),
  italian: P('Lorenzo,Matteo,Giovanni,Pietro,Marco,Alessandro,Ruggero,Enrico,Paolo,Vittorio|Bianca,Caterina,Lucia,Giulia,Beatrice|Rinaldi,Moretti,Ferrante,Bianchi,Galli,Martinelli,Conti,Lombardi,De Santis,Marchetti|Contarini,Morosini,Spinola,Doria,Orsini,Colonna,Visconti,Gradenigo,Malaspina,Farnese'),
  spanish: P('Alfonso,Rodrigo,Diego,Fernando,Gonzalo,Alvaro,Carlos,Javier,Luis,Andres,Rafael,Mateo|Beatriz,Isabel,Elvira,Carmen,Lucia,Teresa|Navarro,Herrera,Ortega,Vargas,Salazar,Aguilar,Rios,Montoya,Fuentes,Cabrera,Molina,Serrano|de Lara,de Castro,de Haro,de Guzman,Ponce,Osorio,de Mendoza,Manrique,Pacheco,de Luna'),
  portuguese: P('Afonso,Duarte,Joao,Pedro,Nuno,Tiago,Henrique,Rui,Gustavo,Caio|Leonor,Ines,Beatriz,Helena,Marina|Almeida,Carvalho,Pereira,Ferreira,Teixeira,Barbosa,Nogueira,Azevedo,Tavares,Monteiro|de Sousa,de Meneses,de Albuquerque,Coutinho,de Ataide,Pacheco,de Lencastre'),
  greek: P('Alexios,Nikephoros,Theodoros,Konstantinos,Ioannis,Michael,Georgios,Dimitrios,Andreas,Stavros|Theodora,Eirene,Eleni,Sofia,Zoe|Papadakis,Nikolaidis,Economou,Vlachos,Makris,Stathopoulos,Karras,Manolis|Doukas,Laskaris,Branas,Vatatzes,Kantakouzenos,Gabras,Tornikios,Bryennios,Palaiologos'),
  albanian: P('Gjergj,Arben,Ilir,Besnik,Luan,Andrea|Teuta,Mira,Elira|Hoxhaj,Kola,Dushku,Leka,Prifti,Berisha|Arianiti,Muzaka,Thopia,Dukagjini'),
  turkish: P('Mehmed,Selim,Orhan,Kemal,Murat,Ahmed,Osman,Yusuf,Emre,Cem|Ayse,Fatma,Zeynep,Elif|Yilmaz,Demir,Kaya,Aydin,Ozkan,Arslan,Polat,Sahin|Pasha,Bey,of Konya,of Bursa,Karamanoglu,Candaroglu,of Edirne,Efendi'),
  arabic: P('Yusuf,Khalid,Hassan,Omar,Ibrahim,Salim,Tariq,Mansur,Faisal,Karim,Nasir,Jamal|Layla,Zaynab,Aisha,Maryam,Salma|al-Rashidi,al-Hariri,al-Masri,al-Sabbagh,Haddad,al-Najjar,al-Khatib,Mansour,al-Zahrani,Qasim|ibn Rashid,al-Dimashqi,al-Baghdadi,ibn Khallad,al-Misri,ibn Nasr,al-Halabi,al-Mawsili,ibn Munqidh'),
  maghrebi: P('Yaqub,Idris,Abdelkader,Rachid,Karim,Yusuf,Hamid,Mourad|Fatima,Khadija,Nadia,Tiziri|Benali,Bouzid,Haddad,Mansouri,Ait Ahmed,Cherif,Belkacem,Zerouali|ibn Tashfin,al-Fasi,al-Tilimsani,al-Marrakushi,al-Tunisi,al-Hintati'),
  hebrew: P('David,Yosef,Avi,Eitan,Moshe,Noam,Uri|Miriam,Tamar,Yael,Rivka|Levi,Mizrahi,Katz,Shapira,Peretz,Friedman,Avraham,Biton'),
  persian: P('Farhad,Bahram,Kamran,Reza,Dariush,Jamshid,Siavash,Behrouz,Rustam,Kaveh|Shirin,Parisa,Roshanak,Mahin|Tehrani,Shirazi,Karimi,Rostami,Farahani,Kermani,Nouri,Ahmadi,Rahimov,Sharipov|of Shiraz,of Isfahan,of Herat,of Nishapur,Tusi,of Tabriz,Ghuri,of Kerman'),
  armenian: P('Levon,Ashot,Hayk,Tigran,Vardan,Gevorg,Aram|Zabel,Anahit,Ani,Mariam|Petrosyan,Sargsyan,Hakobyan,Grigoryan,Avetisyan,Melkonyan|Rubenian,Hetumian,Orbelian,Zakarian,of Sis,of Ani'),
  georgian: P('Giorgi,Davit,Zaza,Irakli,Levan,Shota,Vakhtang|Rusudan,Nino,Ketevan,Eka|Beridze,Kapanadze,Lomidze,Gelashvili,Maisuradze,Kobakhidze|Orbeliani,Dadiani,Jaqeli,Mkhargrdzeli,Eristavi,of Kartli'),
  turkic: P('Arslan,Timur,Batyr,Yerlan,Nurlan,Azamat,Kudaibergen,Rustam|Aigul,Aliya,Gulnara,Saule|Akhmetov,Nurmagambet,Suleimenov,Iskakov,Kasymov,Bekov,Tashkenbaev,Abdullaev|of the Kipchak,of Khwarazm,of Otrar,Bahadur,of the Nogai,Mirza,of the Oghuz'),
  mongol: P('Batu,Temur,Qasar,Boroqul,Jebe,Chagan,Ganbold,Bat-Erdene,Naran,Sukh|Khutulun,Yesui,Sorghaghtani,Oyuun,Tuya|Batbayar,Ganzorig,Enkhbold,Dorj,Bayarsaikhan,Munkh|of the Kereit,of the Naiman,of the Onggirat,Noyan,Bahadur,of the Jalayir,of the Barlas'),
  south_asian_muslim: P('Imran,Faisal,Zafar,Asif,Kamal,Tariq,Rashid,Habib,Jahangir,Sher|Ayesha,Nadia,Farzana,Razia|Qureshi,Chaudhry,Siddiqui,Malik,Durrani,Rahman,Hossain,Yousafzai,Bhatti,Karim|Khan,Lodi,of Delhi,of Lahore,Sur,Mirza,of Bijapur,Ghilzai'),
  indian: P('Aditya,Vikram,Arjun,Rajendra,Harsha,Govind,Madhav,Sanjay,Kiran,Suresh|Lakshmi,Devika,Kamala,Meera,Anjali|Varma,Sharma,Rao,Iyer,Nair,Chauhan,Mukherjee,Desai,Reddy,Joshi,Patel,Menon'),
  himalayan: P('Tenzin,Sonam,Dorje,Karma,Pasang,Jigme,Bishnu,Prakash|Pema,Dechen,Yangchen,Sita|Wangchuk,Sherpa,Gyatso,Namgyal,Thapa,Gurung,Dorji,Rinchen'),
  burmese: P('Aung,Kyaw,Min,Thura,Zaw,Bo|Khin,Mya,Thida,Hla|Htun,Lwin,Naing,Oo,Win,Thant,Maung,Swe'),
  sinhala: P('Vijaya,Parakrama,Nimal,Sunil,Ruwan,Kasun|Lilavati,Kumari,Nilanthi|Bandara,Perera,Silva,Wickrama,Jayasuriya,Gunawardena'),
  japanese: P('Haruki,Masanori,Takeshi,Kenshin,Hiroshi,Kenji,Yoshio,Tadashi,Ryo,Makoto|Kaede,Sachiko,Tomoe,Yoshiko,Haruka|Tanaka,Yamamoto,Kobayashi,Nakamura,Matsuda,Ishikawa,Fujita,Okada|Taira,Hojo,Miura,Wada,Ashikaga,Sasaki,Sanada,Date|F'),
  korean: P('Minho,Dohyun,Jiwon,Sungmin,Youngsu,Taeyang,Hyunwoo,Seungjun|Seoyeon,Hyejin,Yuna,Jiwoo|Kim,Lee,Park,Choe,Jeong,Kang,Yun,Han,Seo,Shin||F'),
  vietnamese: P('Minh,Duc,Quang,Thanh,Huy,Long,Tuan,Khanh|Lan,Mai,Linh,Huong|Nguyen,Tran,Le,Pham,Hoang,Vu,Dang,Bui||F'),
  thai: P('Somchai,Narong,Prasert,Chaiyo,Kittisak,Anong,Surya,Vichai|Malee,Suda,Kanya,Ratana|Srisuk,Chaiyasan,Wongsa,Rattanakorn,Phromma,Saetang,Boonmee,Keo|of Ayutthaya,of Sukhothai,of Lopburi,of Angkor,of Chiang Mai'),
  malay: P('Arjuna,Wira,Budi,Hasan,Rahmat,Iskandar,Putra,Agus,Harun|Dewi,Putri,Siti,Lestari|Wijaya,Santoso,Suryadi,Hidayat,Nasution,Ibrahim,Kusuma,Setiawan|of Kediri,of Palembang,of Johor,of Banten,of Makassar,of Aceh,of Brunei'),
  filipino: P('Antonio,Ramon,Datu,Emilio,Jose,Lakan,Rafael|Corazon,Luz,Maria,Amihan|Santos,Reyes,Bautista,Villanueva,Mangubat,Dimagiba,Salonga|of Tondo,of Maguindanao,of Cebu,Dimasangkay'),
  west_african: P('Kofi,Sekou,Olufemi,Kwabena,Chidi,Ibrahim,Mamadou,Emeka,Amadou,Yaw|Abena,Chiamaka,Folasade,Aminata,Nkechi|Mensah,Adeyemi,Okafor,Diallo,Traore,Keita,Owusu,Bello,Balogun,Toure|of Oyo,of Benin,of Kano,of Gao,of Kumasi,of Ife,of Bornu,of Timbuktu'),
  east_african: P('Jabari,Hamisi,Baraka,Juma,Kato,Daudi,Moses,Abdi|Zawadi,Amina,Nyambura,Asha|Mwangi,Otieno,Mutua,Kamau,Mushi,Warsame,Okello,Farah|of Kilwa,of Mogadishu,of Mombasa,of Zanzibar,of Buganda,of Sofala'),
  southern_african: P('Mandla,Dumisani,Tendai,Sipho,Themba,Joao,Farai,Thabo|Thandiwe,Lindiwe,Nandi,Chipo|Dlamini,Nkosi,Mokoena,Moyo,Banda,Khumalo,Phiri,Ndlovu,dos Santos|of Great Zimbabwe,of Mutapa,of Kongo,of Luba,of Lunda,of Ndongo'),
  ethiopian: P('Yohannes,Dawit,Tewodros,Bekele,Tesfaye,Girma,Lalibela,Amda|Makeda,Almaz,Mentewab,Selam|Tadesse,Bekele,Haile,Gebre,Alemu,Wolde,Desta|of Lasta,of Shewa,of Gondar,of Tigray,of Aksum'),
  caribbean: null, canadian: null, latin: null, brazilian: null, south_african: null, // names shared with another list, see SHARED
  malagasy: P('Andriana,Rakoto,Hery,Tiana,Radama|Ranavalona,Voahangy,Soa|Rakotomalala,Andrianarisoa,Razafy,Rabemananjara'),
});
/** Peoples of the later ages who carry the names of others: Mexicans have Spanish names, Jamaicans English ones. */
const SHARED = { canadian: ['american_us', 'french'], latin: ['spanish'], brazilian: ['portuguese'], caribbean: ['english'], haitian: ['french'], south_african: ['southern_african', 'southern_african', 'english', 'dutch'] };
const nameList = (id, seed = 0) => { const s = SHARED[id]; return NATION_NAMES[s ? s[(seed >>> 0) % s.length] : id]; };
/** Country of the capital → [Medieval and Renaissance pool, pool from the Industrial age on]. null = the older list. */
const COUNTRY = (() => {
  const out = {}, put = (countries, early, late = early) => { for (const c of countries.split('|')) out[c] = [early, late]; };
  put('England|Wales|Northern Ireland', 'english'); put('Scotland', 'scottish'); put('Ireland', null, 'scottish');
  put('United States of America', null, 'american_us'); put('Canada', null, 'canadian');
  put('Australia|New Zealand', null, 'english'); put('The Bahamas|Jamaica|Belize|Trinidad and Tobago|Guyana', null, 'caribbean');
  put('France|Luxembourg', 'french'); put('Haiti', null, 'haitian'); put('Germany|Austria|Liechtenstein|Switzerland', 'german'); put('Netherlands|Belgium|Suriname', 'dutch');
  put('Norway|Sweden|Denmark', 'nordic'); put('Iceland|Greenland', 'icelandic'); put('Poland', 'polish'); put('Czech Republic|Slovakia', 'czech'); put('Hungary', 'hungarian');
  put('Romania|Moldova', 'romanian'); put('Republic of Serbia|Bulgaria|Croatia|Bosnia and Herzegovina|Montenegro|North Macedonia|Slovenia|Macedonia|Kosovo', 'south_slavic');
  put('Russia|Belarus', 'russian'); put('Ukraine', 'ukrainian'); put('Lithuania|Latvia', 'baltic'); put('Estonia|Finland', 'finnic'); put('Italy', 'italian');
  put('Spain', 'spanish'); put('Mexico|Guatemala|Honduras|Nicaragua|Costa Rica|El Salvador|Panama|Cuba|Dominican Republic|Puerto Rico|Colombia|Venezuela|Ecuador|Peru|Bolivia|Paraguay|Uruguay|Argentina|Chile', null, 'latin');
  put('Portugal', 'portuguese'); put('Brazil', null, 'brazilian'); put('Sao Tome and Principe', null, 'southern_african');
  put('Greece|Cyprus', 'greek'); put('Albania', 'albanian'); put('Turkey', 'turkish'); put('Israel', 'arabic', 'hebrew');
  put('Egypt|Sudan|Iraq|Syria|Lebanon|Jordan|Palestine|Saudi Arabia|Yemen|Oman|Qatar|United Arab Emirates|Kuwait|Bahrain', 'arabic'); put('Morocco|Algeria|Tunisia|Libya|Mauritania|Western Sahara', 'maghrebi');
  put('Iran|Afghanistan|Tajikistan', 'persian'); put('Armenia', 'armenian'); put('Georgia', 'georgian'); put('Kazakhstan|Kyrgyzstan|Uzbekistan|Turkmenistan|Azerbaijan', 'turkic'); put('Mongolia', 'mongol');
  put('Pakistan|Bangladesh|Maldives', 'south_asian_muslim'); put('India|Mauritius', 'indian'); put('Nepal|Bhutan', 'himalayan'); put('Myanmar', 'burmese'); put('Sri Lanka', 'sinhala');
  put('Japan', 'japanese'); put('South Korea|North Korea', 'korean'); put('Vietnam', 'vietnamese'); put('Thailand|Laos|Cambodia', 'thai'); put('Indonesia|Malaysia|Brunei|Singapore|East Timor', 'malay'); put('Philippines', 'malay', 'filipino');
  put('Mali|Senegal|Guinea|Ghana|Nigeria|Niger|Benin|Togo|Ivory Coast|Burkina Faso|Cameroon|Gambia|Sierra Leone|Guinea Bissau|Chad|Central African Republic|Equatorial Guinea|Gabon', 'west_african'); put('Liberia', 'west_african', 'caribbean');
  put('Kenya|United Republic of Tanzania|Uganda|Somalia|Somaliland|Djibouti|Rwanda|Burundi|South Sudan|S. Sudan', 'east_african'); put('Ethiopia|Eritrea', 'ethiopian'); put('Madagascar', 'malagasy');
  put('Democratic Republic of the Congo|Republic of the Congo|Angola|Zambia|Zimbabwe|Malawi|Mozambique|Botswana|Namibia|Lesotho|Swaziland|eSwatini', 'southern_african'); put('South Africa', 'southern_african', 'south_african');
  return Object.freeze(out);
})();
/** Realms whose people did not come from the country their capital stands in. First match wins. */
const REALM = [
  [/t[ií]r eoghain|t[ií]r chonaill|connacht|thomond|desmond/i, 'irish'], [/^principality of wales/i, 'welsh'], [/lordship of the isles|kingdom of man/i, 'scottish'], [/orkney/i, 'norse_isles'], [/lordship of ireland|earldom of ulster|marcher/i, 'english'],
  [/haudenosaunee|iroquois|plains nations|apache|navajo|shoshone|lakota|comanche|cree nation|hudson bay|cahokia|puebl|thule|mapuche|inca neo|m[aā]ori/i, null],
  [/hawaii|fiji|tonga/i, null], [/haiti/i, 'haitian'], [/old prussians/i, 'baltic'], [/himalayan/i, 'himalayan'],
  [/new spain|viceroyalty/i, 'spanish'], [/british raj|cape colony|east india/i, 'english'], [/austria-hungary/i, ['german', 'hungarian', 'czech']], [/poland-lithuania|polish-lithuanian/i, ['polish', 'baltic']], [/swiss|switzerland/i, ['german', 'french', 'italian']], [/belgium/i, ['dutch', 'french']], [/jianzhou|jurchen|manchu/i, 'mongol'], [/south african republic|orange free state/i, 'dutch'],
  [/jerusalem|cyprus \(lusignan\)|kingdom of cyprus/i, 'french'], [/livonian|teutonic|bohemia/i, 'german'], [/byzant|trebizond|nicaea/i, 'greek'], [/cilicia/i, 'armenian'], [/makuria/i, 'ethiopian'],
  [/novgorod|muscovy|kievan/i, 'russian'], [/cuman|qara khitai|khwarazm|nogai|crimean|siberian khanate|shamkhalate/i, 'turkic'], [/volga bulgaria/i, 'turkic'], [/oirat|chahar|khalkha|mongol/i, 'mongol'], [/tibet|ladakh/i, 'himalayan'],
  [/mughal|bijapur|golconda|ahmadnagar/i, 'south_asian_muslim'], [/kart?li|georgian/i, 'georgian'], [/genoa/i, 'italian'], [/yarkent|bukhara|khiva/i, 'persian'],
];
/** Older culture lists that put the Mongols and the Arabs in Oceania. */
const NOT_OCEANIA = { Mongolia: 'steppe', 'Saudi Arabia': 'levantine', Yemen: 'levantine', 'United Arab Emirates': 'levantine', Pakistan: 'indic', Tajikistan: 'iranian', Brazil: 'american', Mauritius: 'bantu' };
const BAND = { medieval: 0, renaissance: 0, industrial: 1, world_wars: 1, modern: 1, future: 1 };

/** The peoples of a state that was joined by decision, by its name; null for all others. */
export const unionPeoples = (name) => { const x = REALM.find(([re, id]) => Array.isArray(id) && re.test(name || '')); return x ? x[1] : null; };
/** The Bronze and Iron Ages: names go by the capital's region, which gave Germania Celtic names and Yayoi Japan Vietnamese ones. */
const EARLY = [
  [/germania|vendel|svear|gutones|lugii|nordic bronze|únětice|unetice/i, 'germanic'], [/massalia|pergamon|pontus|cappadocia|bithynia|greco-bactria|seleucid|ptolemaic|wilusa/i, 'aegean'], [/galatia|celtiberian/i, 'celtic'],
  [/xiongnu/i, 'mongol'], [/scyth|sarmat|massaget|kangju|yuezhi|sintashta|tarim|atropatene|caucasian albania|elam/i, 'iranian'], [/saba|nabataea|carthage|characene|magan|dilmun/i, 'levantine'], [/s[aá]mi/i, 'finnic'], [/thule|dorset|chukchi|samoyedic/i, 'arctic'], [/illyria|early slavs|srubnaya/i, 'balkan'],
  [/armenia|ararat/i, 'armenian'], [/caucasian iberia|colchis/i, 'georgian'], [/aksum|punt|kush|mero/i, 'ethiopian'], [/yamato|yayoi|j[oō]mon/i, 'japanese'], [/gojoseon|samhan|buyeo/i, 'korean'], [/permian|finnic/i, 'finnic'], [/pannonian|otomani|dacia/i, 'balkan'],
];
const OCEANIA_NOW = /papua|solomon|micronesia|vanuatu|fiji|samoa|tonga|kiribati|palau|tuvalu|nauru|marshall/i;
/** Which people a nation is (a list of names here, or one of the older cultures). `seed` picks among the peoples of a union. */
export function peopleOf(civ, country, cultureId, seed = 0) {
  if (civ?.unionOf?.length) return civ.unionOf[(seed >>> 0) % civ.unionOf.length];   // joined by a decision: both peoples serve
  const band = BAND[civ?.eraId], name = civ?.homeName || civ?.displayName || '';
  if (/hawaii/i.test(name) || (band != null && OCEANIA_NOW.test(name) && !/tahitian/i.test(name))) return 'oceanian';
  if (civ?.historicalRealmId) {
    const born = BAND[civ.homeEra ?? civ.eraId];
    if (born == null) { const e = EARLY.find(([re]) => re.test(name)); return e ? e[1] : cultureId; }
    const special = REALM.find(([re]) => re.test(name)), id = special ? special[1] : COUNTRY[country]?.[born];
    if (id) return Array.isArray(id) ? id[(seed >>> 0) % id.length] : id;
  }
  return cultureId === 'oceanian' && NOT_OCEANIA[country] ? NOT_OCEANIA[country] : cultureId;
}
/** The people of a legend whose own portrait is missing, from the nation written beside the name. */
const LEGEND = [
  [/inuit|netsilik|inughuit|kalaallit|chukchi|nenets|evenki|sakha|arctic trappers/i, 'arctic'], [/finnish|s[aá]mi|permian/i, 'finnic'], [/norse|swedes|sweden|geats|danes|svear|kalmar|norway|götaland/i, 'nordic'], [/georgian/i, 'georgian'], [/elam|media|median|scyth|sacae/i, 'iranian'],
  [/inca|peru|chim[uú]/i, 'andean'], [/tibet/i, 'himalayan'], [/hittite|kussara|urartu/i, 'anatolian'], [/turkic|kazakh|timurid/i, 'turkic'], [/mongol/i, 'mongol'], [/lakota|odawa|miami|shawnee|comanche|iroquois|cree|shoshone|apache/i, 'american'],
  [/egypt|badarian/i, 'nile'], [/kush|abyssinia/i, 'ethiopian'], [/akkad|ur \(|sumer|assyria/i, 'mesopotamian'], [/numidia|carthage/i, 'berber'], [/almoravid/i, 'maghrebi'], [/arab|oman|hashemite/i, 'arabic'], [/tamil|chola|maurya|magadha|gandhara|vijayanagara|gupta/i, 'indian'], [/pakistan|bengal|durrani/i, 'south_asian_muslim'],
  [/japan|yamat/i, 'japanese'], [/joseon/i, 'korean'], [/zhou|shang|ming|china|qiang|ryukyu/i, 'sinitic'], [/tahiti|tonga|micronesia|m[aā]ori/i, 'oceanian'], [/philippines/i, 'filipino'], [/siam|thailand/i, 'thai'],
  [/germania|frisian|visigoth|bohemia|germany|prussia|swiss/i, 'german'], [/gaul|picts/i, 'celtic'], [/ireland/i, 'irish'], [/aegean|athens|argos|greece|byzantine/i, 'greek'], [/thrace|slavs|sorbs/i, 'south_slavic'], [/novgorod/i, 'russian'], [/poland|polish/i, 'polish'], [/ukraine/i, 'ukrainian'],
  [/phoenicia/i, 'levantine'], [/africa|benin|oyo|ashanti|dahomey|kanem|zimbabwe|rozvi/i, 'west_african'], [/maya|zapotec/i, 'mesoamerican'], [/etruria|sardinia|roman realm/i, 'italian'], [/castile/i, 'spanish'], [/portugal/i, 'portuguese'], [/brazil/i, 'portuguese'], [/france|french/i, 'french'], [/united kingdom|thirteen colonies|canada/i, 'english'], [/iran/i, 'persian'],
];
export const legendPeople = (nation, cultureId) => LEGEND.find(([re]) => re.test(nation || ''))?.[1] || cultureId || null;
/** { pool, old, people } for a nation with names of its own, or { culture, people } for one of the older lists. */
export function nationNamesFor(civ, country, cultureId, seed = 0) {
  const people = peopleOf(civ, country, cultureId, seed), pool = nameList(people, seed >>> 7);
  return pool ? { pool, old: (BAND[civ?.eraId] ?? 0) === 0, people } : people && people !== cultureId ? { culture: people, people } : people ? { people } : null;
}
