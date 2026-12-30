const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Max-Age': '86400'
};
const MAX_BOOK_PRICE = 99999;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function store() {
  if (!globalThis.__campusBooksStore) globalThis.__campusBooksStore = { users: new Map(), books: new Map(), orders: new Map() };
  return globalThis.__campusBooksStore;
}
export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), { status, headers: { ...CORS_HEADERS, 'Content-Type': 'application/json; charset=utf-8', ...headers } });
}
export function empty() { return new Response(null, { status: 204, headers: CORS_HEADERS }); }
export function id(prefix) { return prefix + '_' + crypto.randomUUID().replaceAll('-', ''); }
export function text(value, max = 200) { return String(value || '').trim().slice(0, max); }
export function bearer(request) { const value = request.headers.get('Authorization') || ''; return value.startsWith('Bearer ') ? value.slice(7).trim() : ''; }
export async function body(request) { try { return await request.json(); } catch { throw new Error('请求体必须是合法 JSON'); } }
export function images(value) { return Array.isArray(value) ? value.filter(v => typeof v === 'string').slice(0, 9).map(v => v.slice(0, 500)) : []; }
export function priceCents(value) { const amount = Number(value); return Number.isFinite(amount) && amount > 0 && amount <= MAX_BOOK_PRICE ? Math.round(amount * 100) : null; }
export function parseJson(value, fallback = []) { try { return JSON.parse(value); } catch { return fallback; } }
export function bookDto(book) {
  const list = typeof book.images === 'string' ? parseJson(book.images) : (book.images || []);
  return { id: book.id, title: book.title, course: book.course || '', category: book.category || '教材', condition: book.condition || '九成新', price: Number(book.price_cents || book.price || 0) / (book.price_cents ? 100 : 1), images: list, pickup: book.pickup || '校内面交', note: book.note || '', seller: book.seller || book.nickname || '校园同学', school: book.school || '本校认证用户', status: book.status || 'ON_SALE', createdAt: book.created_at || new Date().toISOString() };
}
export async function currentUser(request, env) {
  const token = bearer(request);
  if (!token) return null;
  if (env.DB) return env.DB.prepare('SELECT id, openid, nickname, avatar_url, school, session_expires_at FROM users WHERE session_token = ? AND session_expires_at > ? LIMIT 1').bind(token, Date.now()).first();
  const user = store().users.get(token);
  return user && user.session_expires_at > Date.now() ? user : null;
}
export async function requireUser(request, env) { const user = await currentUser(request, env); return user ? { user } : { response: json({ message: '登录已过期，请重新登录' }, 401) }; }
export async function login(request, env) {
  const payload = await body(request);
  const code = text(payload.code, 300);
  if (!code) return json({ message: '缺少微信登录 code' }, 400);
  let wxSession;
  if (env.WX_LOGIN_MOCK === 'true') wxSession = { openid: 'mock_' + code, session_key: 'mock-session-key' };
  else {
    if (!env.WX_APPID || !env.WX_APP_SECRET) throw new Error('缺少 WX_APPID 或 WX_APP_SECRET 配置');
    const url = new URL('https://api.weixin.qq.com/sns/jscode2session');
    url.searchParams.set('appid', env.WX_APPID); url.searchParams.set('secret', env.WX_APP_SECRET); url.searchParams.set('js_code', code); url.searchParams.set('grant_type', 'authorization_code');
    const response = await fetch(url); wxSession = await response.json();
    if (!response.ok || wxSession.errcode || !wxSession.openid) throw new Error(wxSession.errmsg || '微信登录凭证校验失败');
  }
  const client = payload.userInfo || {};
  const user = { id: id('usr'), openid: wxSession.openid, nickname: text(client.nickName, 80) || '校园同学', avatar_url: text(client.avatarUrl, 500), school: text(client.school, 100) || text(env.DEFAULT_SCHOOL, 100) || '本校认证用户', session_token: id('sess'), session_expires_at: Date.now() + 7 * 24 * 60 * 60 * 1000, created_at: new Date().toISOString() };
  if (env.DB) await env.DB.prepare('INSERT INTO users (id, openid, nickname, avatar_url, school, session_token, session_expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(openid) DO UPDATE SET nickname = excluded.nickname, avatar_url = excluded.avatar_url, school = excluded.school, session_token = excluded.session_token, session_expires_at = excluded.session_expires_at').bind(user.id, user.openid, user.nickname, user.avatar_url, user.school, user.session_token, user.session_expires_at, user.created_at).run();
  else store().users.set(user.session_token, user);
  return json({ token: user.session_token, user: { nickName: user.nickname, avatarUrl: user.avatar_url, school: user.school } });
}

