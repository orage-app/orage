// Captions for the store screenshots (`npm run store-shots`), one per shot, in the order the
// stores show them. Each caption is two lines; the second is set in italic, as on orage.app.
const STORE_CAPTIONS = [
  { screen: 'Home, a calm sky', en: ['Your personal', 'weather app'], fr: ['Ta météo', 'intérieure'] },
  {
    screen: 'Home, your storm a few days away',
    en: ['A heads-up before', 'the weather turns'],
    fr: ['Une alerte avant que', 'le temps tourne'],
  },
  {
    screen: 'Forecast, list',
    en: ['A forecast', 'for the days ahead'],
    fr: ['Des prévisions', 'pour les jours à venir'],
  },
  { screen: 'Forecast, calendar', en: ['Your cycle,', 'month by month'], fr: ['Ton cycle,', 'mois par mois'] },
  {
    screen: 'Season',
    en: ['Advice for the sky', 'you’re under'],
    fr: ['Des conseils pour le ciel', 'au-dessus de ta tête'],
  },
  {
    screen: 'Journal',
    en: ['A page for you,', 'only if you want it'],
    fr: ['Une page pour toi,', 'seulement si tu en as envie'],
  },
  { screen: 'Settings', en: ['Your body is', 'not a product'], fr: ['Ton corps n’est pas', 'un produit'] },
];

const LANGUAGES = ['en', 'fr'];

// "en-3.png" → { lang: 'en', index: 2 }; anything else → undefined.
function parseShotName(name) {
  const match = /^(en|fr)-0*(\d+)\.png$/i.exec(name);
  if (!match) return undefined;
  const index = Number(match[2]) - 1;
  if (index < 0 || index >= STORE_CAPTIONS.length) return undefined;
  return { lang: match[1].toLowerCase(), index };
}

module.exports = { STORE_CAPTIONS, LANGUAGES, parseShotName };
