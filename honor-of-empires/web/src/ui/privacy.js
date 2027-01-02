/** The privacy page inside the game. The same words, as a web page, go into the Play listing (docs/PRIVACY.md). */
export const PRIVACY = [
  ['Your game stays with you', 'Honor of Empires needs no account. Campaigns, settings and reports are stored on your phone and are not sent to Genesis Entertainment.'],
  ['Premium', 'Google Play handles the payment. The game learns only that Premium was bought, and keeps the receipt on your phone so that you can play offline.'],
  ['Ads', 'The Lite game shows a small Google banner on the title page and under its pages. A longer ad plays only when you ask for a reward. The Google ads service may use your IP address, advertising ID, device details and how you use the ad, to show and measure ads and prevent fraud. Where the law asks for it, you choose first, and can change your choice in Settings. Premium players see only the reward ads they ask for.'],
  ['Children', 'The game is not made for children under 13.'],
  ['Questions', 'Write to Growinginohio88@gmail.com. Last changed 2 January 2027.'],
];
export const privacyHtml = () => `<div class="pr-in"><h2 id="h-prem" tabindex="-1">PRIVACY</h2><dl class="pr-priv">${PRIVACY.map(([h, t]) => `<dt>${h}</dt><dd>${t}</dd>`).join('')}</dl><div class="pr-acts"><button class="btn solid" data-pr="close">DONE</button></div></div>`;
