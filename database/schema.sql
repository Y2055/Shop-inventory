-- Small Shop Inventory System | ICT 2308
-- Run this file once in MySQL (Workbench or: mysql -u root -p < database/schema.sql)

CREATE DATABASE IF NOT EXISTS shop_inventory;
USE shop_inventory;

DROP TABLE IF EXISTS sales;
DROP TABLE IF EXISTS products;
DROP TABLE IF EXISTS suppliers;
DROP TABLE IF EXISTS categories;

CREATE TABLE categories (
    category_id   INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100) NOT NULL UNIQUE,
    description   VARCHAR(255)
);

CREATE TABLE suppliers (
    supplier_id   INT AUTO_INCREMENT PRIMARY KEY,
    name          VARCHAR(100) NOT NULL,
    phone         VARCHAR(20),
    email         VARCHAR(100) UNIQUE,
    address       VARCHAR(255)
);

CREATE TABLE products (
    product_id     INT AUTO_INCREMENT PRIMARY KEY,
    name           VARCHAR(100) NOT NULL,
    category_id    INT NOT NULL,
    supplier_id    INT NULL,
    price          DECIMAL(10,2) NOT NULL CHECK (price >= 0),
    stock_qty      INT NOT NULL DEFAULT 0 CHECK (stock_qty >= 0),
    reorder_level  INT NOT NULL DEFAULT 5 CHECK (reorder_level >= 0),
    FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE RESTRICT,
    FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id)  ON DELETE SET NULL
);

CREATE TABLE sales (
    sale_id     INT AUTO_INCREMENT PRIMARY KEY,
    product_id  INT NOT NULL,
    quantity    INT NOT NULL CHECK (quantity > 0),
    unit_price  DECIMAL(10,2) NOT NULL,           -- price at the time of sale
    sale_date   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT
);

-- ---------- Sample data ----------
INSERT INTO categories (name, description) VALUES
 ('Groceries', 'Rice, sugar, flour and daily items'),
 ('Beverages', 'Tea, coffee and soft drinks'),
 ('Stationery', 'Books, pens and office items'),
 ('Household', 'Cleaning and everyday household supplies'),
 ('Personal Care', 'Personal hygiene and care products'),
 ('Snacks', 'Chips, biscuits and other packaged snacks'),
 ('Dairy', 'Milk, cheese, yoghurt and other dairy products'),
 ('Cleaning Supplies', 'Detergents, cleaners and cleaning tools');

INSERT INTO suppliers (name, phone, email, address) VALUES
 ('Lanka Wholesale', '0112345678', 'sales@lankawholesale.lk', 'Pettah, Colombo'),
 ('Ceylon Tea House', '0812233445', 'info@ceylontea.lk', 'Kandy'),
 ('Office Mart', '0771234567', 'hello@officemart.lk', 'Anuradhapura');

INSERT INTO products (name, category_id, supplier_id, price, stock_qty, reorder_level) VALUES
 ('Samba Rice 1kg', 1, 1, 260.00, 120, 20),
 ('White Sugar 1kg', 1, 1, 230.00, 8, 15),
 ('Ceylon Tea 200g', 2, 2, 450.00, 45, 10),
 ('Exercise Book 80p', 3, 3, 120.00, 60, 25),
 ('Ball Point Pen', 3, 3, 30.00, 4, 20);

INSERT INTO sales (product_id, quantity, unit_price) VALUES
 (1, 5, 260.00),
 (3, 2, 450.00),
 (4, 10, 120.00);
