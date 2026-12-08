require('dotenv').config();
const express = require('express');
const cors = require('cors');
const mysql = require('mysql2/promise');

const app = express();
app.use(cors());
app.use(express.json());

const pool = mysql.createPool({
  host: process.env.DB_HOST || 'localhost',
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'shop_inventory',
  waitForConnections: true,
  connectionLimit: 10,
});

/* ---------- Helpers: validation + sanitization ---------- */
const bad = (m, status = 400) => Object.assign(new Error(m), { status });

// trims, removes < > (basic XSS sanitization), checks length
const str = (v, name, { required = false, max = 100 } = {}) => {
  if (typeof v === 'object' && v !== null) throw bad(`${name} must be text`);
  const s = v == null ? '' : String(v).trim().replace(/[<>]/g, '');
  if (required && !s) throw bad(`${name} is required`);
  if (s.length > max) throw bad(`${name} must be at most ${max} characters`);
  return s || null;
};
const num = (v, name, { min = 0, max, int = false } = {}) => {
  if (typeof v === 'boolean' || (typeof v === 'object' && v !== null)) throw bad(`${name} must be a number`);
  const n = Number(v);
  if (v === '' || v == null || !Number.isFinite(n)) throw bad(`${name} must be a number`);
  if (int && !Number.isInteger(n)) throw bad(`${name} must be a whole number`);
  if (n < min) throw bad(`${name} must be at least ${min}`);
  if (max !== undefined && n > max) throw bad(`${name} must be at most ${max}`);
  return n;
};
const id = (v, name) => num(v, name, { min: 1, max: 2147483647, int: true });
const email = (v) => {
  const s = str(v, 'Email', { max: 100 });
  if (s && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw bad('Email format is invalid');
  return s;
};
const phone = (v) => {
  const s = str(v, 'Phone', { max: 20 });
  if (s && (!/^[0-9+\-\s]{7,20}$/.test(s) || s.replace(/\D/g, '').length < 7)) {
    throw bad('Phone must contain 7-20 digits (+, - and spaces allowed)');
  }
  return s;
};

// converts DB / validation errors into friendly JSON messages
const wrap = (fn) => (req, res) =>
  fn(req, res).catch((err) => {
    if (err.status) return res.status(err.status).json({ message: err.message });
    if (err.code === 'ER_DUP_ENTRY') return res.status(409).json({ message: 'This value already exists (duplicate).' });
    if (err.code === 'ER_ROW_IS_REFERENCED_2') return res.status(409).json({ message: 'Cannot delete: this record is used by other records.' });
    if (err.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ message: 'Selected category / supplier / product does not exist.' });
    if (err.code === 'ER_WARN_DATA_OUT_OF_RANGE' || err.code === 'ER_DATA_TOO_LONG' || err.code === 'ER_CHECK_CONSTRAINT_VIOLATED') {
      return res.status(400).json({ message: 'Input value is out of range or too long.' });
    }
    console.error(err);
    res.status(500).json({ message: 'Server error. Check the backend terminal.' });
  });

app.get('/api/health', wrap(async (req, res) => {
  await pool.query('SELECT 1');
  res.json({ status: 'ok', database: 'connected' });
}));

/* ---------- Generic CRUD builder (all queries are parameterized) ---------- */
function crud(route, table, idCol, listSql, parse) {
  app.get(`/api/${route}`, wrap(async (req, res) => {
    const [rows] = await pool.query(listSql);
    res.json(rows);
  }));

  app.post(`/api/${route}`, wrap(async (req, res) => {
    const [r] = await pool.query(`INSERT INTO ${table} SET ?`, [parse(req.body)]);
    res.status(201).json({ id: r.insertId });
  }));

  app.put(`/api/${route}/:id`, wrap(async (req, res) => {
    const rid = id(req.params.id, 'ID');
    const [r] = await pool.query(`UPDATE ${table} SET ? WHERE ${idCol} = ?`, [parse(req.body), rid]);
    if (!r.affectedRows) throw bad('Record not found', 404);
    res.json({ message: 'Updated' });
  }));

  app.delete(`/api/${route}/:id`, wrap(async (req, res) => {
    const [r] = await pool.query(`DELETE FROM ${table} WHERE ${idCol} = ?`, [id(req.params.id, 'ID')]);
    if (!r.affectedRows) throw bad('Record not found', 404);
    res.json({ message: 'Deleted' });
  }));
}