export async function listBooks(request, env) {
  const url = new URL(request.url); const category = text(url.searchParams.get('category'), 50); const keyword = text(url.searchParams.get('keyword'), 100).toLowerCase();
  const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 30), 1), 100); const offset = Math.max(Number(url.searchParams.get('offset') || 0), 0);
  if (env.DB) {
    const where = ["b.status = 'ON_SALE'"]; const values = [];
    if (category && category !== '全部') { where.push('b.category = ?'); values.push(category); }
    if (keyword) { where.push('(LOWER(b.title) LIKE ? OR LOWER(b.course) LIKE ? OR LOWER(b.category) LIKE ?)'); const term = '%' + keyword + '%'; values.push(term, term, term); }
    const result = await env.DB.prepare('SELECT b.*, u.nickname AS seller, u.school AS school FROM books b LEFT JOIN users u ON u.openid = b.seller_openid WHERE ' + where.join(' AND ') + ' ORDER BY b.created_at DESC LIMIT ? OFFSET ?').bind(...values, limit, offset).all();
    return json({ books: (result.results || []).map(bookDto), limit, offset });
  }
  let books = Array.from(store().books.values()).filter(book => book.status === 'ON_SALE');
  if (category && category !== '全部') books = books.filter(book => book.category === category);
  if (keyword) books = books.filter(book => [book.title, book.course, book.category].some(value => String(value || '').toLowerCase().includes(keyword)));
  return json({ books: books.slice(offset, offset + limit).map(bookDto), limit, offset });
}

