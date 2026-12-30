const http = require('node:http');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT || 8787);
const WX_APPID = process.env.WX_APPID || '';
const WX_APP_SECRET = process.env.WX_APP_SECRET || '';
const sessions = new Map();
const books = [];

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(statusCode, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'POST, OPTIONS'
  });
  res.end(body);
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 1024 * 1024) req.destroy(); });
    req.on('end', () => { try { resolve(body ? JSON.parse(body) : {}); } catch (error) { reject(error); } });
    req.on('error', reject);
  });
}

async function exchangeCode(code) {
  if (!WX_APPID || !WX_APP_SECRET) throw new Error('Missing WX_APPID or WX_APP_SECRET');
  const url = new URL('https://api.weixin.qq.com/sns/jscode2session');
  url.searchParams.set('appid', WX_APPID);
  url.searchParams.set('secret', WX_APP_SECRET);
  url.searchParams.set('js_code', code);
  url.searchParams.set('grant_type', 'authorization_code');
  const response = await fetch(url);
  const result = await response.json();
  if (!response.ok || result.errcode || !result.openid) throw new Error(result.errmsg || '微信登录凭证校验失败');
  return result;
}

async function handleWechatLogin(req, res) {
  const payload = await readJson(req);
  if (!payload.code) return sendJson(res, 400, { message: 'code is required' });
  try {
    const wxSession = await exchangeCode(payload.code);
    const token = crypto.randomBytes(32).toString('hex');
    sessions.set(token, { openId: wxSession.openid, sessionKey: wxSession.session_key, expiresAt: Date.now() + 7 * 24 * 60 * 60 * 1000 });
    const clientUser = payload.userInfo || {};
    return sendJson(res, 200, {
      token,
      user: {
        nickName: clientUser.nickName || '校园同学',
        avatarUrl: clientUser.avatarUrl || '',
        school: '本校认证用户'
      }
    });
  } catch (error) {
    return sendJson(res, 502, { message: error.message || '微信登录失败' });
  }
}

async function handleCreateBook(req, res) {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const session = sessions.get(token);
  if (!session || session.expiresAt < Date.now()) return sendJson(res, 401, { message: '登录已过期' });
  const payload = await readJson(req);
  const title = String(payload.title || '').trim();
  const price = Number(payload.price);
  if (!title) return sendJson(res, 400, { message: '书名不能为空' });
  if (!Number.isFinite(price) || price <= 0 || price > 99999) return sendJson(res, 400, { message: '价格必须在 0.01～99999 元之间' });
  const book = {
    id: `BK${Date.now().toString().slice(-10)}`,
    sellerOpenId: session.openId,
    status: 'ON_SALE',
    createdAt: new Date().toISOString(),
    title,
    course: String(payload.course || '').trim(),
    category: String(payload.category || '教材'),
    condition: String(payload.condition || '九成新'),
    pickup: String(payload.pickup || '校内面交').trim(),
    note: String(payload.note || '').trim(),
    images: Array.isArray(payload.images) ? payload.images.slice(0, 9) : [],
    price
  };
  books.unshift(book);
  return sendJson(res, 201, { book });
}

const server = http.createServer((req, res) => {
  if (req.method === 'OPTIONS') return sendJson(res, 204, {});
  if (req.method === 'POST' && req.url === '/api/auth/wechat-login') return handleWechatLogin(req, res);
  if (req.method === 'POST' && req.url === '/api/books') return handleCreateBook(req, res);
  if (req.method === 'GET' && req.url === '/api/books') return sendJson(res, 200, { books });
  if (req.method === 'GET' && req.url === '/health') return sendJson(res, 200, { ok: true });
  return sendJson(res, 404, { message: 'Not found' });
});

server.listen(PORT, () => console.log(`Campus auth server listening on http://localhost:${PORT}`));
