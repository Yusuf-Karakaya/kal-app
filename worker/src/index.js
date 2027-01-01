// Kal ↔ FatSecret aracısı (Cloudflare Worker).
// FatSecret'in anahtarı tarayıcıda duramaz; istekleri bu küçük sunucu imzalar. Hiçbir kaydı saklamaz:
// hesap onayından gelen erişim anahtarı şifrelenip uygulamaya verilir, uygulama her istekte geri gönderir.
// Gizli değişkenler: FS_KEY, FS_SECRET (FatSecret OAuth 1.0), APP_CODE (uygulamanın ürettiği kod).
const AUTH = 'https://authentication.fatsecret.com/oauth/';
const API = 'https://platform.fatsecret.com/rest/server.api';
const MAX_DAYS = 40;

const te = new TextEncoder();
const td = new TextDecoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
/** RFC 3986 kodlaması (encodeURIComponent'in bıraktığı !'()* dahil) */
export const enc = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

/** OAuth 1.0 imzalı parametre metni (HMAC-SHA1) */
export async function sign(method, url, params, env, tokenSecret = '', now = Date.now(), nonce = crypto.randomUUID().replace(/-/g, '')) {
  const all = {
    ...params, oauth_consumer_key: env.FS_KEY, oauth_signature_method: 'HMAC-SHA1', oauth_timestamp: String(Math.floor(now / 1000)),
    oauth_nonce: nonce, oauth_version: '1.0',
  };
  const norm = Object.entries(all).map(([k, v]) => [enc(k), enc(String(v))]).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] < b[1] ? -1 : 1))
    .map(([k, v]) => `${k}=${v}`).join('&');
  const key = await crypto.subtle.importKey('raw', te.encode(`${enc(env.FS_SECRET)}&${enc(tokenSecret)}`), { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']);
  const sig = b64(await crypto.subtle.sign('HMAC', key, te.encode(`${method}&${enc(url)}&${enc(norm)}`)));
  return `${norm}&oauth_signature=${enc(sig)}`;
}

class Fail extends Error {
  constructor(code, status = 400, detail = '') { super(code); this.code = code; this.status = status; this.detail = detail; }
}

const sealKey = async (env) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', te.encode(`kal|${env.FS_SECRET}|${env.APP_CODE}`)), 'AES-GCM', false, ['encrypt', 'decrypt']);
/** kind: onay bekleyen belirteç ile kalıcı belirteç birbirinin yerine kullanılamasın */
async function seal(env, kind, obj) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(kind) }, await sealKey(env), te.encode(JSON.stringify(obj)));
  return `${b64(iv)}.${b64(ct)}`;
}
async function open(env, kind, s) {
  try {
    const [iv, ct] = String(s).split('.').map(unb64);
    return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv, additionalData: te.encode(kind) }, await sealKey(env), ct)));
  } catch { throw new Fail('token', 401); }
}

async function codeOk(given, env) {
  const h = async (s) => new Uint8Array(await crypto.subtle.digest('SHA-256', te.encode(s)));
  const [a, b] = await Promise.all([h(String(given ?? '').trim()), h(String(env.APP_CODE).trim())]);
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a[i] ^ b[i];
  return d === 0;
}

/** FatSecret'in hata gövdesini anlamlı koda çevirir */
function fsFail(status, text) {
  let code = 0;
  try { code = Number(JSON.parse(text).error?.code) || 0; } catch { /* düz metin */ }
  const t = text.slice(0, 200);
  if (code === 9 || /invalid access token|permission_denied|token_(rejected|expired|revoked)/i.test(t)) return new Fail('token', 401);
  if (code === 5 || code === 8 || /consumer.?key|signature/i.test(t)) return new Fail('keys', 502);
  if (code === 12 || code === 11 || status === 429) return new Fail('limit', 429);
  if (code === 21) return new Fail('ip', 502);
  return new Fail('fatsecret', 502, t);
}