crud('categories', 'categories', 'category_id',
  `SELECT c.*, COUNT(p.product_id) AS product_count
     FROM categories c
     LEFT JOIN products p ON p.category_id = c.category_id
    GROUP BY c.category_id
    ORDER BY c.name`,
  (b) => ({
    name: str(b.name, 'Name', { required: true }),
    description: str(b.description, 'Description', { max: 255 }),
  }));

crud('suppliers', 'suppliers', 'supplier_id',
  `SELECT s.*, COUNT(p.product_id) AS product_count
     FROM suppliers s
     LEFT JOIN products p ON p.supplier_id = s.supplier_id
    GROUP BY s.supplier_id
    ORDER BY s.name`,
  (b) => ({
    name: str(b.name, 'Name', { required: true }),
    phone: phone(b.phone),
    email: email(b.email),
    address: str(b.address, 'Address', { max: 255 }),
  }));

crud('products', 'products', 'product_id',
  `SELECT p.*, c.name AS category_name, s.name AS supplier_name
     FROM products p
     JOIN categories c ON c.category_id = p.category_id
     LEFT JOIN suppliers s ON s.supplier_id = p.supplier_id
    ORDER BY p.name`,
  (b) => ({
    name: str(b.name, 'Product name', { required: true }),
    category_id: id(b.category_id, 'Category'),
    supplier_id: b.supplier_id === '' || b.supplier_id == null ? null : id(b.supplier_id, 'Supplier'),
    price: num(b.price, 'Price', { min: 0, max: 99999999.99 }),
    stock_qty: num(b.stock_qty, 'Stock quantity', { min: 0, max: 2147483647, int: true }),
    reorder_level: num(b.reorder_level, 'Reorder level', { min: 0, max: 2147483647, int: true }),
  }));

