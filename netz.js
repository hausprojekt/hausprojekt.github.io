// Verbindung zu Supabase. Beide Werte sind öffentlich gedacht; den Zugriff regelt die Datenbank.
const SB = supabase.createClient('https://hpvopqdzngyjaalvtudz.supabase.co', 'sb_publishable_vs60ruedLrDhPIwKukGT1g_MmD0hgJz', { auth: { storageKey: 'hausprojekt-anmeldung' } });
const URLS = {}; // Adressen zum Ansehen der Dateien, laufen nach einer Stunde ab
const ja = ({ data, error }) => { if (error) throw error; return data; };
const ms = t => t ? Date.parse(t) : 0;
const SPALTEN = ['s', 'nr', 'status', 'notiz', 'dateien', 'fragen', 'fraus', 'plan', 'anfrage', 'modell'];

// Große Fotos vor dem Hochladen verkleinern, Pläne bleiben gut lesbar
async function kleiner(f) {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type) || f.size < 900000) return f;
  try {
    const b = await createImageBitmap(f), k = Math.min(1, 3200 / Math.max(b.width, b.height)), c = document.createElement('canvas');
    c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(b, 0, 0, c.width, c.height);
    const n = await new Promise(r => c.toBlob(r, 'image/jpeg', .86)); return n && n.size < f.size ? n : f;
  } catch (e) { return f; }
}
async function hochladen(f, projekt) {
  const typ = f.type || (/\.pdf$/i.test(f.name) ? 'application/pdf' : /\.hei[cf]$/i.test(f.name) ? 'image/heic' : '');
  if (!/^image\/(jpeg|png|webp|gif|heic|heif)$|^application\/pdf$/.test(typ)) throw Error('nur Bilder und PDF');
  const n = await kleiner(f), t = n.type || typ; if (n.size > 33554432) throw Error('größer als 32 MB');
  const id = projekt + '/' + crypto.randomUUID() + '.' + (t.split('/')[1] || 'dat').replace('jpeg', 'jpg');
  ja(await SB.storage.from('haus').upload(id, n, { contentType: t })); if (/^image\/(?!hei)/.test(t)) URLS[id] = URL.createObjectURL(n); return { id };
}