async function oauthCall(method, url, params, env, secret) {
  const q = await sign(method, url, params, env, secret);
  const res = method === 'GET' ? await fetch(`${url}?${q}`)
    : await fetch(url, { method, headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: q });
  const text = await res.text();
  if (!res.ok) throw fsFail(res.status, text);
  return text;
}
function tokenOf(text) {
  const p = new URLSearchParams(text);
  const t = p.get('oauth_token'), s = p.get('oauth_token_secret');
  if (!t || !s) throw fsFail(200, text);
  return { t, s };
}

async function diaryDay(env, tok, day) {
  const text = await oauthCall('POST', API, { method: 'food_entries.get.v2', format: 'json', date: String(day), oauth_token: tok.t }, env, tok.s);
  let j;
  try { j = JSON.parse(text); } catch { throw fsFail(200, text); }
  if (j.error) throw fsFail(200, text);
  const list = j.food_entries?.food_entry ?? [];
  return (Array.isArray(list) ? list : [list]).map((e) => ({
    id: String(e.food_entry_id), name: e.food_entry_name, desc: e.food_entry_description, meal: e.meal,
    kcal: Number(e.calories), p: Number(e.protein), c: Number(e.carbohydrate), f: Number(e.fat),
  }));
}

async function route(path, body, env) {
  if (path === '/start') {
    const tok = tokenOf(await oauthCall('POST', AUTH + 'request_token', { oauth_callback: 'oob' }, env));
    return { url: `${AUTH}authorize?oauth_token=${enc(tok.t)}`, state: await seal(env, 'onay', tok) };
  }
  if (path === '/finish') {
    const tok = await open(env, 'onay', body.state);
    const verifier = String(body.code ?? '').replace(/\s/g, '');
    if (!verifier) throw new Fail('verifier');
    try {
      return { token: await seal(env, 'hesap', tokenOf(await oauthCall('GET', AUTH + 'access_token', { oauth_token: tok.t, oauth_verifier: verifier }, env, tok.s))) };
    } catch (e) {
      throw e.code === 'keys' ? e : new Fail('verifier', 400);
    }
  }
  if (path === '/diary') {
    const tok = await open(env, 'hesap', body.token);
    const days = [...new Set(Array.isArray(body.days) ? body.days : [])].filter((d) => Number.isInteger(d) && d > 10000 && d < 60000).slice(0, MAX_DAYS);
    const out = {};
    for (let i = 0; i < days.length; i += 5) {
      await Promise.all(days.slice(i, i + 5).map(async (d) => { out[d] = await diaryDay(env, tok, d); }));
    }
    return { days: out };
  }
  throw new Fail('path', 404);
}

export default {
  async fetch(req, env) {
    const cors = {
      'access-control-allow-origin': env.ALLOW_ORIGIN || '*', 'access-control-allow-headers': 'content-type,x-kal-code',
      'access-control-allow-methods': 'POST,OPTIONS', 'access-control-max-age': '86400', 'cache-control': 'no-store',
    };
    const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { ...cors, 'content-type': 'application/json; charset=utf-8' } });
    if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    const path = new URL(req.url).pathname.replace(/\/+$/, '') || '/';
    const missing = ['FS_KEY', 'FS_SECRET', 'APP_CODE'].filter((k) => !String(env[k] ?? '').trim());
    if (req.method === 'GET') return json({ app: 'kal-fatsecret', ready: !missing.length, missing });
    try {
      if (req.method !== 'POST') throw new Fail('path', 405);
      if (missing.length) throw new Fail('setup', 500, missing.join(', '));
      if (String(env.APP_CODE).trim().length < 12) throw new Fail('setup', 500, 'APP_CODE');
      if (!(await codeOk(req.headers.get('x-kal-code'), env))) throw new Fail('code', 403);
      const text = await req.text();
      if (text.length > 20000) throw new Fail('path', 413);
      const clean = { FS_KEY: env.FS_KEY.trim(), FS_SECRET: env.FS_SECRET.trim(), APP_CODE: env.APP_CODE.trim() };
      let body;
      try { body = JSON.parse(text || '{}') ?? {}; } catch { throw new Fail('path', 400); }
      return json(await route(path, body, clean));
    } catch (e) {
      if (e instanceof Fail) return json({ error: e.code, ...(e.detail ? { detail: e.detail } : {}) }, e.status);
      return json({ error: 'fatsecret' }, 502);
    }
  },
};
