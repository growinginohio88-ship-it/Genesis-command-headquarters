/** The people of the War for the Isles, painted for it (ART-WO-033): name → file in assets/great_people/isles. Wallace and Bruce keep their own. */
const FACES = Object.freeze({
  'Edward I': 'edward_i', 'King Edward I': 'edward_i', 'Edward II': 'edward_ii', 'Isabella of France': 'isabella_of_france', 'Thomas of Lancaster': 'thomas_of_lancaster', 'Piers Gaveston': 'piers_gaveston',
  'Hugh Despenser': 'hugh_despenser', 'Roger Mortimer': 'roger_mortimer', 'Aymer de Valence': 'aymer_de_valence', 'John Comyn': 'john_comyn', 'James Douglas': 'james_douglas', 'Andrew Moray': 'andrew_moray',
  'William Lamberton': 'william_lamberton', 'Edward Bruce': 'edward_bruce', 'Marion Braidfute': 'marion_braidfute', 'Llywelyn Bren': 'llywelyn_bren', 'Gwenllian of Gwynedd': 'gwenllian_of_gwynedd',
  'Domhnall O Neill': 'domhnall_o_neill', 'Angus Og MacDonald': 'angus_og_macdonald',
});
/** The painting of a named person of the story, or null. A child does not wear the face they will have when grown. */
export const islesFace = (name, age = 30) => age >= 16 && Object.hasOwn(FACES, name || '') ? `./src/assets/great_people/isles/${FACES[name]}.webp` : null;
