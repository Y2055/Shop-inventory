-- Add extra example inventory without dropping tables or duplicating seeded rows.
USE shop_inventory;

INSERT IGNORE INTO categories (name, description) VALUES
  ('Groceries', 'Rice, sugar, flour and daily items'),
  ('Beverages', 'Tea, coffee and soft drinks'),
  ('Stationery', 'Books, pens and office items'),
  ('Household', 'Cleaning and everyday household supplies'),
  ('Personal Care', 'Personal hygiene and care products'),
  ('Snacks', 'Chips, biscuits and other packaged snacks'),
  ('Dairy', 'Milk, cheese, yoghurt and other dairy products'),
  ('Cleaning Supplies', 'Detergents, cleaners and cleaning tools');

INSERT IGNORE INTO suppliers (name, phone, email, address) VALUES
  ('Lanka Wholesale', '0112345678', 'sales@lankawholesale.lk', 'Pettah, Colombo'),
  ('Ceylon Tea House', '0812233445', 'info@ceylontea.lk', 'Kandy'),
  ('Office Mart', '0771234567', 'hello@officemart.lk', 'Anuradhapura'),
  ('Fresh Harvest Distributors', '0117654321', 'orders@freshharvest.lk', 'Maradana, Colombo'),
  ('Metro Home Supplies', '0813344556', 'sales@metrohome.lk', 'Katugastota, Kandy'),
  ('CarePlus Traders', '0778899001', 'hello@careplus.lk', 'Nugegoda, Colombo'),
  ('Golden Crust Snacks', '0112987654', 'supply@goldencrust.lk', 'Peliyagoda, Colombo'),
  ('Highland Dairy Co.', '0522234567', 'dispatch@highlanddairy.lk', 'Nuwara Eliya');

INSERT INTO products (name, category_id, supplier_id, price, stock_qty, reorder_level)
SELECT seed.name, c.category_id, s.supplier_id, seed.price, seed.stock_qty, seed.reorder_level
  SELECT 'Brown Rice 5kg' AS name, 'Groceries' AS category_name, 'sales@lankawholesale.lk' AS supplier_email, 1250.00 AS price, 18 AS stock_qty, 10 AS reorder_level
  UNION ALL SELECT 'Coconut Oil 1L', 'Groceries', 'orders@freshharvest.lk', 850.00, 5, 10
  UNION ALL SELECT 'Red Dhal 1kg', 'Groceries', 'orders@freshharvest.lk', 380.00, 32, 12
  UNION ALL SELECT 'Bottled Water 1.5L', 'Beverages', 'orders@freshharvest.lk', 180.00, 8, 12
  UNION ALL SELECT 'Instant Coffee 100g', 'Beverages', 'info@ceylontea.lk', 720.00, 24, 8
  UNION ALL SELECT 'Orange Juice 1L', 'Beverages', 'orders@freshharvest.lk', 490.00, 15, 6
  UNION ALL SELECT 'A4 Paper 500 Sheets', 'Stationery', 'hello@officemart.lk', 1450.00, 16, 8
  UNION ALL SELECT 'Highlighter Pack (4pc)', 'Stationery', 'hello@officemart.lk', 340.00, 22, 8
  UNION ALL SELECT 'Laundry Detergent 1kg', 'Household', 'sales@metrohome.lk', 640.00, 4, 8
  UNION ALL SELECT 'Dishwashing Liquid 500ml', 'Household', 'sales@metrohome.lk', 390.00, 14, 6
  UNION ALL SELECT 'Herbal Soap 100g', 'Personal Care', 'hello@careplus.lk', 160.00, 0, 5
  UNION ALL SELECT 'Toothpaste Mint 120g', 'Personal Care', 'hello@careplus.lk', 290.00, 28, 10
  UNION ALL SELECT 'Cream Crackers 190g', 'Snacks', 'supply@goldencrust.lk', 210.00, 40, 12
  UNION ALL SELECT 'Cassava Chips 100g', 'Snacks', 'supply@goldencrust.lk', 150.00, 7, 10
  UNION ALL SELECT 'Chocolate Wafer 150g', 'Snacks', 'supply@goldencrust.lk', 240.00, 19, 8
  UNION ALL SELECT 'Fresh Milk 1L', 'Dairy', 'dispatch@highlanddairy.lk', 420.00, 11, 10
  UNION ALL SELECT 'Curd Pot 450g', 'Dairy', 'dispatch@highlanddairy.lk', 360.00, 6, 8
  UNION ALL SELECT 'Salted Butter 200g', 'Dairy', 'dispatch@highlanddairy.lk', 780.00, 14, 5
  UNION ALL SELECT 'Floor Disinfectant 1L', 'Cleaning Supplies', 'sales@metrohome.lk', 520.00, 18, 6
  UNION ALL SELECT 'Scouring Pad (3-Pack)', 'Cleaning Supplies', 'sales@metrohome.lk', 195.00, 25, 8
) AS seed
JOIN categories c ON c.name = seed.category_name
JOIN suppliers s ON s.email = seed.supplier_email
WHERE NOT EXISTS (
  SELECT 1 FROM products p WHERE p.name = seed.name
);

INSERT INTO sales (product_id, quantity, unit_price, sale_date)
SELECT p.product_id, seed.quantity, seed.unit_price, DATE_SUB(NOW(), INTERVAL seed.hours_ago HOUR)
FROM (
  SELECT 'Brown Rice 5kg' AS product_name, 2 AS quantity, 1250.00 AS unit_price, 72 AS hours_ago
  UNION ALL SELECT 'Instant Coffee 100g', 1, 720.00, 64
  UNION ALL SELECT 'A4 Paper 500 Sheets', 3, 1450.00, 48
  UNION ALL SELECT 'Cream Crackers 190g', 6, 210.00, 36
  UNION ALL SELECT 'Fresh Milk 1L', 4, 420.00, 28
  UNION ALL SELECT 'Salted Butter 200g', 2, 780.00, 20
  UNION ALL SELECT 'Orange Juice 1L', 3, 490.00, 14
  UNION ALL SELECT 'Red Dhal 1kg', 5, 380.00, 8
  UNION ALL SELECT 'Toothpaste Mint 120g', 4, 290.00, 4
  UNION ALL SELECT 'Floor Disinfectant 1L', 2, 520.00, 2
  UNION ALL SELECT 'Chocolate Wafer 150g', 5, 240.00, 1
) AS seed
JOIN products p ON p.name = seed.product_name
WHERE NOT EXISTS (
  SELECT 1
  FROM sales s
  WHERE s.product_id = p.product_id
    AND s.quantity = seed.quantity
    AND s.unit_price = seed.unit_price
);
