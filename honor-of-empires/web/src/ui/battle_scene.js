// Presentation only. All coordinates use the existing 640-wide battle viewBox.
const colors = { blue: '#286acf', red: '#c3312c' };
const repeat = (n, fn) => Array.from({length:n}, (_,i)=>fn(i)).join('');

export function standard(side, sea=false) {
  const cloth=colors[side];
  return `<g class="field-standard" pointer-events="none" transform="translate(-12 -2) scale(${sea?.8:1})">
    <path d="M0 1V-25" stroke="#392513" stroke-width="2"/>
    <path d="M0 0V-25" stroke="#ffe4a2" stroke-width=".9"/>
    <path d="M0 -26l2 3-2 2-2-2Z" fill="#f8d673" stroke="#5c421c"/>
    <path d="M0 -22Q-6 -24 -15 -21L-12 -17 -15 -12Q-8 -15 0 -12Z" fill="${cloth}" stroke="#ffe098" stroke-width=".8"/>
    <path d="${side==='blue'?'M-10 -15L-7 -20 -4 -15Z':'M-7 -21L-4 -17 -7 -14 -10 -17Z'}" stroke="none" fill="#fff3cb"/></g>`;
}

// Both the trench geometry and the figures use these four firing bays per line.
export const bayPosition=(line,row)=>({x:403+line*42+(row%2?7:-7),y:62+row*48});
export function fieldWorks(level) {
  const count=Math.min(3,Math.max(0,Math.floor(level || 0)));
  if (!count) return '';
  const trench='M-7 21V79L7 93V127L-7 141V175L7 189V246';
  return `<g class="field-trenches" data-level="${count}" fill="none">
    ${repeat(17,i=>`<g transform="translate(${255+(i*79)%121} ${51+(i*47)%175}) scale(${.55+i%4*.24})">
      <ellipse rx="8" ry="5" fill="#332820" opacity=".55" stroke="#cba87b" stroke-width="1.4"/>
      <ellipse cy="-1" rx="6" ry="3.8" stroke="#534032" fill="#191913" opacity=".63"/></g>`)}
    ${repeat(count,i=>`<g transform="translate(${403+i*42} 0)">
      <path d="${trench}" stroke="#48321f" stroke-width="33" opacity=".76" stroke-linejoin="round"/>
      <path d="${trench}" stroke="#c2ac83" stroke-width="28" stroke-dasharray="4 1"/>
      <path d="${trench}" stroke="#211c16" stroke-width="19"/>
      <path d="${trench}" stroke="#534335" stroke-width="13" stroke-dasharray="2 1"/></g>`)}
    <path d="M369 22L367 242M360 22L365 242" stroke="#302923" stroke-width="1.3"/>
    ${repeat(16,i=>`<path d="M359 ${35+i*13}l12 6m-12 0l12-6" stroke="#382e23" stroke-width="1.5"/>`)}
  </g>`;
}

export function citadel(wall,era) {
  const modern=['industrial','modern','future'].includes(era);
  const wood=['ancient','bronze'].includes(era);
  const stone=wood?'#a6774b':modern?'#808787':'#b9ad93';
  const roof=modern?'#4b595c':'#943f2a';
  const breached=wall===0;
  const houses=repeat(12,i=>`<g transform="translate(${460+i%4*45} ${72+Math.floor(i/4)*62})">
    <rect x="-13" y="-8" width="29" height="25" fill="#241c16" opacity=".65"/>
    <rect x="-15" y="-12" width="28" height="22" fill="${stone}" stroke="#524637"/>
    <path d="M-16 -12H14V6H-16Z" fill="${roof}"/><path d="M-16 -12L-8 -4H6L14 -12" fill="#ffce88" opacity=".36"/>
    <path d="M-16 6L-8 -4H6L14 6" fill="#342118" opacity=".32"/></g>`);
  if(wall===null) return '<g class="open-town">'+houses+'</g>';
  const rampart='M646 43H421V110M421 158V225H646';
  const tower=(y)=>`<g transform="translate(421 ${y})">
    <rect x="-14" y="-11" width="33" height="32" rx="3" fill="#292019"/>
    <rect x="-16" y="-16" width="32" height="32" fill="${stone}" stroke="#392f22" stroke-width="2"/>
    <rect x="-11" y="-11" width="22" height="22" fill="#534938" stroke="#efdca4" stroke-dasharray="4 2" stroke-width="3"/>
    <rect x="-7" y="-7" width="14" height="14" fill="${roof}"/></g>`;
  return `<g class="field-citadel" data-wall="${wall}" fill="none">
    <path d="M0 148L426 134H640" stroke="#ceaf77" stroke-width="27" opacity=".5"/>
    <rect x="421" y="44" width="220" height="180" fill="#504333" opacity=".65"/>${houses}
    <path d="${rampart}" stroke="#453a2d" stroke-width="24"/>
    <path d="${rampart}" stroke="${stone}" stroke-width="17"/>
    <path d="${rampart}" stroke="#f6e2ae" stroke-dasharray="6 4" stroke-width="17"/>
    <path d="${rampart}" stroke="#897961" stroke-width="9"/>
    ${breached?repeat(15,i=>`<rect x="${400+i*13%41}" y="${116+i*7%36}" width="${3+i%6}" height="5" fill="${stone}" stroke="#493c2e"/>`):
    '<rect x="410" y="108" width="22" height="53" fill="#482e20" stroke="#302218" stroke-width="3"/><path d="M414 112V156M428 112V156M410 135H432" stroke="#bd8a4f" stroke-width="3"/>'}
    ${[44,105,163,224].map(tower).join('')}
    ${wall<65?'<path d="M410 62l16 9-10 8 12 10M410 183l16 5-12 7 15 11" stroke="#352b21" stroke-width="3"/>':''}
  </g>`;
}

// Use the recorded side, not the player, since the player may be defending.
export function fieldCaption(lab,resolved) {
  const d=lab.domain, last=lab.roundHistory.at(-1);
  if (d==='siege') {
    const city=lab.state.cities[lab.target];
    if (!city?.walls) return 'The town has no walls.';
    if ((city.wallHp??100)<=0) return 'The wall is breached.';
    return (city.wallHp??100)<65?'The wall is damaged.':'The gate still stands.';
  }
  if(d==='trench'){
    const position=resolved?last?.trace?.trench:null;
    const count=part=>Object.values(lab.trenchPlan?.[part]?.units||{}).some(n=>n>0);
    if(position?.outside||(!resolved&&count('outside'))){
      return (position?position.holding:count('holding'))?'Only troops in the trenches have cover.':'Counterattack · Defenders left cover.';
    }
    if(!resolved||!last)return 'Defenders hold the trench line.';
  }
  if (!resolved || !last) return d==='naval'?'Select a ship to inspect its group.':'Select a formation to inspect it.';
  const t=last.trace||{};
  const losses=['attacker','defender'].map(side=>Number(t[side+'Lost'])||0);
  const side=losses[0]>losses[1]?'Blue':'Red';
  if (t.attackerWithdrawn||t.defenderWithdrawn) return (t.attackerWithdrawn?'Blue':'Red')+' withdrew troops.';
  if (losses[0]===losses[1]) return losses[0]?'Both sides took equal losses.':'No new losses this round.';
  const phrase=d==='naval'?' lost more crew.':d==='trench'?' took heavier losses at the trenches.':' took heavier losses this round.';
  return side+phrase;
}