/* ---------- Sales (custom: changes product stock inside a transaction) ---------- */
app.get('/api/sales', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT s.sale_id, s.product_id, p.name AS product_name, s.quantity, s.unit_price,
            s.quantity * s.unit_price AS total, s.sale_date
       FROM sales s JOIN products p ON p.product_id = s.product_id
      ORDER BY s.sale_date DESC, s.sale_id DESC`);
  res.json(rows);
}));

async function inTransaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const out = await work(conn);
    await conn.commit();
    return out;
  } catch (e) {
    await conn.rollback();
    throw e;
  } finally {
    conn.release();
  }
}

app.post('/api/sales', wrap(async (req, res) => {
  const product_id = id(req.body.product_id, 'Product');
  const quantity = num(req.body.quantity, 'Quantity', { min: 1, max: 2147483647, int: true });
  const newId = await inTransaction(async (conn) => {
    const [[p]] = await conn.query('SELECT price, stock_qty FROM products WHERE product_id = ? FOR UPDATE', [product_id]);
    if (!p) throw bad('Product not found', 404);
    if (p.stock_qty < quantity) throw bad(`Not enough stock (available: ${p.stock_qty})`);
    const [r] = await conn.query('INSERT INTO sales (product_id, quantity, unit_price) VALUES (?, ?, ?)', [product_id, quantity, p.price]);
    await conn.query('UPDATE products SET stock_qty = stock_qty - ? WHERE product_id = ?', [quantity, product_id]);
    return r.insertId;
  });
  res.status(201).json({ id: newId });
}));

app.put('/api/sales/:id', wrap(async (req, res) => {
  const sid = id(req.params.id, 'ID');
  const quantity = num(req.body.quantity, 'Quantity', { min: 1, max: 2147483647, int: true });
  await inTransaction(async (conn) => {
    const [[sale]] = await conn.query('SELECT product_id, quantity FROM sales WHERE sale_id = ? FOR UPDATE', [sid]);
    if (!sale) throw bad('Sale not found', 404);
    const [[p]] = await conn.query('SELECT stock_qty FROM products WHERE product_id = ? FOR UPDATE', [sale.product_id]);
    if (!p) throw bad('Product not found', 404);
    const diff = quantity - sale.quantity;
    if (diff > 0 && p.stock_qty < diff) throw bad(`Not enough stock (available: ${p.stock_qty})`);
    await conn.query('UPDATE sales SET quantity = ? WHERE sale_id = ?', [quantity, sid]);
    await conn.query('UPDATE products SET stock_qty = stock_qty - ? WHERE product_id = ?', [diff, sale.product_id]);
  });
  res.json({ message: 'Updated' });
}));

app.delete('/api/sales/:id', wrap(async (req, res) => {
  const sid = id(req.params.id, 'ID');
  await inTransaction(async (conn) => {
    const [[sale]] = await conn.query('SELECT product_id, quantity FROM sales WHERE sale_id = ? FOR UPDATE', [sid]);
    if (!sale) throw bad('Sale not found', 404);
    await conn.query('DELETE FROM sales WHERE sale_id = ?', [sid]);
    await conn.query('UPDATE products SET stock_qty = stock_qty + ? WHERE product_id = ?', [sale.quantity, sale.product_id]); // return stock
  });
  res.json({ message: 'Deleted' });
}));

/* ---------- Dashboard ---------- */
app.get('/api/dashboard', wrap(async (req, res) => {
  const [[c]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM products)   AS products,
            (SELECT COUNT(*) FROM categories) AS categories,
            (SELECT COUNT(*) FROM suppliers)  AS suppliers,
            (SELECT COUNT(*) FROM sales)      AS salesCount,
            (SELECT COALESCE(SUM(quantity * unit_price), 0) FROM sales) AS revenue,
            (SELECT COALESCE(SUM(price * stock_qty), 0) FROM products) AS inventoryValue,
            (SELECT COALESCE(SUM(stock_qty), 0) FROM products) AS totalStockUnits,
            (SELECT COUNT(*) FROM products WHERE stock_qty = 0) AS outOfStockCount`);
  const [lowStock] = await pool.query(
    `SELECT p.product_id, p.name, c.name AS category_name, p.stock_qty, p.reorder_level
       FROM products p
       LEFT JOIN categories c ON c.category_id = p.category_id
      WHERE p.stock_qty <= p.reorder_level
      ORDER BY p.stock_qty ASC, p.name ASC`);
  const [recentSales] = await pool.query(
    `SELECT s.sale_id, p.name AS product_name, s.quantity, s.unit_price,
            s.quantity * s.unit_price AS total, s.sale_date
       FROM sales s
       JOIN products p ON p.product_id = s.product_id
      ORDER BY s.sale_date DESC, s.sale_id DESC
      LIMIT 5`);
  res.json({
    ...c,
    revenue: Number(c.revenue),
    inventoryValue: Number(c.inventoryValue),
    totalStockUnits: Number(c.totalStockUnits),
    lowStock,
    recentSales,
  });
}));

const PORT = process.env.PORT || 5000;
pool.query('SELECT 1')
  .then(() => {
    app.listen(PORT, () => console.log(`API running on http://localhost:${PORT}`));
  })
  .catch((error) => {
    console.error('Database connection failed. Check that MySQL is running and backend/.env is correct.');
    console.error(error.message);
    process.exitCode = 1;
    pool.end().catch((closeError) => console.error('Could not close the database pool:', closeError.message));
  });
