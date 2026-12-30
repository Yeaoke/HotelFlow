import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createClient } from '../src/api.js';
import { esc, nights, validateDates } from '../src/utils.js';

const storage = () => { const data = new Map(); return { getItem: k => data.get(k) ?? null, setItem: (k,v) => data.set(k,v), removeItem: k => data.delete(k) }; };
const json = (data, status = 200) => new Response(JSON.stringify(data), { status });
const pair = { accessToken: 'access1', refreshToken: 'refresh1' };
test('login stores only refresh and sends bearer for protected requests', async () => {
  const store = storage(); let header;
  const api = createClient({ baseUrl: 'http://test', storage: store, fetcher: async (url, options) => { if (url.endsWith('/login')) return json(pair); header = options.headers; return json({ id: 'user' }); } });
  await api.login({ username:'test', password:'test' });
  assert.equal(store.getItem('hotelflow.refresh:http://test'), 'refresh1');
  assert.equal(store.getItem('accessToken'), null);
  await api.request('/auth/me', { auth: true });
  assert.equal(header.Authorization, 'Bearer access1');
  await api.request('/rooms'); assert.equal(header.Authorization, undefined);
});
test('simultaneous 401 responses rotate once and retry with current access token', async () => {
  let rotations = 0;
  const api = createClient({ baseUrl:'http://test', storage:storage(), fetcher: async (url, options) => {
    if (url.endsWith('/login')) return json(pair);
    if (url.endsWith('/refresh')) { rotations++; await new Promise(resolve => setTimeout(resolve, 15)); return json({accessToken:'access2',refreshToken:'refresh2'}); }
    return options.headers.Authorization === 'Bearer access1' ? json({},401) : json({ok:true});
  } });
  await api.login({});
  const result = await Promise.all([api.request('/one',{auth:true}),api.request('/two',{auth:true})]);
  assert.equal(rotations,1); assert.deepEqual(result,[{ok:true},{ok:true}]);
});
test('refresh preserves session on temporary outage and clears rejected session', async () => {
  const store = storage(); store.setItem('hotelflow.refresh:http://test','refresh');
  let status = 503;
  const api = createClient({baseUrl:'http://test',storage:store,fetcher:async () => json({},status)});
  await assert.rejects(api.restore(), {status:503}); assert.equal(api.hasSession(),true);
  status = 401; await assert.rejects(api.restore(), {status:401}); assert.equal(api.hasSession(),false);
});
test('logout clears local tokens even when server cannot acknowledge revocation', async () => {
  const api = createClient({baseUrl:'http://test',storage:storage(),fetcher:async url => url.endsWith('/login') ? json(pair) : json({},503)});
  await api.login({}); await assert.rejects(api.logout(),{status:503}); assert.equal(api.hasSession(),false);
});
test('late refresh cannot resurrect a cleared session', async () => {
  const store = storage(); store.setItem('hotelflow.refresh:http://test','refresh'); let resolve;
  const api = createClient({baseUrl:'http://test',storage:store,fetcher:() => new Promise(r => {resolve = r;})});
  const refresh = api.restore(); api.clear(); resolve(json(pair));
  await assert.rejects(refresh, {status:401}); assert.equal(api.hasSession(),false);
});
test('a delayed response cannot replay a booking under another account', async () => {
  let finish;
  let bookings = 0;
  const api = createClient({
    baseUrl: 'http://test', storage: storage(),
    fetcher: async (url, options) => {
      if (url.endsWith('/login')) return json(JSON.parse(options.body));
      bookings++;
      return new Promise(resolve => { finish = resolve; });
    }
  });
  await api.login(pair);
  const pending = api.request('/reservations/holds', { method: 'POST', auth: true });
  await api.login({ accessToken: 'access2', refreshToken: 'refresh2' });
  finish(json({}, 401));
  await assert.rejects(pending, { status: 401 });
  assert.equal(bookings, 1);
  assert.equal(api.hasSession(), true);
});

test('booking uses backend field names and handles empty 204 response', async () => {
  let sent;
  const api = createClient({baseUrl:'http://test',storage:storage(),fetcher:async (url,options) => { if (url.endsWith('/login')) return json(pair); sent = JSON.parse(options.body); return new Response(null,{status:204}); }});
  await api.login({});
  assert.equal(await api.request('/reservations',{auth:true,method:'POST',body:{roomId:'id',start_date:'2030-01-01',end_date:'2030-01-03'}}),null);
  assert.deepEqual(sent,{roomId:'id',start_date:'2030-01-01',end_date:'2030-01-03'});
});
test('escaping prevents API values becoming markup; booking dates enforce 30-night limit', () => {
  assert.equal(esc('<img src="x" onerror=\'bad\'>'), '&lt;img src=&quot;x&quot; onerror=&#39;bad&#39;&gt;');
  assert.equal(nights('2030-01-01','2030-01-03'),2);
  validateDates('2030-01-01','2030-01-31');
  assert.throws(() => validateDates('2030-01-01','2030-02-01'));
  assert.throws(() => validateDates('2030-01-01','2030-01-01'));
});
