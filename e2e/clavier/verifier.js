// Ouvre chaque champ de l'appli sur un Android simulé, ouvre le vrai clavier, tape du texte,
// puis vérifie que le champ est entier et au-dessus du clavier.
// Usage : node verifier.js <apk> <dossier de sortie>
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const [apk, out] = process.argv.slice(2);
const PKG = 'com.relaisit.relio';
const GOAL = '30000000-0000-4000-8000-000000000001';
fs.mkdirSync(out, { recursive: true });

const adb = (...a) => execFileSync('adb', a, { maxBuffer: 64e6, timeout: 90000 });
const sh = (cmd) => adb('shell', cmd).toString();
const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const decode = (s) => s.replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(n)).replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');

function dump() {
  for (let i = 0; i < 6; i++) {
    try {
      sh('rm -f /sdcard/ui.xml; uiautomator dump /sdcard/ui.xml');
      const xml = adb('exec-out', 'cat', '/sdcard/ui.xml').toString();
      if (!xml.includes('<hierarchy')) throw new Error('vide');
      return [...xml.matchAll(/<node ([^>]*?)\/?>/g)].map(([, a]) => {
        const g = (k) => decode(a.match(new RegExp(`(?:^| )${k}="([^"]*)"`))?.[1] ?? '');
        const [l, t, r, b] = g('bounds').match(/-?\d+/g).map(Number);
        return { text: g('text'), desc: g('content-desc'), cls: g('class'), pkg: g('package'), focused: g('focused') === 'true', l, t, r, b };
      });
    } catch {
      sleep(1000);
    }
  }
  return [];
}
const density = Number(sh('wm density').match(/(\d+)\s*$/)[1]) / 160;
const [W, H] = sh('wm size').match(/(\d+)x(\d+)\s*$/).slice(1).map(Number);

/** Haut du clavier en pixels, ou null s'il est fermé. */
function imeTop() {
  const s = sh('dumpsys window');
  const tops = [...s.matchAll(/InsetsSource[^\n]*type=(?:ime|ITYPE_IME)\b[^\n]*?frame=\[(-?\d+),(-?\d+)\]\[(-?\d+),(-?\d+)\][^\n]*?visible=true/g)]
    .map((m) => ({ t: +m[2], b: +m[4] })).filter((f) => f.b - f.t > 100).map((f) => f.t);
  return tops.length ? Math.min(...tops) : null;
}
const tap = (n) => sh(`input tap ${Math.round((n.l + n.r) / 2)} ${Math.round((n.t + n.b) / 2)}`);
const shot = (name) => fs.writeFileSync(path.join(out, `${name}.png`), adb('exec-out', 'screencap', '-p'));
const isField = (label) => (n) => n.cls.endsWith('EditText') && (n.desc === label || n.desc.startsWith(`${label},`) || n.text === label);
const isText = (label) => (n) => (n.text === label || n.desc === label) && !n.cls.endsWith('EditText');
const MIN = 38 * density;