// Berater: alle Projekte, geschrieben wird nur, was sich geändert hat
function beraterDb() {
  const SRV = new Map(), BASIS = new Map(); let hoeren = null, offen = 0, lauf = 0;
  const holen = async () => {
    if (!hoeren || offen) return; const n = ++lauf, rows = ja(await SB.from('haus_projekte').select('*')); if (offen || n !== lauf) return;
    SRV.clear(); for (const r of rows) SRV.set(r.id, r);
    for (const r of rows) if (r.muell.length) { SB.storage.from('haus').remove(r.muell).then(({ error }) => { if (!error) return SB.from('haus_projekte').update({ muell: [] }).eq('id', r.id).then(() => {}); }); }
    hoeren({ docs: rows.map(r => ({ id: r.id, data: () => ({ ...Object.fromEntries(SPALTEN.map(k => [k, r[k]])), plan: r.plan || undefined, token: r.token, mit_link: r.mit_link, link: '', neu: ms(r.erstellt), geoeffnet: ms(r.geoeffnet), zuletzt: ms(r.zuletzt), abgeschickt: ms(r.abgeschickt), geraete: r.geraete || {}, modell_log: r.modell_log || {}, kunde: r.kunde, titel: r.titel || '', vom_kunden: !!r.vom_kunden, weg: ms(r.weg), auftrag: r.auftrag || {} }) })) });
  };
  // Stand, wie ihn die Übersicht zuletzt bekommen hat. Nur eigene Änderungen daran werden geschrieben.
  const basis = (id, d) => BASIS.set(id, Object.fromEntries(SPALTEN.map(k => [k, ordne(d[k] === undefined ? null : d[k])])));
  return {
    holen, basis,
    collection: () => ({ onSnapshot(f, fehler) { hoeren = f; holen().catch(fehler); setInterval(() => { if (!document.hidden) holen().catch(() => {}); }, 15000); document.addEventListener('visibilitychange', () => { if (!document.hidden) holen().catch(() => {}); }); } }),
    doc: pfad => { const id = pfad.split('/')[1]; return {
      async set(d) { offen++; try {
        const neu = Object.fromEntries(SPALTEN.map(k => [k, d[k] === undefined ? null : d[k]])), alt = SRV.get(id);
        if (!alt) { const r = ja(await SB.from('haus_projekte').insert({ id, token: d.token, mit_link: !!d.mit_link, ...(d.kunde ? { kunde: d.kunde, titel: d.titel || '' } : {}), ...neu }).select().single()); SRV.set(id, r); basis(id, neu); return; }
        const b = BASIS.get(id) || {}, u = {}; for (const k of SPALTEN) if (ordne(neu[k]) !== (b[k] === undefined ? ordne(alt[k]) : b[k])) u[k] = neu[k]; if (!Object.keys(u).length) return;
        const r = ja(await SB.from('haus_projekte').update(u).eq('id', id).select().maybeSingle()); if (!r) throw Error('Das Projekt gibt es nicht mehr.'); SRV.set(id, r); for (const k in u) b[k] = ordne(u[k]); BASIS.set(id, b);
      } finally { offen--; } },
      async delete() { offen++; try { const r = SRV.get(id); ja(await SB.from('haus_projekte').delete().eq('id', id)); SRV.delete(id); const l = r ? [...r.dateien.map(f => f.id), ...r.muell, ...(r.modell && r.modell.ort && r.modell.ort.luft || [])] : []; if (l.length) await SB.storage.from('haus').remove(l); } finally { offen--; } }
    }; }
  };
}
const ordne = v => JSON.stringify(v, (k, x) => x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.keys(x).sort().map(k => [k, x[k]])) : x);
const beraterDateien = { upload: hochladen, delete: async id => { ja(await SB.storage.from('haus').remove([id])); } };
// Vorschaubilder nachladen
let holt = false; const FEHLT = {}; // fehlende Dateien nicht ständig neu anfragen
async function bilder() {
  if (holt) return; const offen = [...document.querySelectorAll('[data-b]')].filter(e => !e.dataset.da), fehlt = [...new Set(offen.map(e => e.dataset.b).filter(i => !URLS[i] && !(FEHLT[i] > Date.now())))];
  const setze = () => offen.forEach(e => { const u = URLS[e.dataset.b]; if (u) { e.dataset.da = 1; e[e.tagName === 'A' ? 'href' : 'src'] = u; } });
  setze(); if (!fehlt.length) return; holt = true;
  try { for (const r of ja(await SB.storage.from('haus').createSignedUrls(fehlt, 3600))) URLS[r.path] = r.signedUrl || ''; setTimeout(() => fehlt.forEach(i => delete URLS[i]), 3300000); } catch (e) {}
  for (const i of fehlt) if (!URLS[i]) FEHLT[i] = Date.now() + 30000; holt = false; setze();
  offen.forEach(e => { if (e.isConnected && !e.dataset.da && FEHLT[e.dataset.b] && e.tagName === 'IMG') { const t = document.createElement('b'); t.textContent = 'Bild lädt gerade nicht'; e.replaceWith(t); } }); if (document.querySelector('[data-b]:not([data-da])')) bilder();
}

// Kunde: nur das eigene Projekt über den geheimen Link
function kundenDb(token, sag) {
  let wieder = null, weg = false; const rpc = async (f, a) => ja(await SB.rpc(f, { t: token, ...a }));
  const db = { rpc, doc: () => ({ async set(d) {
    clearTimeout(wieder); const daten = { s: d.s, nr: d.nr, antworten: Object.fromEntries((d.fragen || []).map(f => [f.i, f.a || ''])), arten: Object.fromEntries((d.dateien || []).map(f => [f.id, f.art || ''])) };
    if (d.plan && d.plan.d) { daten.plan_d = d.plan.d; daten.plan_m = d.plan.m || {}; }
    try { await rpc('haus_speichern', { daten }); if (weg) sag('Wieder verbunden, alles ist gespeichert.'); weg = false; } catch (e) { weg = true; sag('Keine Verbindung. Es wird gleich noch einmal versucht.', 1); wieder = setTimeout(() => db.doc().set(d).catch(() => {}), 5000); throw e; }
  } }) };
  return db;
}

// Womit geöffnet: nur die Art des Geräts, kein Modell. iPads geben sich als Mac aus, haben aber einen Touchscreen
function geraeteArt() {
  const u = navigator.userAgent, t = navigator.maxTouchPoints > 0;
  if (/iPad|Tablet/i.test(u) || (/Macintosh/.test(u) && t) || (/Android/i.test(u) && !/Mobile/i.test(u))) return 'tablet';
  return /iPhone|iPod|Android|Mobile/i.test(u) ? 'handy' : 'computer';
}
