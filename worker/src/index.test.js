// Aracıyı sahte bir FatSecret'e karşı dener; imzalar node:crypto ile bağımsız olarak doğrulanır.
import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import test from 'node:test';
import worker, { sign } from './index.js';

const env = { FS_KEY: 'anahtar', FS_SECRET: 'giz&li', APP_CODE: 'abcdefghijklmnopqrst' };
const secrets = { '': '', istek: 'istekgizli', hesap: 'hesapgizli' };
const pct = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());
let revoked = false;
const nonces = new Set();
globalThis.fetch = async (url, init = {}) => {
  const u = new URL(url);
  const method = init.method ?? 'GET';
  const p = new URLSearchParams(method === 'GET' ? u.search : init.body);
  const given = p.get('oauth_signature');
  p.delete('oauth_signature');
  const norm = [...p].map(([k, v]) => `${pct(k)}=${pct(v)}`).sort().join('&');
  const want = createHmac('sha1', `${pct(env.FS_SECRET)}&${secrets[p.get('oauth_token') ?? '']}`).update(`${method}&${pct(u.origin + u.pathname)}&${pct(norm)}`).digest('base64');
  if (given !== want) return new Response('{"error":{"code":8,"message":"Invalid signature"}}');
  assert.ok(!nonces.has(p.get('oauth_nonce'))); nonces.add(p.get('oauth_nonce'));
  if (u.pathname === '/oauth/request_token') { assert.equal(method, 'POST'); return new Response('oauth_callback_confirmed=true&oauth_token=istek&oauth_token_secret=istekgizli'); }
  if (u.pathname === '/oauth/access_token') {
    assert.equal(method, 'GET');
    return p.get('oauth_verifier') === '12345' ? new Response('oauth_token=hesap&oauth_token_secret=hesapgizli') : new Response('bad', { status: 401 });
  }
  assert.equal(p.get('method'), 'food_entries.get.v2');
  if (revoked) return new Response('{"error":{"code":9,"message":"Invalid access token"}}');
  if (p.get('date') === '20001') return new Response('{"food_entries":null}');
  return new Response(JSON.stringify({ food_entries: { food_entry: [{ food_entry_id: '7', food_entry_name: 'Mantı', food_entry_description: '200 g Mantı', meal: 'Lunch', calories: '358', protein: '16.1', carbohydrate: '51.9', fat: '9.5' }] } }));
};
const post = async (path, body, code = env.APP_CODE, e = env) => {
  const r = await worker.fetch(new Request('https://x.workers.dev' + path, { method: 'POST', headers: { 'x-kal-code': code }, body: JSON.stringify(body) }), e);
  return [r.status, await r.json(), r.headers];
};

test('belgedeki örnek parametre sırası ve imza', async () => {
  const q = await sign('POST', 'https://platform.fatsecret.com/rest/server.api', { a: 'foo', z: 'bar' }, { FS_KEY: 'demo', FS_SECRET: 's' }, '', 12345678000, 'abc');
  const base = 'POST&https%3A%2F%2Fplatform.fatsecret.com%2Frest%2Fserver.api&a%3Dfoo%26oauth_consumer_key%3Ddemo%26oauth_nonce%3Dabc%26oauth_signature_method%3DHMAC-SHA1%26oauth_timestamp%3D12345678%26oauth_version%3D1.0%26z%3Dbar';
  assert.equal(new URLSearchParams(q).get('oauth_signature'), createHmac('sha1', 's&').update(base).digest('base64'));
});

test('bağlanma, onay kodu ve günlük okuma', async () => {
  const [s1, a, h] = await post('/start', {});
  assert.equal(s1, 200);
  assert.equal(h.get('access-control-allow-origin'), '*');
  assert.equal(a.url, 'https://authentication.fatsecret.com/oauth/authorize?oauth_token=istek');
  assert.ok(!JSON.stringify(a).includes('istekgizli'), 'gizli belirteç açık gitmez');
  assert.deepEqual((await post('/finish', { state: a.state, code: '999' })).slice(0, 2), [400, { error: 'verifier' }]);
  const [s2, b] = await post('/finish', { state: a.state, code: ' 123 45 ' });
  assert.equal(s2, 200);
  const [s3, c] = await post('/diary', { token: b.token, days: [20000, 20001, 20000, 'x', -1] });
  assert.equal(s3, 200);
  assert.deepEqual(c.days, { 20000: [{ id: '7', name: 'Mantı', desc: '200 g Mantı', meal: 'Lunch', kcal: 358, p: 16.1, c: 51.9, f: 9.5 }], 20001: [] });
  assert.equal((await post('/diary', { token: a.state, days: [20000] }))[1].error, 'token', 'onay belirteci hesap yerine geçmez');
  revoked = true;
  assert.deepEqual((await post('/diary', { token: b.token, days: [20000] })).slice(0, 2), [401, { error: 'token' }]);
  revoked = false;
});

test('kod, eksik ayar ve yanlış anahtar', async () => {
  assert.deepEqual((await post('/start', {}, 'yanlis')).slice(0, 2), [403, { error: 'code' }]);
  assert.equal((await post('/start', {}, '', { FS_KEY: 'a', FS_SECRET: 'b' }))[1].error, 'setup');
  assert.equal((await post('/start', {}, '', { ...env, APP_CODE: '' }))[1].error, 'setup');
  assert.equal((await post('/start', {}, env.APP_CODE, { ...env, FS_SECRET: 'baska' }))[1].error, 'keys');
  const g = await (await worker.fetch(new Request('https://x.workers.dev/'), { FS_KEY: 'a' })).json();
  assert.deepEqual(g, { app: 'kal-fatsecret', ready: false, missing: ['FS_SECRET', 'APP_CODE'] });
  assert.equal((await worker.fetch(new Request('https://x.workers.dev/start', { method: 'OPTIONS' }), env)).status, 204);
});
