// Hakee tulokset vanhalta HHL-sivulta ja kirjoittaa ne tiedostoon data.json.
// Ajetaan GitHub Actionsissa muutaman minuutin välein (.github/workflows/paivita.yml).
// Tiedosto kirjoitetaan vain, jos tulokset ovat muuttuneet (tai kerran vuorokaudessa,
// jotta GitHub ei pysäytä ajastusta hiljaisina aikoina).

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const P = require('./parser.js');

const LAHDE = process.env.HHL_LAHDE || 'https://hhl.meskanen.com';
const DATA = 'data.json';
const TILASTOT_UUDELLEEN_PV = 7;
const latin1 = new TextDecoder('latin1');

async function hae(polku) {
  const url = LAHDE + polku.replace(/ /g, '%20');
  for (let yritys = 1; yritys <= 3; yritys++) {
    try {
      const r = await fetch(url, { headers: { 'User-Agent': 'HHL-uusi-sivu (paivitys)' } });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return latin1.decode(await r.arrayBuffer());
    } catch (e) {
      if (yritys === 3) throw new Error(`Haku epäonnistui: ${polku} (${e.message})`);
      await new Promise(ok => setTimeout(ok, 3000 * yritys));
    }
  }
}

const vanha = existsSync(DATA) ? JSON.parse(readFileSync(DATA, 'utf8')) : null;
const korjaukset = existsSync('nimikorjaukset.json')
  ? JSON.parse(readFileSync('nimikorjaukset.json', 'utf8')).korjaukset || {} : {};
const nyt = new Date().toISOString();

function kirjoita(d) {
  writeFileSync(DATA, JSON.stringify(d));
}

try {
  const ottelutHtml = await hae('/cgi-bin/ottelut/all');
  let data = {
    league: 'HHL – Hollola Hockey Liiga',
    season: (ottelutHtml.match(/ottelut\s+(\d{4})\s*\.\.\.\s*(\d{4})/i) || []).slice(1).join('–'),
    source: LAHDE,
    matches: P.parseMatches_(ottelutHtml),
    standings: P.parseStandings_(await hae('/cgi-bin/ottelut/sarja')),
    players: P.parsePlayers_(await hae('/cgi-bin/pelaajat/pisteporssi')),
    news: []
  };
  try { data.news = P.parseNews_(await hae('/cgi-bin/uutiset/print?joukkue=')); }
  catch { data.news = vanha?.news || []; }

  // Joukkueiden pelaajaluettelot (myös pelaajat, joilla ei ole vielä pisteitä).
  const joukkueet = [...new Set([...data.standings.map(s => s.team), ...data.matches.flatMap(m => [m.home, m.away])])].filter(Boolean);
  data.rosters = {};
  for (const j of joukkueet) {
    try { data.rosters[j] = P.parseRoster_(await hae('/cgi-bin/jasenet/joukkue?joukkue=' + encodeURIComponent(j))); }
    catch { data.rosters[j] = vanha?.rosters?.[j] || []; }
  }

  if (!data.matches.length || !data.standings.length) {
    throw new Error('Vanhalta sivulta ei löytynyt otteluita tai sarjataulukkoa – sivun rakenne on ehkä muuttunut.');
  }

  // Ottelukohtaiset tilastot: vanhoja otteluita ei haeta joka kerta uudelleen.
  const aiemmat = Object.fromEntries((vanha?.matches || []).filter(m => m.stats).map(m => [m.id, m.stats]));
  const raja = new Date(Date.now() - TILASTOT_UUDELLEEN_PV * 864e5).toISOString().slice(0, 10);
  for (const m of data.matches) {
    if (!m.statsId || !m.played) continue;
    if (aiemmat[m.id] && m.date < raja) { m.stats = aiemmat[m.id]; continue; }
    const polku = j => `/cgi-bin/tilastot/print?ottelu=${m.statsId}&joukkue=${encodeURIComponent(j)}&lohko=${m.lohko}`;
    try {
      const [h, a] = await Promise.all([hae(polku(m.home)), hae(polku(m.away))]);
      m.stats = { home: P.parseMatchStats_(h), away: P.parseMatchStats_(a) };
    } catch {
      if (aiemmat[m.id]) m.stats = aiemmat[m.id];
    }
  }

  data = P.applyFixes_(data, korjaukset);
  const hash = createHash('md5').update(JSON.stringify([data.matches, data.standings, data.players, data.news, data.rosters])).digest('hex');
  const muuttui = !vanha || vanha.hash !== hash || vanha.error;
  const vuorokausi = !vanha?.checkedAt || Date.now() - Date.parse(vanha.checkedAt) > 23 * 3600e3;

  if (muuttui || vuorokausi) {
    kirjoita({ ...data, hash, changedAt: muuttui && vanha?.hash !== hash ? nyt : (vanha?.changedAt || nyt), checkedAt: nyt, error: null });
    console.log(muuttui ? 'Tulokset muuttuivat – data.json päivitetty.' : 'Ei muutoksia, vuorokausittainen tarkistusmerkintä.');
  } else {
    console.log('Ei muutoksia.');
  }
} catch (e) {
  console.error('VIRHE:', e.message);
  // Pidetään viimeisin hyvä data, merkitään virhe (sivu näyttää siitä ilmoituksen).
  if (vanha && !vanha.error) kirjoita({ ...vanha, error: e.message, checkedAt: nyt });
  process.exitCode = 1; // GitHub lähettää omistajalle sähköpostin epäonnistuneesta ajosta
}
