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

// Wer angemeldet ist: {name, rolle: 'admin' | 'extern', fach}. Externe bekommen nur zugeteilte Projekte, und nur über Funktionen der Datenbank
let ICH = null; const extern = () => !!ICH && ICH.rolle !== 'admin';
// Berater: alle Projekte, geschrieben wird nur, was sich geändert hat
function beraterDb() {
  const SRV = new Map(), BASIS = new Map(); let hoeren = null, offen = 0, lauf = 0;
  const holen = async () => {
    if (!hoeren || offen) return; const n = ++lauf, rows = ja(await (extern() ? SB.rpc('haus_extern_projekte', {}) : SB.from('haus_projekte').select('*'))); if (offen || n !== lauf) return;
    SRV.clear(); for (const r of rows) SRV.set(r.id, r);
    for (const r of rows) if (r.muell.length) { SB.storage.from('haus').remove(r.muell).then(({ error }) => { if (!error) return SB.from('haus_projekte').update({ muell: [] }).eq('id', r.id).then(() => {}); }); }
    hoeren({ docs: rows.map(r => ({ id: r.id, data: () => ({ ...Object.fromEntries(SPALTEN.map(k => [k, r[k]])), plan: r.plan || undefined, token: r.token, mit_link: r.mit_link, link: '', neu: ms(r.erstellt), geoeffnet: ms(r.geoeffnet), zuletzt: ms(r.zuletzt), abgeschickt: ms(r.abgeschickt), geraete: r.geraete || {}, modell_log: r.modell_log || {}, kunde: r.kunde, titel: r.titel || '', vom_kunden: !!r.vom_kunden, weg: ms(r.weg), auftrag: r.auftrag || {}, darf: r.darf || '', aufgabe: r.aufgabe || '' }) })) });
  };
  // Stand, wie ihn die Übersicht zuletzt bekommen hat. Nur eigene Änderungen daran werden geschrieben.
  const basis = (id, d) => BASIS.set(id, Object.fromEntries(SPALTEN.map(k => [k, ordne(d[k] === undefined ? null : d[k])])));
  return {
    holen, basis,
    collection: () => ({ onSnapshot(f, fehler) { hoeren = f; holen().catch(fehler); setInterval(() => { if (!document.hidden) holen().catch(() => {}); }, 15000); document.addEventListener('visibilitychange', () => { if (!document.hidden) holen().catch(() => {}); }); } }),
    doc: pfad => { const id = pfad.split('/')[1]; return {
      async set(d) { offen++; try {
        const neu = Object.fromEntries(SPALTEN.map(k => [k, d[k] === undefined ? null : d[k]])), alt = SRV.get(id);
        if (!alt && extern()) throw Error('Neue Projekte legt nur der Verwalter an.');
        if (!alt) { const r = ja(await SB.from('haus_projekte').insert({ id, token: d.token, mit_link: !!d.mit_link, ...(d.kunde ? { kunde: d.kunde, titel: d.titel || '' } : {}), ...neu }).select().single()); SRV.set(id, r); basis(id, neu); return; }
        const b = BASIS.get(id) || {}, u = {}; for (const k of SPALTEN) if (ordne(neu[k]) !== (b[k] === undefined ? ordne(alt[k]) : b[k])) u[k] = neu[k]; if (!Object.keys(u).length) return;
        if (extern() && alt.darf !== 'bearbeiten') throw Error('Du darfst dieses Projekt nur ansehen.');
        const r = ja(await (extern() ? SB.rpc('haus_extern_speichern', { p: id, d: u }) : SB.from('haus_projekte').update(u).eq('id', id).select().maybeSingle())); if (!r) throw Error('Das Projekt gibt es nicht mehr.'); SRV.set(id, r); for (const k in u) b[k] = ordne(u[k]); BASIS.set(id, b);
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

// Verbesserung vorschlagen: kleines Fenster, auf allen Seiten gleich. wo() liefert, woran gerade gearbeitet wird
function wunschAuf({ t, projekt, wo, gast }) {
  if (document.pointerLockElement) document.exitPointerLock();
  let d = document.getElementById('wud'); if (!d) {
    const st = document.createElement('style'); st.textContent = '#wud{border:0;border-radius:12px;padding:20px 22px;width:min(480px,calc(100vw - 28px));background:#fbfaf7;color:#20242b;font-size:17px}#wud::backdrop{background:#20242b99}#wud h2{font:700 27px "Barlow Semi Condensed",Barlow,sans-serif;margin:0 46px 4px 0;color:inherit;text-transform:none}#wud p{margin:0 0 12px;line-height:1.4;color:#454b55}#wud label{display:block;font-weight:600;margin:0 0 5px}#wud textarea,#wud input{width:100%;box-sizing:border-box;border:1.5px solid #b9b5aa;border-radius:7px;background:#fff;color:#20242b;font:inherit;padding:9px 11px;margin:0 0 12px}#wud textarea{min-height:120px;resize:vertical}#wud .wb{display:flex;gap:8px;flex-wrap:wrap}#wud button{min-height:44px;padding:0 16px;border:0;border-radius:7px;background:#e9e6dd;color:#20242b;font:inherit;font-weight:500;cursor:pointer}#wud button:hover{background:#dcd8cc}#wud .wb button:first-child{background:#20242b;color:#f3f1ea}#wud .wz{position:absolute;right:12px;top:12px;width:42px;padding:0;font-size:24px;line-height:1}#wud .wf{color:#a3260f;font-weight:500}#wud .wf:empty{display:none}#wud :focus-visible{outline:3px solid #20242b;outline-offset:1px}';
    document.head.append(st); d = document.createElement('dialog'); d.id = 'wud'; d.setAttribute('aria-labelledby', 'wuh'); document.body.append(d); d.addEventListener('keydown', e => { if (e.key !== 'Escape') e.stopPropagation(); }); d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-wuz]')) d.close(); });
  }
  const ort = wo(); d.innerHTML = `<h2 id="wuh">Was sollte besser werden?</h2><button type="button" class="wz" data-wuz="1" aria-label="Schließen">×</button><p>Dein Vorschlag geht direkt an Klaus.</p><form><label for="wut">Vorschlag</label><textarea id="wut" maxlength="3000"></textarea>${gast ? '<label for="wun">Dein Name, wenn du magst</label><input id="wun" type="text" maxlength="80" autocomplete="name">' : ''}<p class="wf" role="alert"></p><div class="wb"><button>Absenden</button><button type="button" data-wuz="1">Abbrechen</button></div></form>`;
  d.showModal(); d.querySelector('textarea').focus();
  d.querySelector('form').onsubmit = async e => { e.preventDefault(); const x = d.querySelector('textarea'), f = d.querySelector('.wf'), k = d.querySelector('.wb button'), n = d.querySelector('#wun'); if (x.value.trim().length < 3) { f.textContent = 'Beschreib kurz, was besser werden soll.'; x.focus(); return; } k.disabled = true; f.textContent = '';
    try { ja(await SB.rpc('haus_wunsch_senden', { t: t || '', d: { text: x.value.trim(), ort, projekt: projekt || '', name: n ? n.value.trim() : '' } })); d.innerHTML = '<h2 id="wuh" tabindex="-1">Danke, ist angekommen</h2><p>Klaus sieht deinen Vorschlag in seiner Übersicht.</p><div class="wb"><button type="button" data-wuz="1">Schließen</button></div>'; d.querySelector('button').focus(); }
    catch (z) { k.disabled = false; f.textContent = /Zu oft/.test(z.message || '') ? 'Heute sind schon sehr viele Vorschläge da. Versuch es morgen wieder.' : 'Das hat nicht geklappt. Prüf dein Internet und versuch es noch einmal.'; } };
}
const WUBI = '<svg viewBox="0 0 24 24" aria-hidden="true" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M8.500 14.500C6.800 13.300 6 11.600 6 9.700a6 6 0 0 1 12 0c0 1.900-.8 3.600-2.500 4.800-.4.300-.5.700-.5 1.200h-6c0-.5-.1-.9-.5-1.200z"/></svg>';