export async function createBook(request, env) {
  const auth = await requireUser(request, env); if (auth.response) return auth.response;
  const payload = await body(request); const title = text(payload.title, 120); const cents = priceCents(payload.price);
  if (!title) return json({ message: '书名不能为空' }, 400);
  if (!cents) return json({ message: '价格必须在 0.01～99999 元之间' }, 400);
  const book = { id: id('book'), seller_openid: auth.user.openid, title, course: text(payload.course, 120), category: text(payload.category, 40) || '教材', condition: text(payload.condition, 30) || '九成新', price_cents: cents, pickup: text(payload.pickup, 120) || '校内面交', note: text(payload.note, 500), images: JSON.stringify(images(payload.images)), status: 'ON_SALE', created_at: new Date().toISOString() };
  if (env.DB) await env.DB.prepare('INSERT INTO books (id, seller_openid, title, course, category, condition, price_cents, pickup, note, images, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(book.id, book.seller_openid, book.title, book.course, book.category, book.condition, book.price_cents, book.pickup, book.note, book.images, book.status, book.created_at).run();
  else store().books.set(book.id, { ...book, seller: auth.user.nickname, school: auth.user.school });
  return json({ book: bookDto({ ...book, seller: auth.user.nickname, school: auth.user.school }) }, 201);
}
export async function uploadImage(request, env) {
  const auth = await requireUser(request, env); if (auth.response) return auth.response;
  if (!env.BOOKS_BUCKET) return json({ message: '未配置 R2 图片桶 BOOKS_BUCKET' }, 503);
  const form = await request.formData(); const file = form.get('file');
  if (!(file instanceof File)) return json({ message: '缺少图片文件 file' }, 400);
  if (!file.type.startsWith('image/')) return json({ message: '只允许上传图片' }, 415);
  if (file.size > MAX_IMAGE_BYTES) return json({ message: '单张图片不能超过 5MB' }, 413);
  const extension = (file.type.split('/')[1] || 'jpg').replace(/[^a-z0-9]/gi, '').slice(0, 8) || 'jpg';
  const key = 'books/' + auth.user.openid + '/' + Date.now() + '-' + crypto.randomUUID() + '.' + extension;
  await env.BOOKS_BUCKET.put(key, file.stream(), { httpMetadata: { contentType: file.type } });
  const base = text(env.PUBLIC_API_BASE_URL, 500).replace(/\/$/, '');
  return json({ url: base ? base + '/api/images?key=' + encodeURIComponent(key) : '/api/images?key=' + encodeURIComponent(key), key }, 201);
}

export async function getImage(request, env) {
  if (!env.BOOKS_BUCKET) return json({ message: '未配置 R2 图片桶 BOOKS_BUCKET' }, 503);
  const key = new URL(request.url).searchParams.get('key') || '';
  if (!key || key.includes('..')) return json({ message: '图片地址无效' }, 400);
  const object = await env.BOOKS_BUCKET.get(key);
  if (!object) return new Response('Not found', { status: 404, headers: CORS_HEADERS });
  const headers = new Headers(CORS_HEADERS); object.writeHttpMetadata(headers); headers.set('Cache-Control', 'public, max-age=31536000, immutable');
  return new Response(object.body, { headers });
}

export async function createOrder(request, env) {
  const auth = await requireUser(request, env); if (auth.response) return auth.response;
  const payload = await body(request); const bookId = text(payload.bookId, 100); const amount = priceCents(payload.amount);
  if (!bookId || !amount) return json({ message: '订单参数不完整' }, 400);
  const book = env.DB ? await env.DB.prepare("SELECT * FROM books WHERE id = ? AND status = 'ON_SALE' LIMIT 1").bind(bookId).first() : store().books.get(bookId);
  if (!book) return json({ message: '教材不存在或已售出' }, 404);
  if (Number(book.price_cents) !== amount) return json({ message: '价格已变化，请刷新后重试' }, 409);
  if (book.seller_openid === auth.user.openid) return json({ message: '不能购买自己发布的教材' }, 400);
  if (env.WECHAT_PAY_ENABLED !== 'true') return json({ message: '微信支付服务尚未配置，请先使用模拟支付' }, 503);
  const orderId = 'SJ' + Date.now().toString() + crypto.randomUUID().replaceAll('-', '').slice(0, 8);
  if (env.DB) await env.DB.prepare('INSERT INTO orders (id, book_id, buyer_openid, seller_openid, amount_cents, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').bind(orderId, bookId, auth.user.openid, book.seller_openid, amount, 'PENDING', new Date().toISOString()).run();
  else store().orders.set(orderId, { id: orderId, book_id: bookId, buyer_openid: auth.user.openid, seller_openid: book.seller_openid, amount_cents: amount, status: 'PENDING', created_at: new Date().toISOString() });
  const payment = await wechatPayCreate({ orderId, amountCents: amount, description: book.title, openid: auth.user.openid }, env);
  return json({ orderId, payment });
}

export async function health(request, env) {
  const payConfigured = env.WECHAT_PAY_ENABLED === 'true'
    && !!env.WX_PAY_MCHID
    && !!env.WX_PAY_SERIAL_NO
    && !!env.WX_PAY_NOTIFY_URL
    && !!env.WX_PAY_API_V3_KEY
    && !!env.WX_PAY_PRIVATE_KEY;
  return json({
    ok: true,
    runtime: 'cloudflare-pages-functions',
    services: {
      database: !!env.DB,
      imageStorage: !!env.BOOKS_BUCKET,
      wechatLogin: !!(env.WX_APPID && env.WX_APP_SECRET),
      wechatPay: payConfigured
    }
  });
}
export async function options() { return empty(); }
export function route(handler) {
  return async ({ request, env }) => {
    if (request.method === 'OPTIONS') return empty();
    try { return await handler(request, env); }
    catch (error) { console.error(error); return json({ message: error.message || '服务器内部错误' }, 500); }
  };
}

function pemBytes(pem) {
  const base64 = String(pem || '').replace(/-----BEGIN [^-]+-----/g, '').replace(/-----END [^-]+-----/g, '').replace(/\s/g, '');
  const binary = atob(base64); const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes.buffer;
}
function base64(bytes) { const data = new Uint8Array(bytes); let value = ''; for (const byte of data) value += String.fromCharCode(byte); return btoa(value); }
async function rsaSign(message, privateKeyPem) {
  const key = await crypto.subtle.importKey('pkcs8', pemBytes(privateKeyPem), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  return base64(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', key, new TextEncoder().encode(message)));
}
async function wechatPayCreate({ orderId, amountCents, description, openid }, env) {
  const required = ['WX_APPID', 'WX_PAY_MCHID', 'WX_PAY_SERIAL_NO', 'WX_PAY_PRIVATE_KEY', 'WX_PAY_NOTIFY_URL'];
  if (required.some(key => !env[key])) throw new Error('缺少微信支付商户配置');
  const path = '/v3/pay/transactions/jsapi'; const timestamp = String(Math.floor(Date.now() / 1000)); const nonce = crypto.randomUUID().replaceAll('-', '').slice(0, 32);
  const requestBody = JSON.stringify({ appid: env.WX_APPID, mchid: env.WX_PAY_MCHID, description: description.slice(0, 127), out_trade_no: orderId, notify_url: env.WX_PAY_NOTIFY_URL, amount: { total: amountCents, currency: 'CNY' }, payer: { openid } });
  const signature = await rsaSign('POST\n' + path + '\n' + timestamp + '\n' + nonce + '\n' + requestBody + '\n', env.WX_PAY_PRIVATE_KEY);
  const authorization = 'WECHATPAY2-SHA256-RSA2048 mchid="' + env.WX_PAY_MCHID + '",nonce_str="' + nonce + '",signature="' + signature + '",timestamp="' + timestamp + '",serial_no="' + env.WX_PAY_SERIAL_NO + '"';
  const response = await fetch('https://api.mch.weixin.qq.com' + path, { method: 'POST', headers: { Authorization: authorization, Accept: 'application/json', 'Content-Type': 'application/json' }, body: requestBody });
  const result = await response.json(); if (!response.ok || !result.prepay_id) throw new Error(result.message || '微信支付下单失败');
  const payTimestamp = String(Math.floor(Date.now() / 1000)); const payNonce = crypto.randomUUID().replaceAll('-', '').slice(0, 32); const payPackage = 'prepay_id=' + result.prepay_id;
  const paySign = await rsaSign(env.WX_APPID + '\n' + payTimestamp + '\n' + payNonce + '\n' + payPackage + '\n', env.WX_PAY_PRIVATE_KEY);
  return { timeStamp: payTimestamp, nonceStr: payNonce, package: payPackage, signType: 'RSA', paySign };
}

function base64Bytes(value) {
  const binary = atob(value); const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}
async function rsaVerify(message, signature, publicKeyPem) {
  const key = await crypto.subtle.importKey('spki', pemBytes(publicKeyPem), { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, base64Bytes(signature), new TextEncoder().encode(message));
}
async function decryptPayResource(resource, apiV3Key) {
  const keyBytes = new TextEncoder().encode(apiV3Key || '');
  if (keyBytes.length !== 32) throw new Error('WX_PAY_API_V3_KEY 必须是 32 字节');
  const key = await crypto.subtle.importKey('raw', keyBytes, { name: 'AES-GCM' }, false, ['decrypt']);
  const cipher = base64Bytes(resource.ciphertext); const tag = base64Bytes(resource.tag); const combined = new Uint8Array(cipher.length + tag.length);
  combined.set(cipher); combined.set(tag, cipher.length);
  const decrypted = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: new TextEncoder().encode(resource.nonce), additionalData: new TextEncoder().encode(resource.associated_data || '') }, key, combined);
  return JSON.parse(new TextDecoder().decode(decrypted));
}
export async function payNotify(request, env) {
  if (!env.WX_PAY_PLATFORM_PUBLIC_KEY || !env.WX_PAY_API_V3_KEY) return json({ code: 'FAIL', message: '缺少微信支付回调验签配置' }, 503);
  const timestamp = request.headers.get('Wechatpay-Timestamp') || ''; const nonce = request.headers.get('Wechatpay-Nonce') || ''; const signature = request.headers.get('Wechatpay-Signature') || ''; const raw = await request.text();
  const verified = await rsaVerify(timestamp + '\n' + nonce + '\n' + raw + '\n', signature, env.WX_PAY_PLATFORM_PUBLIC_KEY);
  if (!verified) return json({ code: 'FAIL', message: '微信支付回调签名校验失败' }, 401);
  const envelope = JSON.parse(raw); const payment = await decryptPayResource(envelope.resource, env.WX_PAY_API_V3_KEY); const orderId = text(payment.out_trade_no, 100);
  if (payment.trade_state === 'SUCCESS') {
    if (env.DB) await env.DB.batch([
      env.DB.prepare('UPDATE orders SET status = ?, transaction_id = ?, paid_at = ? WHERE id = ?').bind('PAID', payment.transaction_id || '', payment.success_time || new Date().toISOString(), orderId),
      env.DB.prepare("UPDATE books SET status = 'SOLD' WHERE id = (SELECT book_id FROM orders WHERE id = ?)").bind(orderId)
    ]);
    else {
      const order = store().orders.get(orderId); if (order) { order.status = 'PAID'; order.transaction_id = payment.transaction_id || ''; order.paid_at = payment.success_time || new Date().toISOString(); const book = store().books.get(order.book_id); if (book) book.status = 'SOLD'; }
    }
  }
  return json({ code: 'SUCCESS', message: '成功' });
}
