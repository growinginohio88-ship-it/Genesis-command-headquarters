import { deedChips } from './deeds_ui.js';
import { personAttributes, ATTRIBUTE_KEYS } from '../sim/person_attributes.js';
const labels={statecraft:'Statecraft',military:'Military',education:'Education',faith:'Faith'};
export function attributeCards(gp,highlight=''){
 const stats=personAttributes(gp);
 return '<div class="phase104-attributes">'+ATTRIBUTE_KEYS.map(k=>'<span class="'+(k===highlight?'focus':'')+'"><img src="./src/assets/'+(k==='faith'?'ui/cross.svg':'phase104/attribute_'+k+'.webp')+'" alt=""><span>'+labels[k]+'</span><b>'+stats[k]+'</b></span>').join('')+'</div>'+deedChips(gp);
}
export function diplomacyCategoryIcon(k){return '<img class="phase104-dip-category" src="./src/assets/phase104/diplomacy_category_'+k+'.webp" alt="">';}
