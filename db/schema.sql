PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,
  openid TEXT NOT NULL UNIQUE,
  nickname TEXT NOT NULL DEFAULT '校园同学',
  avatar_url TEXT NOT NULL DEFAULT '',
  school TEXT NOT NULL DEFAULT '本校认证用户',
  session_token TEXT NOT NULL UNIQUE,
  session_expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_users_session_token ON users(session_token);

CREATE TABLE IF NOT EXISTS books (
  id TEXT PRIMARY KEY,
  seller_openid TEXT NOT NULL,
  title TEXT NOT NULL,
  course TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '教材',
  condition TEXT NOT NULL DEFAULT '九成新',
  price_cents INTEGER NOT NULL CHECK(price_cents > 0),
  pickup TEXT NOT NULL DEFAULT '校内面交',
  note TEXT NOT NULL DEFAULT '',
  images TEXT NOT NULL DEFAULT '[]',
  status TEXT NOT NULL DEFAULT 'ON_SALE',
  created_at TEXT NOT NULL,
  FOREIGN KEY (seller_openid) REFERENCES users(openid)
);

CREATE INDEX IF NOT EXISTS idx_books_status_created_at ON books(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_books_category ON books(category);
CREATE INDEX IF NOT EXISTS idx_books_seller_openid ON books(seller_openid);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  book_id TEXT NOT NULL,
  buyer_openid TEXT NOT NULL,
  seller_openid TEXT NOT NULL,
  amount_cents INTEGER NOT NULL CHECK(amount_cents > 0),
  status TEXT NOT NULL DEFAULT 'PENDING',
  transaction_id TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  paid_at TEXT,
  FOREIGN KEY (book_id) REFERENCES books(id)
);

CREATE INDEX IF NOT EXISTS idx_orders_buyer ON orders(buyer_openid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_orders_seller ON orders(seller_openid, created_at DESC);
