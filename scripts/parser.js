/* ============================================================
 * JÄSENNIN – muuttaa vanhan HHL-sivun HTML:n dataksi.
 * Puhdasta JavaScriptiä, ei riipu Apps Scriptistä.
 * ============================================================ */

var KK = { tammikuuta:1, helmikuuta:2, maaliskuuta:3, huhtikuuta:4, toukokuuta:5, kesakuuta:6,
  'kesäkuuta':6, heinakuuta:7, 'heinäkuuta':7, elokuuta:8, syyskuuta:9, lokakuuta:10,
  marraskuuta:11, joulukuuta:12 };

/** Korjaa tekstit, joissa UTF-8 on tallennettu Latin-1:nä (esim. "BrÃ¤nnare" -> "Brännare"). */
function fixMojibake_(s) {
  return s.replace(/[\xC2-\xF4][\x80-\xBF]+/g, function (m) {
    try {
      return decodeURIComponent(m.split('').map(function (c) {
        return '%' + ('0' + c.charCodeAt(0).toString(16)).slice(-2);
      }).join(''));
    } catch (e) { return m; }
  });
}

function decode_(s) {
  s = String(s || '')
    .replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>').replace(/&quot;/gi, '"').replace(/&copy;/gi, '©')
    .replace(/&#(\d+);/g, function (_, n) { return String.fromCharCode(+n); });
  return fixMojibake_(s);
}

function text_(html) {
  return decode_(String(html || '').replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function num_(s) {
  var t = String(s == null ? '' : s).trim().replace(',', '.');
  if (t === '' || isNaN(+t)) return null;
  return +t;
}

/** "27.09.2026" -> "2026-09-27" */
function isoDate_(fi) {
  var m = String(fi || '').match(/(\d{1,2})\.(\d{1,2})\.(\d{4})/);
  if (!m) return '';
  return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
}

/** Palauttaa sisimmät taulukot: [{pos, title, rows:[[{html,text}]]}] */
function innerTables_(html) {
  var out = [], re = /<table[^>]*>((?:(?!<table)[\s\S])*?)<\/table>/gi, m;
  while ((m = re.exec(html))) {
    var before = html.slice(0, m.index);
    var h = before.match(/<h3>([\s\S]*?)<\/h3>(?![\s\S]*<h3>)/i);
    var rows = [], rr = /<tr[^>]*>([\s\S]*?)<\/tr>/gi, r;
    while ((r = rr.exec(m[1]))) {
      var cells = [], cr = /<td[^>]*>([\s\S]*?)(?=<td[\s>]|<\/tr>|$)/gi, c;
      var rowHtml = r[1];
      while ((c = cr.exec(rowHtml))) {
        var cellHtml = c[1].replace(/<\/td>\s*$/i, '');
        cells.push({ html: cellHtml, text: text_(cellHtml) });
      }
      if (cells.length) rows.push(cells);
    }
    out.push({ pos: m.index, title: h ? text_(h[1]) : '', rows: rows });
  }
  return out;
}

function headerIndex_(row) {
  var idx = {};
  row.forEach(function (c, i) { idx[c.text.toLowerCase()] = i; });
  return idx;
}

/* ---------- Otteluohjelma: /cgi-bin/ottelut/all ---------- */
function parseMatches_(html) {
  var t = innerTables_(html).filter(function (t) {
    return t.rows.length && t.rows[0][0] && t.rows[0][0].text === 'Kierros';
  })[0];
  if (!t) return [];
  var H = headerIndex_(t.rows[0]);
  var g = function (row, name) { var i = H[name]; return i == null || !row[i] ? '' : row[i].text; };
  var res = function (cell) { var a = (cell && cell.html.match(/alt="([^"]+)"/i)) || []; return a[1] || ''; };
  return t.rows.slice(1).map(function (row) {
    var statsCell = row[H['tilastot koti']] || row[14];
    var idm = statsCell && statsCell.html.match(/ottelu=(\d+)/);
    var lohkom = statsCell && statsCell.html.match(/lohko=(\d+)/);
    var home = g(row, 'koti'), away = g(row, 'vieras');
    var hg = num_(g(row, 'km')), ag = num_(g(row, 'vm'));
    var date = isoDate_(g(row, 'pvm'));
    var time = g(row, 'klo');
    return {
      id: idm ? idm[1] : (date + '_' + time + '_' + home).replace(/[^\w\-]/g, ''),
      statsId: idm ? idm[1] : null,
      lohko: lohkom ? lohkom[1] : g(row, 'lohko') || '0',
      round: num_(g(row, 'kierros')),
      weekday: g(row, 'vp'),
      date: date,
      time: time,
      home: home,
      away: away,
      place: g(row, 'paikka'),
      homeGoals: hg,
      awayGoals: ag,
      played: hg != null && ag != null,
      homeResult: res(row[H['koti']]),
      organizer: g(row, 'jarj.'),
      referee: g(row, 'paatuomari'),
      linesman: g(row, 'linjatuomari'),
      note: g(row, 'huom')
    };
  }).filter(function (m) { return m.home && m.away && m.date; });
}

/* ---------- Sarjatilanne: /cgi-bin/ottelut/sarja ---------- */
function parseStandings_(html) {
  var t = innerTables_(html).filter(function (t) {
    return t.rows.length && t.rows[0].some(function (c) { return c.text === 'Joukkue'; }) &&
      t.rows[0].some(function (c) { return c.text === 'Maaliero'; });
  })[0];
  if (!t) return [];
  var H = headerIndex_(t.rows[0]);
  var n = function (row, k) { return num_(row[H[k]] ? row[H[k]].text : ''); };
  return t.rows.slice(1).map(function (row) {
    return {
      rank: n(row, 'sija'), team: row[H['joukkue']].text,
      points: n(row, 'pisteet'), gp: n(row, 'ottelut'), w: n(row, 'voitot'),
      t: n(row, 'tasapelit'), l: n(row, 'tappiot'),
      gf: n(row, 'tehdyt maalit'), ga: n(row, 'päästetyt maalit'), diff: n(row, 'maaliero')
    };
  }).filter(function (r) { return r.team; });
}

/* ---------- Pörssit: /cgi-bin/pelaajat/pisteporssi ---------- */
function parsePlayers_(html) {
  var players = {};
  var key = function (name, team) { return name + '|' + team; };
  innerTables_(html).forEach(function (t) {
    if (!t.rows.length || t.rows[0][0].text !== 'Sija') return;
    var H = headerIndex_(t.rows[0]);
    t.rows.slice(1).forEach(function (row) {
      var name = row[H['pelaaja']].text.replace(/\s+/g, ' ').trim();
      var team = row[H['joukkue']].text;
      if (!name) return;
      var k = key(name, team);
      var p = players[k] || (players[k] = { name: name, team: team, number: '', g: 0, a: 0, pts: 0, pim2: 0, pim5: 0, pim: 0 });
      var v = function (c) { var i = H[c]; return i == null ? null : num_(row[i].text); };
      p.number = p.number || row[H['numero']].text;
      if (v('maalit') != null) p.g = v('maalit');
      if (v('syotot') != null) p.a = v('syotot');
      if (v('pisteet') != null) p.pts = v('pisteet');
      if (v('pienet') != null) p.pim2 = v('pienet');
      if (v('isot') != null) p.pim5 = v('isot');
      if (v('yhteensa') != null) p.pim = v('yhteensa');
    });
  });
  return Object.keys(players).map(function (k) {
    var p = players[k]; p.pts = p.pts || (p.g + p.a); return p;
  });
}

/* ---------- Ottelun tilastot: /cgi-bin/tilastot/print ---------- */
function parseMatchStats_(html) {
  var t = innerTables_(html).filter(function (t) {
    return t.rows.length && t.rows[0][0].text === 'Nro';
  })[0];
  if (!t) return [];
  var H = headerIndex_(t.rows[0]);
  var n = function (row, k) { var i = H[k]; return i == null ? 0 : (num_(row[i].text) || 0); };
  // Tiivis muoto: [numero, nimi, maalit, syötöt, jäähyminuutit]
  return t.rows.slice(1).map(function (row) {
    var name = row[H['pelaaja']].text.replace(/\s+/g, ' ').trim();
    var g = n(row, 'maalit'), a = n(row, 'syotot'), pim = n(row, 'jaahyt yhteensa');
    if (!name && !(g || a || pim)) return null;
    return [row[H['nro']].text, name || '(nimi puuttuu)', g, a, pim];
  }).filter(Boolean);
}

/* ---------- Uutiset: /cgi-bin/uutiset/print?joukkue= ---------- */
function parseNews_(html) {
  var out = [], re = /<a id="id(\d+)"><\/a>([\s\S]*?)(?=<a id="id\d+"><\/a>|<\/td><\/tr><\/table><p\/><center>|$)/gi, m;
  while ((m = re.exec(html))) {
    var block = m[2];
    var title = (block.match(/<b>([\s\S]*?)<\/b>/i) || [])[1] || '';
    var dateTxt = text_((block.match(/<td align="right">([\s\S]*?)<\/td>/i) || [])[1] || '');
    var dm = dateTxt.toLowerCase().match(/(\d{1,2})\s+([a-zäö]+)\s+(\d{4})/);
    var date = '';
    if (dm && KK[dm[2]]) date = dm[3] + '-' + ('0' + KK[dm[2]]).slice(-2) + '-' + ('0' + dm[1]).slice(-2);
    var bodyHtml = block.replace(/^[\s\S]*?<\/table>/i, '');
    var paras = bodyHtml.split(/<\/?p[^>]*>|<br\s*\/?>/i).map(text_).filter(Boolean);
    out.push({ id: m[1], title: text_(title), date: date, body: paras });
  }
  return out.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
}


/* ---------- Joukkueen pelaajat: /cgi-bin/jasenet/joukkue?joukkue=X ---------- */
// Tiivis muoto: [numero, nimi, rooli]  (rooli: MV = maalivahti, P = puolustaja, H = hyökkääjä)
function parseRoster_(html) {
  var t = innerTables_(html).filter(function (t) {
    return t.rows.length && t.rows[0][0] && t.rows[0][0].text === 'Numero' &&
      t.rows[0].some(function (c) { return c.text === 'Rooli'; });
  })[0];
  if (!t) return [];
  var H = headerIndex_(t.rows[0]);
  return t.rows.slice(1).map(function (row) {
    var name = row[H['pelaaja']] ? row[H['pelaaja']].text.replace(/\s+/g, ' ').trim() : '';
    if (!name) return null;
    return [row[H['numero']] ? row[H['numero']].text : '', name, row[H['rooli']] ? row[H['rooli']].text.toUpperCase() : ''];
  }).filter(Boolean);
}

/**
 * Nimikorjaukset: { "Pyh?j?rvi": "Pyhäjärvi", "Pekka Pyykk": "Pekka Pyykkö" }
 * - Jos korjattava sisältää kysymysmerkin, se korvataan missä tahansa tekstin osassa.
 * - Muuten korjaus tehdään vain, kun koko teksti (esim. koko nimi) on täsmälleen sama.
 */
function applyFixes_(obj, fixes) {
  var keys = Object.keys(fixes || {}).filter(Boolean);
  if (!keys.length) return obj;
  var partial = keys.filter(function (k) { return k.indexOf('?') >= 0; });
  var fix = function (s) {
    if (Object.prototype.hasOwnProperty.call(fixes, s)) return fixes[s];
    partial.forEach(function (k) { if (s.indexOf(k) >= 0) s = s.split(k).join(fixes[k]); });
    return s;
  };
  var walk = function (v) {
    if (typeof v === 'string') return fix(v);
    if (Array.isArray(v)) return v.map(walk);
    if (v && typeof v === 'object') {
      var o = {};
      Object.keys(v).forEach(function (k) { o[k] = walk(v[k]); });
      return o;
    }
    return v;
  };
  return walk(obj);
}

if (typeof module !== 'undefined') {
  module.exports = { parseMatches_, parseStandings_, parsePlayers_, parseMatchStats_, parseNews_, parseRoster_, applyFixes_ };
}
