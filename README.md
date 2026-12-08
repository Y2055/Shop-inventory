# Small Shop Inventory System (ICT 2308 Mini Project)

React (frontend) + Node/Express (backend) + MySQL (database).
React cannot talk to MySQL directly, so a small Express API sits in the middle:

    React (port 5173)  ->  Express API (port 5000)  ->  MySQL

## How to start the app (after closing)

Your data is saved in MySQL, so you only need to start the servers again when you reopen the project.

1. **Start MySQL** (in XAMPP/WampServer click **Start** next to MySQL, or ensure the MySQL Windows service is running).
2. **Start the app servers** using one of these options:
   - **Quick script (PowerShell):** open PowerShell in `c:\Users\ASUS\Desktop\shop-inventory\shop-inventory` and run:

        .\start.ps1 

   - **VS Code task:** open the `shop-inventory` folder (`c:\Users\ASUS\Desktop\shop-inventory\shop-inventory`) in VS Code and click **Allow** when asked about automatic tasks (or run **Terminal > Run Task > Start Shop Inventory**).
   - **Manual (two terminals):**
     - Terminal 1: `cd backend` then `npm start`
     - Terminal 2: `cd frontend` then `npm run dev`
3. Wait until it says **`Both servers are ready`** (or both terminals are running), then open **[](http://localhost:5173)** in your browser.

> Keep the backend (`port 5000`) and frontend (`port 5173`) terminals open while using the app. You can verify the API at [http://localhost:5000/api/health](http://localhost:5000/api/health) (`{"status":"ok","database":"connected"}`).

---

## First-time setup (run once on a new PC)

1. Install [Node.js LTS](https://nodejs.org) and MySQL (XAMPP's MySQL is also supported).
2. Start the MySQL service (for XAMPP, click **Start** next to MySQL).
3. Create the database once:
   - In MySQL Workbench, open `database/schema.sql` and run the script.
   - Or, if the MySQL command-line client is on your PATH, run this from the project folder:

         mysql -u root -p < database/schema.sql

   This creates `shop_inventory` and adds sample data. **The script drops and recreates the tables**, so do not run it again if you want to keep your data.
   To add the extra sample products, suppliers, categories, and sales without deleting existing data, run `database/seed.sql`. It is safe to run again.
4. In `backend`, create `.env` from `.env.example` if it does not exist, then set `DB_PASSWORD` to your MySQL password. Keep `.env` on your computer; do not share or commit it.
5. Install dependencies once, using two PowerShell terminals opened in the project folder:

       cd backend
       npm install

   In the other terminal:

       cd frontend
       npm install

## Guideline checklist
| Requirement                      | Where                                                        |
|----------------------------------|--------------------------------------------------------------|
| Relational DB (MySQL)            | database/schema.sql                                          |
| At least 3 tables, 3NF           | categories, suppliers, products, sales (see below)           |
| Full CRUD with GUI               | Products, Categories, Suppliers, Sales pages                 |
| Validation                       | frontend/src/CrudPage.jsx (client) + backend/server.js (server) |
| Basic security                   | Parameterized queries (`?`), `<` `>` stripping, length/type checks, FK constraints |

## Normalization (for the presentation)
- 1NF: every column holds one value, each table has a primary key.
- 2NF: all primary keys are single columns, so no partial dependency.
- 3NF: category and supplier details live only in `categories` / `suppliers`;
  `products` stores just their IDs. `sales` stores the product ID, so product
  name/price are not repeated (only `unit_price` is kept deliberately as the price at the time of sale).

Relationships: categories 1-M products, suppliers 1-M products, products 1-M sales.

## Extra behaviour worth demonstrating
- Adding a sale reduces product stock automatically (SQL transaction).
- Editing a sale quantity or deleting a sale adjusts stock back.
- Selling more than the available stock is rejected.
- A category that still has products cannot be deleted (foreign key RESTRICT).
- Products at or below their reorder level show on the dashboard.