function find(pred, scroll = true) {
  for (let i = 0; i < 12; i++) {
    const n = dump().find((x) => pred(x) && x.b - x.t >= 12 * density && (!x.cls.endsWith('EditText') || x.b - x.t >= MIN));
    if (n) return n;
    if (scroll && i > 1) sh(`input swipe ${W / 2} ${Math.round(H * 0.45)} ${W / 2} ${Math.round(H * 0.3)} 500`);
    sleep(700);
  }
  return null;
}
function press(label, scroll) {
  const n = find(isText(label), scroll);
  if (!n) throw new Error(`« ${label} » introuvable`);
  tap(n);
  sleep(900);
}
function hideKeyboard() {
  for (let i = 0; i < 4 && imeTop() !== null; i++) {
    sh('input keyevent 4');
    sleep(1000);
  }
}
const PIN = '135790';
const padIn = (nodes) => [...'123456789'].every((d) => nodes.some(isText(d)));
/** Saisit le PIN (et sa confirmation) jusqu'à ce que le pavé disparaisse : un appui peut se perdre. */
function pin() {
  for (let round = 0; round < 6; round++) {
    const pad = dump();
    if (!padIn(pad)) return;
    const [zero, nine] = ['0', '9'].map((d) => pad.find(isText(d)));
    const back = { l: nine.l, r: nine.r, t: zero.t, b: zero.b };
    for (let i = 0; i < 6; i++) { tap(back); sleep(120); }
    for (const d of PIN) { tap(pad.find(isText(d))); sleep(250); }
    sleep(2500);
  }
}
function go(route) {
  const open = () => {
    sh(`am start -W -a android.intent.action.VIEW -d '${`relio://${route}`}' ${PKG}`);
    sleep(2500);
  };
  open();
  const nodes = dump();
  if (!nodes.some((n) => n.cls.endsWith('EditText')) && padIn(nodes) && nodes.some((n) => /PIN/.test(n.text)) ) {
    pin();
    open();
  }
}

const results = [];
/** Vérifie le champ actif ; `code` : cases du code reçu par e-mail (champ transparent). */
function check(screen, label, { code = false, focused = false, nom = label } = {}) {
  const r = { ecran: screen, champ: nom, ok: false, detail: '' };
  results.push(r);
  const id = `${String(results.length).padStart(2, '0')}-${screen}-${nom}`.normalize('NFD').replace(/[^\w-]+/g, '_').slice(0, 70);
  try {
    if (!focused) {
      const n = find(code ? isText(label) : isField(label));
      if (!n) throw new Error('champ introuvable');
      // Les cases du code sont sous leur titre.
      tap(code ? { ...n, r: n.l + 60 * density, t: n.b + 20 * density, b: n.b + 40 * density } : n);
    }
    let top = null;
    for (let i = 0; i < 12 && (top = imeTop()) === null; i++) sleep(500);
    if (top === null) throw new Error('le clavier ne s’est pas ouvert');
    sleep(1200);
    sh('input text 12');
    sleep(1200);
    top = imeTop() ?? top;
    const nodes = dump();
    const seen = code ? nodes.filter((n) => n.text === '1' || n.text === '2').slice(0, 2) : nodes.filter((n) => n.cls.endsWith('EditText') && n.focused);
    shot(id);
    if (seen.length < (code ? 2 : 1)) throw new Error('champ actif hors de vue');
    if (!code && !isField(label)(seen[0])) throw new Error(`champ actif inattendu : ${seen[0].desc}`);
    const bottom = Math.max(...seen.map((n) => n.b));
    const height = Math.min(...seen.map((n) => n.b - n.t));
    r.detail = `marge ${Math.round((top - bottom) / density)} dp`;
    if (bottom > top) throw new Error(`caché de ${Math.round((bottom - top) / density)} dp sous le clavier`);
    if (!code && height < MIN) throw new Error(`coupé : ${Math.round(height / density)} dp visibles`);
    r.ok = true;
  } catch (e) {
    r.detail = e.message.split('\n')[0];
    try { shot(`${id}-ECHEC`); } catch {}
  }
  console.log(r.ok ? 'OK   ' : 'ECHEC', screen, '|', label, '|', r.detail);
}
function screen(name, route, fields, before) {
  try {
    hideKeyboard();
    go(route);
    before?.();
    for (const f of fields) {
      const [label, opt] = Array.isArray(f) ? f : [f];
      check(name, label, opt);
      hideKeyboard();
    }
    sh('input keyevent 4');
    sleep(1000);
  } catch (e) {
    results.push({ ecran: name, champ: '(ouverture)', ok: false, detail: e.message.split('\n')[0] });
    console.log('ECHEC', name, e.message);
    try { shot(`ouverture-${name}`); } catch {}
  }
}

adb('install', '-r', '-g', apk);
sh('settings put secure show_ime_with_hard_keyboard 1');
sh('settings put secure autofill_service null');

// --- Avant connexion
const mail = 'demo@example.com';
screen('connexion', 'login', ['Adresse e-mail', 'Mot de passe']);
screen('inscription', 'register', ['Nom complet', 'Adresse e-mail', 'Mot de passe', 'Confirmer le mot de passe']);
screen('mot de passe oublié', 'forgot', ['Adresse e-mail']);
const CODE = 'Code reçu par e-mail';
const codeSeul = [CODE, { code: true, focused: true, nom: 'Code (ouverture seule)' }];
const codeTouche = [CODE, { code: true, nom: 'Code (clavier refermé puis touché)' }];
screen('code e-mail', `verify?email=${mail}`, [codeSeul, codeTouche]);
screen('nouveau mot de passe', `reset-password?email=${mail}`, [codeSeul, codeTouche, 'Nouveau mot de passe', 'Confirmer le mot de passe']);

// --- Connexion au faux serveur
hideKeyboard();
sh(`pm clear ${PKG}`);
sleep(1000);
go('login');
for (const [label, text] of [['Adresse e-mail', mail], ['Mot de passe', 'Fictif-2026']]) {
  tap(find(isField(label)));
  sleep(1500);
  sh(`input text '${text}'`);
  hideKeyboard();
}
press('Se connecter');
sleep(5000);
if (find(isText('Créez votre code PIN'), false)) pin();
sleep(5000);
shot('00-accueil');

// --- Après connexion
const details = () => { press('Détails facultatifs'); press('Autre date'); };
const DATE = 'Date (JJ/MM/AAAA)';
screen('dépense', 'add/expense', [DATE, 'Commerçant', 'Note'], details);
screen('revenu', 'add/income', [DATE, 'Libellé', 'Note'], details);
screen('transfert', 'add/transfer', [DATE, 'Libellé', 'Note'], details);
screen('nouvel objectif', 'goals/new', ['Nom de l’objectif', 'Montant cible (FCFA)', 'Déjà épargné (facultatif)', 'Date cible (JJ/MM/AAAA, facultative)']);
screen('versement', `goals/${GOAL}`, ['Montant (FCFA)', 'Note (facultative)'], () => press('Verser'));
screen('paiement récurrent', 'recurring/new', ['Libellé', 'Montant (FCFA)', 'Première échéance (JJ/MM/AAAA)']);
screen('nouveau compte', 'accounts', ['Nom du compte', 'Solde actuel (FCFA)'], () => press('Ajouter un compte'));
sh('input keyevent 4');
screen('profil', 'settings/profile', ['Nom et prénom']);
screen('code PIN', 'settings/security', ['Code actuel', 'Nouveau code (6 chiffres)', 'Confirmer le nouveau code'], () => press('Changer le code PIN'));
screen('mot de passe', 'settings/security', ['Mot de passe actuel', 'Nouveau mot de passe'], () => press('Changer le mot de passe'));
screen('suppression du compte', 'settings/privacy', ['Tapez SUPPRIMER pour confirmer'], () => { find(isText('Supprimer mon compte')); tap(dump().filter(isText('Supprimer mon compte')).pop()); sleep(900); });
screen('catégorie', 'settings/categories', ['Nom'], () => { press('Ajouter une catégorie de dépense'); hideKeyboard(); });
screen('recherche', 'transactions', ['Rechercher une transaction']);

// --- Ce qu'on vient d'ouvrir passe au premier plan, sans défiler à la main
function foreground(name, route, act, pred, what) {
  const r = { ecran: name, champ: `premier plan : ${what}`, ok: false, detail: '' };
  results.push(r);
  try {
    hideKeyboard();
    go(route);
    act();
    sleep(1500);
    const n = dump().find((x) => pred(x) && x.b - x.t >= 12 * density);
    const limit = imeTop() ?? H - 40 * density;
    shot(`plan-${name}`.normalize('NFD').replace(/[^\w-]+/g, '_'));
    if (!n) throw new Error('hors de vue');
    if (n.b > limit || (n.cls.endsWith('EditText') && n.b - n.t < MIN)) throw new Error('coupé en bas');
    r.ok = true;
    r.detail = `bas à ${Math.round(n.b / density)} dp sur ${Math.round(H / density)}`;
  } catch (e) {
    r.detail = e.message.split('\n')[0];
  }
  console.log(r.ok ? 'OK   ' : 'ECHEC', name, '|', r.champ, '|', r.detail);
  sh('input keyevent 4');
  sleep(1000);
}
const DETAILS = () => press('Détails facultatifs');
foreground('plan dépense', 'add/expense', DETAILS, isField('Note'), 'détails');
foreground('plan revenu', 'add/income', DETAILS, isField('Note'), 'détails');
foreground('plan transfert', 'add/transfer', DETAILS, isField('Note'), 'détails');
foreground('plan code PIN', 'settings/security', () => press('Changer le code PIN'), isField('Confirmer le nouveau code'), 'formulaire');
foreground('plan suppression', 'settings/privacy', () => { find(isText('Supprimer mon compte')); tap(dump().filter(isText('Supprimer mon compte')).pop()); }, isField('Tapez SUPPRIMER pour confirmer'), 'confirmation');
foreground('plan aide', 'settings/help', () => press('Que se passe-t-il si je change de téléphone ?'), (n) => n.text.startsWith('Connectez-vous avec le même'), 'réponse');

const failed = results.filter((r) => !r.ok);
const summary = [`### ${path.basename(out)} : ${results.length - failed.length}/${results.length} champs visibles`, '', '| Écran | Champ | Résultat |', '|---|---|---|',
  ...results.map((r) => `| ${r.ecran} | ${r.champ} | ${r.ok ? '✅' : '❌'} ${r.detail} |`), ''].join('\n');
fs.writeFileSync(path.join(out, 'resultats.md'), summary);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary);
console.log(`BILAN ${results.length - failed.length}/${results.length}`);
process.exit(failed.length && !process.env.CONSTAT ? 1 : 0);
