/**
 * Names for the first peoples (4500 BC). Nobody was called "Texas Realm" then, and almost none of the real names of that
 * age survive, so these are made up from sounds of each region. They are plainly invented: no real people is claimed.
 */
const S = {
  andean: ['Wa,Qo,Chu,Ta,Hua,Pa,Su,Ma', 'ri,lla,ma,cha,ta,ya', 'ri,co,ma,ya,nca,qui'], mesoamerican: ['Xo,Te,Ka,Itz,Na,Cu,Tla,Po', 'chi,ma,la,cu,yo,ta', 'pan,tla,ka,mal,tec,co'],
  american: ['Oha,Ta,Wa,Ke,Na,Sha,Mi,Cho', 'wa,ko,ni,ta,ha,mi', 'ta,nee,ka,wah,ki,la'], arctic: ['Ka,Ni,Tu,Si,U,Qa', 'na,ki,lu,qi,mi', 'vik,miut,tak,nuk,qa'], oceanian: ['Wa,Mo,Ta,Ngu,Ka,Pa,Yo', 'ra,ru,lu,na,ka,ri', 'ngu,ra,wi,ta,ri,mu'],
  austronesian: ['Ta,La,Ma,Ba,Su,Ka', 'ga,li,na,ra,lu', 'yan,wan,log,tang,ri'], indic: ['Ka,Su,Ma,Va,Dha,Na,Ti', 'ra,la,va,mu,ka,ri', 'du,ra,ya,li,pur,na'], east_asian: ['Ha,Ka,To,Mi,Na,So', 'na,mi,ra,se,ko', 'to,ra,ne,ka,wa'],
  sinitic: ['Yan,Luo,Han,Shu,Wei,Dao,Zha,Qi', 'ga,li,lu,sha,ya', 'shan,tai,mu,wen,ku,ge'], steppe: ['Bo,Tar,Al,Kha,Tu,Sar,Ur', 'ta,ka,ga,ru,la', 'gan,mat,ur,tai,kan'], iranian: ['Ar,Ma,Za,Par,Su,Da', 'ta,ga,ra,na,shi', 'van,nak,das,ra,yan'],
  mesopotamian: ['U,La,E,Shu,Ki,Na,Er', 'ba,ru,ri,gu,la', 'du,gar,shur,nu,kesh'], levantine: ['Ya,Qa,Me,Tsa,Ha,Be', 'ra,ri,no,la,ma', 'kh,dar,lon,mat,rim'], anatolian: ['Ha,Ku,Ar,Ta,Wi,Pu', 'li,la,ru,na,ha', 'ssa,nda,wa,tta,ya'],
  nile: ['Na,Ba,Me,Ta,He,Khe', 'qa,da,ri,na,ma', 'ta,ri,da,mu,net'], berber: ['Ta,A,Ma,Ti,Ga', 'ma,za,ra,la,di', 'zit,ght,ren,ssa,ra'], bantu: ['Nko,Ba,Ma,Lu,Ki,Za,Mbo', 'li,nga,ro,la,ta', 'ba,ndu,la,mbe,ni'],
  aegean: ['Ko,Pe,Ta,My,Ka,La', 'ri,la,no,the,sa', 'nth,ssos,ra,na,kos'], italic: ['Ve,Sa,Ti,Lu,Ca,O', 'ne,bi,ra,la,ti', 'ni,sco,no,ra,ti'], iberian: ['Ta,Be,Lu,A,Ca,I', 'ru,ti,la,ba,si', 'ga,ro,ntu,ri,ka'],
  celtic: ['Bre,Du,Cae,Ar,Lu,Mo', 'no,ga,ra,li,ta', 'nn,dun,ch,wen,ra'], germanic: ['Hal,Tor,Win,Ge,Ru,Al', 'da,mu,ri,la,go', 'ng,mar,vik,rn,den'], balkan: ['Vin,Tri,Da,Kar,Ve,Ha', 'ca,do,ra,na,ti', 'van,dra,sta,na,lin'],
};
const TABLE = Object.fromEntries(Object.entries(S).map(([k, v]) => [k, v.map(x => x.split(','))]));
const KIND = { arctic: ['Hunters', 'Clans'], desert: ['Tribes', 'Clans'], mountains: ['Hillfolk', 'Clans'], woodland: ['Foresters', 'Clans'], jungle: ['Foresters', 'Clans'], plains: ['Tribes', 'Herders'] };
const mix = (n) => { let v = (n ^ 0x9e3779b9) >>> 0; v = Math.imul(v ^ (v >>> 16), 0x45d9f3b) >>> 0; v = Math.imul(v ^ (v >>> 16), 0x45d9f3b) >>> 0; return (v ^ (v >>> 16)) >>> 0; };
/** A place name in the sounds of its region; the same land always has the same one. `turn` gives another when it is taken. */
export function ancientPlace(cultureId, id, turn = 0) {
  const [a, b, c] = TABLE[cultureId] || TABLE.american; let h = mix(Number(String(id).replace(/\D/g, '')) * 31 + turn * 977);
  const pick = l => { const x = l[h % l.length]; h = mix(h); return x; };
  const first = pick(a), long = turn > 3 || h % 3 === 0; const middle = long ? pick(b) : '', last = pick(c);
  return (first + middle + (turn > 6 ? pick(b) : '') + last).replace(/([aeiou])\1/g, '$1');
}
/** The people living there: "Khatamat Herders". */
export function ancientPeople(cultureId, id, terrain, coastal, taken = () => false) {
  for (let n = 0; n < 60; n++) { const place = ancientPlace(cultureId, id, n), kinds = coastal && terrain !== 'arctic' ? ['Fishers', ...(KIND[terrain] || KIND.plains)] : KIND[terrain] || KIND.plains, name = `${place} ${kinds[mix(Number(String(id).replace(/\D/g, '')) + n) % kinds.length]}`; if (!taken(name)) return name; }
  return `${ancientPlace(cultureId, id, 61)} ${id} Clans`;
}
