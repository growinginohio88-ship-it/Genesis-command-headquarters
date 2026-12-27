/** Fictional character name/presentation metadata. No inference of nationality from faces.
 * Historical figures and existing stored names remain unchanged.
 * These subsets are drawn from the established game name pools; gender-neutral
 * names may be used by either authored character presentation.
 */
import {CULTURE_NAMES} from './great_people.js';
import {nationNamesFor} from './nation_names.js';
const FEMININE={
 nile:['Henuttawy','Nebet','Tiy','Mutnofret'],
 mesopotamian:['Nidaba-ama','Ninshatapada','Iltani'],
 levantine:['Elissa','Batnoam'],
 anatolian:['Tawananna'],
 aegean:['Ismene','Kleobule','Melissa','Phaidra','Xanthippe','Diotima','Praxagora'],
 italic:['Cornelia','Julia','Aemilia','Claudia','Valeria','Octavia'],
 iberian:['Beatriz','Elvira','Ines','Jimena','Mencia','Sancha','Teresa','Urraca'],
 berber:['Dihya','Itto','Tanirt','Tiziri','Menna','Tafsut'],
 celtic:['Brigid','Deirdre','Gwen','Niamh','Rhiannon','Una','Branwen'],
 germanic:['Brunhild','Gisela','Ingrid','Mathilde','Ragnhild','Ulfhild','Hedwig','Astrid'],
 balkan:['Desislava','Jelena','Milica','Stanislava','Teodora','Ilinca'],
 steppe:['Khutulun','Sorghaghtani','Yesui'],
 iranian:['Gordiya','Parisa','Roshanak','Shirin','Azarmidokht'],
 indic:['Bhavani','Devika','Kamala','Lalita','Nalini','Radha','Uma','Yashoda','Kavya'],
 sinitic:['Chunhua','Huiyin','Lianhua','Qingzhao','Ruoxi','Xiaoling'],
 east_asian:['Sachiko','Yoshiko','Seoyeon','Hyejin','Lan','Tomoe','Yuna'],
 austronesian:['Dewi','Lestari','Nyai','Putri','Bunga','Malaya','Tala'],
 bantu:['Abena','Chiamaka','Folasade','Lindiwe','Nkechi','Thandiwe','Nandi'],
 mesoamerican:['Itzel','Xochitl','Ix Chel','Citlali'],
 andean:['Chaska','Mama Ocllo','Killa'],
 american:['Chenoa','Dyani','Halona','Nayeli','Aponi'],
 arctic:['Aino','Saara','Vasilisa'],
 oceanian:['Hine','Kiri','Pania','Leilani','Mahina']
};
export const presentationForName=(cultureId,name)=>{
 const names=CULTURE_NAMES[cultureId],f=FEMININE[cultureId]||[];
 if(!names||!name)return null;
 const match=g=>names.order==='fg'?name.endsWith(' '+g):name===g||name.startsWith(g+' ');
 if(f.some(match))return 'female';
 if(names.given.some(match))return 'male';
 return null;
};
const mix=n=>{n=(n>>>0)^((n>>>0)>>>16);n=Math.imul(n,0x7feb352d);n^=n>>>15;n=Math.imul(n,0x846ca68b);return (n^(n>>>16))>>>0;};
/** `nation`: {civ, country} of the capital; a real nation of a later-era start has names of its own. */
export function generatedPersonIdentity(cultureId,seed,presentation=null,nation=null){
 const own=nation&&nationNamesFor(nation.civ,nation.country,cultureId,mix(seed^0x51ab7e3d)),folk=own?.people;
 if(own?.culture)cultureId=own.culture;
 if(own?.pool){
  const P=own.pool,chosen=presentation==='female'||presentation==='male'?presentation:mix(seed^0x7ac34119)%100<20?'female':'male';
  const given=P[chosen][mix(seed^0xa2c79b3d)%P[chosen].length],fams=own.old&&P.old||P.family,family=fams[mix(seed^0x294ac9f1)%fams.length];
  return {name:P.order==='fg'?family+' '+given:given+' '+family,portraitPresentation:chosen,...(folk?{folk}:{})};
 }
 const id=CULTURE_NAMES[cultureId]?cultureId:'oceanian',names=CULTURE_NAMES[id],f=FEMININE[id]||[];
 const female=f.filter(n=>names.given.includes(n)),male=names.given.filter(n=>!female.includes(n));
 const chosen=presentation==='female'||presentation==='male'?presentation:mix(seed^0x7ac34119)%100<20?'female':'male';
 const actual=chosen==='female'&&female.length?'female':'male',pool=actual==='female'?female:male;
 const given=pool[mix(seed^0xa2c79b3d)%pool.length];
 const fam=names.family.filter(n=>actual==='male'?!/^(daughter of|ni )|dottir$/i.test(n):!/^(son of|mac |ap )|sson$/i.test(n));
 let family=fam[mix(seed^0x294ac9f1)%fam.length];
 if(id==='italic'&&actual==='female')family=family.replace(/us$/,'a');
 return {name:names.order==='fg'?family+' '+given:given+' '+family,portraitPresentation:actual,...(folk?{folk}:{})};
}
