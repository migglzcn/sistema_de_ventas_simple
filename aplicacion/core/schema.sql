PRAGMA application_id = 1447382612;
PRAGMA user_version = 1;

CREATE TABLE settings (
  id INTEGER PRIMARY KEY CHECK(id=1),
  business TEXT NOT NULL DEFAULT '',
  phone TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'MXN',
  days INTEGER NOT NULL DEFAULT 30 CHECK(days BETWEEN 0 AND 3650),
  footer TEXT NOT NULL DEFAULT 'Gracias por su compra.'
) STRICT;
INSERT INTO settings (id) VALUES(1);

CREATE TABLE customers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 120),
  phone TEXT NOT NULL DEFAULT '',
  email TEXT NOT NULL DEFAULT '',
  address TEXT NOT NULL DEFAULT '',
  notes TEXT NOT NULL DEFAULT '',
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL
) STRICT;
CREATE TABLE products (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 140),
  sku TEXT NOT NULL DEFAULT '',
  price INTEGER NOT NULL CHECK(price BETWEEN 1 AND 99999999999),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  created_at TEXT NOT NULL
) STRICT;
CREATE UNIQUE INDEX product_sku ON products(sku COLLATE NOCASE) WHERE sku<>'';

CREATE TABLE sales (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL UNIQUE,
  date TEXT NOT NULL,
  customer_id INTEGER REFERENCES customers(id),
  customer_name TEXT NOT NULL,
  kind TEXT NOT NULL CHECK(kind IN ('cash','credit')),
  due TEXT,
  subtotal INTEGER NOT NULL CHECK(subtotal BETWEEN 1 AND 99999999999),
  discount INTEGER NOT NULL CHECK(discount>=0 AND discount<subtotal),
  total INTEGER NOT NULL CHECK(total=subtotal-discount),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  void_at TEXT,
  void_reason TEXT,
  CHECK ((kind='credit' AND customer_id IS NOT NULL AND due IS NOT NULL AND due>=date)
      OR (kind='cash' AND due IS NULL))
) STRICT;
CREATE INDEX sale_date ON sales(date DESC,id DESC);
CREATE INDEX sale_customer ON sales(customer_id);
CREATE INDEX sale_due ON sales(due) WHERE void_at IS NULL;
CREATE TABLE items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sale_id INTEGER NOT NULL REFERENCES sales(id),
  product_id INTEGER REFERENCES products(id),
  name TEXT NOT NULL CHECK(length(name) BETWEEN 1 AND 140),
  qty INTEGER NOT NULL CHECK(qty BETWEEN 1 AND 999999999),
  price INTEGER NOT NULL CHECK(price BETWEEN 1 AND 99999999999),
  amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 99999999999)
) STRICT;
CREATE INDEX item_sale ON items(sale_id);

CREATE TABLE payments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  token TEXT NOT NULL UNIQUE,
  sale_id INTEGER NOT NULL REFERENCES sales(id),
  kind TEXT NOT NULL CHECK(kind IN ('cash','advance','payment')),
  date TEXT NOT NULL,
  amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 99999999999),
  method TEXT NOT NULL CHECK(method IN ('Efectivo','Transferencia','Tarjeta','Otro')),
  notes TEXT NOT NULL DEFAULT '',
  created_at TEXT NOT NULL,
  void_at TEXT,
  void_reason TEXT
) STRICT;
CREATE INDEX payment_sale ON payments(sale_id);
CREATE INDEX payment_date ON payments(date DESC,id DESC);
CREATE TRIGGER validate_payment BEFORE INSERT ON payments BEGIN
 SELECT CASE WHEN NOT EXISTS(
    SELECT 1 FROM sales s WHERE s.id=NEW.sale_id AND s.void_at IS NULL AND s.date<=NEW.date
    AND NEW.amount<=s.total-COALESCE((SELECT SUM(amount) FROM payments WHERE sale_id=NEW.sale_id AND void_at IS NULL),0)
  ) THEN RAISE(ABORT, 'payment outside balance') END;
END;

CREATE TABLE followups (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  customer_id INTEGER NOT NULL REFERENCES customers(id),
  note TEXT NOT NULL CHECK(length(note) BETWEEN 1 AND 1000),
  due TEXT,
  created_at TEXT NOT NULL,
  closed_at TEXT
) STRICT;
CREATE INDEX followup_customer ON followups(customer_id);

CREATE VIEW ledger AS
  SELECT s.id, s.date, s.kind, s.due, s.customer_id, s.customer_name, s.subtotal, s.discount, s.total,
    s.notes, s.created_at, s.void_at, s.void_reason, COALESCE(c.name,s.customer_name) AS customer,
    COALESCE(c.phone,'') AS phone,
    CASE WHEN s.void_at IS NULL THEN COALESCE(p.paid,0) ELSE 0 END AS paid,
    CASE WHEN s.void_at IS NULL THEN s.total-COALESCE(p.paid,0) ELSE 0 END AS balance
  FROM sales s LEFT JOIN customers c ON c.id=s.customer_id
  LEFT JOIN (SELECT sale_id, SUM(amount) AS paid FROM payments
    WHERE void_at IS NULL GROUP BY sale_id) p ON p.sale_id=s.id;

