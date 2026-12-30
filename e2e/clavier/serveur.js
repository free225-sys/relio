// Faux serveur Supabase, avec des données inventées. Aucune base réelle n'est contactée.
const http = require('http');

const UID = '00000000-0000-4000-8000-00000000d3e0';
const GOAL = '30000000-0000-4000-8000-000000000001';
const now = new Date().toISOString();
const base = { user_id: UID, revision: 1, client_updated_at: null, created_at: now, updated_at: now, deleted_at: null };
const account = (n, name, account_type) => ({
  ...base, id: `40000000-0000-4000-8000-00000000000${n}`, name, account_type, provider: null, currency_code: 'XOF',
  opening_balance_minor: 50000, is_archived: false, sort_order: n,
});
const DB = {
  accounts: [account(1, 'Mobile Money', 'mobile_money'), account(2, 'Espèces', 'cash'), account(3, 'Banque', 'bank')],
  savings_goals: [{ ...base, id: GOAL, name: 'Moto', target_minor: 450000, currency_code: 'XOF', target_date: null, icon_key: 'two-wheeler', linked_account_id: null, is_completed: false }],
};
const user = { id: UID, aud: 'authenticated', role: 'authenticated', email: 'demo@example.com', user_metadata: { full_name: 'Awa Démo' }, app_metadata: {}, identities: [], created_at: now };
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 86400;
const session = {
  access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: UID, role: 'authenticated', exp })}.ZmljdGlm`,
  token_type: 'bearer', expires_in: 86400, expires_at: exp, refresh_token: 'fictif', user,
};

http
  .createServer((req, res) => {
    const url = new URL(req.url, 'http://x');
    let body = {};
    if (url.pathname.endsWith('/token')) body = session;
    else if (url.pathname.endsWith('/user')) body = user;
    else if (url.pathname.startsWith('/rest/v1/')) body = req.method === 'GET' && !url.searchParams.has('or') ? (DB[url.pathname.slice(9)] ?? []) : [];
    req.resume();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(body));
  })
  .listen(4600, () => console.log('faux serveur prêt'));
