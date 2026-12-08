import { useCallback, useEffect, useRef, useState } from 'react';
import CrudPage from './CrudPage.jsx';
import Dashboard, { money } from './Dashboard.jsx';

const icons = {
  dashboard: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <rect x="2.5" y="2.5" width="6.2" height="6.2" rx="1.5" />
      <rect x="11.3" y="2.5" width="6.2" height="6.2" rx="1.5" />
      <rect x="2.5" y="11.3" width="6.2" height="6.2" rx="1.5" />
      <rect x="11.3" y="11.3" width="6.2" height="6.2" rx="1.5" />
    </svg>
  ),
  products: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M10 2.5L17 6.2v7.6L10 17.5 3 13.8V6.2L10 2.5z" strokeLinejoin="round" />
      <path d="M3 6.2l7 3.8 7-3.8M10 10v7.5" strokeLinejoin="round" />
    </svg>
  ),
  categories: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M3 4.5h6.2l6.8 6.8a1.5 1.5 0 010 2.1l-3.6 3.6a1.5 1.5 0 01-2.1 0L3.5 10.2V4.5z" strokeLinejoin="round" />
      <circle cx="6.8" cy="7.8" r="1" fill="currentColor" stroke="none" />
    </svg>
  ),
  suppliers: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M2.5 5.5h9.5v8H2.5z" strokeLinejoin="round" />
      <path d="M12 8h3.4l2.1 2.5v3H12V8z" strokeLinejoin="round" />
      <circle cx="5.8" cy="14.8" r="1.6" fill="#14213d" />
      <circle cx="14.5" cy="14.8" r="1.6" fill="#14213d" />
    </svg>
  ),
  sales: (
    <svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
      <path d="M4 3h12v14l-2-1.3-2 1.3-2-1.3-2 1.3-2-1.3L4 17V3z" strokeLinejoin="round" />
      <path d="M7.5 7.5h5M7.5 10.8h3.5" strokeLinecap="round" />
    </svg>
  ),
};

const pages = {
  products: {
    label: 'Products',
    singular: 'Product',
    subtitle: 'Manage product pricing, suppliers, and reorder alerts',
    endpoint: '/products',
    idKey: 'product_id',
    stockFilter: true,
    categoryFilter: true,
    searchKeys: ['name', 'category_name', 'supplier_name'],
    columns: [
      { key: 'name', label: 'Product', render: (v) => <strong>{v}</strong> },
      {
        key: 'category_name',
        label: 'Category',
        render: (v) => <span className="cat-chip">{v}</span>,
      },
      { key: 'supplier_name', label: 'Supplier' },
      { key: 'price', label: 'Price', align: 'right', numeric: true, sortType: 'number', render: money },
      {
        key: 'stock_qty',
        label: 'In stock',
        align: 'right',
        numeric: true,
        sortType: 'number',
        render: (v, r) => {
          const cls = v === 0 ? 'danger' : v <= r.reorder_level ? 'warn' : 'ok';
          const text = v === 0 ? 'Out (0)' : v;
          return <span className={`badge ${cls}`}>{text}</span>;
        },
      },
      { key: 'reorder_level', label: 'Reorder at', align: 'right', numeric: true, sortType: 'number' },
    ],
    fields: [
      { name: 'name', label: 'Product name', required: true, placeholder: 'e.g. Samba Rice 1kg' },
      {
        name: 'category_id',
        label: 'Category',
        type: 'select',
        required: true,
        optionsFrom: '/categories',
        optionValue: 'category_id',
        optionLabel: (o) => o.name,
      },
      {
        name: 'supplier_id',
        label: 'Supplier',
        type: 'select',
        optionsFrom: '/suppliers',
        optionValue: 'supplier_id',
        optionLabel: (o) => o.name,
      },
      { name: 'price', label: 'Price (Rs.)', type: 'number', step: '0.01', min: 0, max: 99999999.99, required: true },
      { name: 'stock_qty', label: 'Stock quantity', type: 'number', min: 0, max: 2147483647, int: true, required: true, default: 0 },
      { name: 'reorder_level', label: 'Reorder level', type: 'number', min: 0, max: 2147483647, int: true, required: true, default: 5 },
    ],
  },
  categories: {
    label: 'Categories',
    singular: 'Category',
    subtitle: 'Organize products into clear store departments',
    endpoint: '/categories',
    idKey: 'category_id',
    searchKeys: ['name', 'description'],
    columns: [
      { key: 'name', label: 'Category', render: (v) => <strong>{v}</strong> },
      { key: 'description', label: 'Description' },
      {
        key: 'product_count',
        label: 'Products',
        align: 'right',
        numeric: true,
        sortType: 'number',
        render: (v) => <span className="count-pill">{v ?? 0}</span>,
      },
    ],
    fields: [
      { name: 'name', label: 'Category name', required: true, placeholder: 'e.g. Beverages' },
      { name: 'description', label: 'Description', type: 'textarea', placeholder: 'Short description of items in this category' },
    ],
  },
  suppliers: {
    label: 'Suppliers',
    singular: 'Supplier',
    subtitle: 'Keep supplier contact details and linked item counts',
    endpoint: '/suppliers',
    idKey: 'supplier_id',
    searchKeys: ['name', 'phone', 'email', 'address'],
    columns: [
      { key: 'name', label: 'Supplier', render: (v) => <strong>{v}</strong> },
      { key: 'phone', label: 'Phone', numeric: true },
      { key: 'email', label: 'Email' },
      { key: 'address', label: 'Address' },
      {
        key: 'product_count',
        label: 'Products',
        align: 'right',
        numeric: true,
        sortType: 'number',
        render: (v) => <span className="count-pill">{v ?? 0}</span>,
      },
    ],
    fields: [
      { name: 'name', label: 'Supplier name', required: true, placeholder: 'e.g. Lanka Wholesale' },
      {
        name: 'phone',
        label: 'Phone',
        placeholder: 'e.g. 0112345678',
        pattern: /^(?=(?:.*\d){7,})[0-9+\-\s]{7,20}$/,
        patternMessage: 'Use 7-20 digits (+, - and spaces allowed)',
      },
      {
        name: 'email',
        label: 'Email',
        type: 'email',
        placeholder: 'e.g. sales@supplier.lk',
        pattern: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        patternMessage: 'Enter a valid email address',
      },
      { name: 'address', label: 'Address', type: 'textarea', placeholder: 'City or street address' },
    ],
  },
  sales: {
    label: 'Sales',
    singular: 'Sale',
    subtitle: 'Record sales and automatically sync product stock levels',
    endpoint: '/sales',
    idKey: 'sale_id',
    searchKeys: ['sale_id', 'product_name'],
    columns: [
      { key: 'sale_id', label: 'Sale #', numeric: true, sortType: 'number', render: (v) => <span className="muted">#{v}</span> },
      { key: 'product_name', label: 'Product', render: (v) => <strong>{v}</strong> },
      { key: 'quantity', label: 'Qty', align: 'right', numeric: true, sortType: 'number' },
      { key: 'unit_price', label: 'Unit price', align: 'right', numeric: true, sortType: 'number', render: money },
      { key: 'total', label: 'Total', align: 'right', numeric: true, sortType: 'number', render: (v) => <strong>{money(v)}</strong> },
      {
        key: 'sale_date',
        label: 'Date',
        sortType: 'date',
        render: (v) => (v ? new Date(v).toLocaleString() : '—'),
      },
    ],
    fields: [
      {
        name: 'product_id',
        label: 'Product',
        type: 'select',
        required: true,
        lockOnEdit: true,
        optionsFrom: '/products',
        optionValue: 'product_id',
        optionDisabled: (p) => p.stock_qty <= 0,
        optionLabel: (p) => `${p.name} — ${money(p.price)} (${p.stock_qty} in stock)`,
      },
      { name: 'quantity', label: 'Quantity', type: 'number', min: 1, max: 2147483647, int: true, required: true, default: 1 },
    ],
    renderModalSummary: (modal, options) => {
      const products = options.product_id || [];
      const selected = products.find((p) => String(p.product_id) === String(modal.data.product_id));
      const qty = Number(modal.data.quantity);
      if (!selected || !Number.isFinite(qty) || qty <= 0) return null;
      return (
        <div className="sale-preview">
          <div>
            <span>Unit price</span>
            <strong className="num">{money(selected.price)}</strong>
          </div>
          <div>
            <span>Estimated total</span>
            <strong className="num">{money(Number(selected.price) * qty)}</strong>
          </div>
        </div>
      );
    },
  },
};

export default function App() {
  const [tab, setTab] = useState('dashboard');
  const [toast, setToast] = useState(null);
  const timerRef = useRef(null);

  const notify = useCallback((message, type = 'ok') => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setToast({ message, type });
    timerRef.current = setTimeout(() => {
      setToast(null);
      timerRef.current = null;
    }, 3500);
  }, []);

  useEffect(() => () => {
    if (timerRef.current) clearTimeout(timerRef.current);
  }, []);

  return (
    <div className="app">
      <aside className="side">
        <div className="brand-wrap">
          <div className="brand-mark" aria-hidden="true">SI</div>
          <div>
            <div className="brand">Shop Inventory</div>
            <div className="brand-sub">Store &amp; Stock Manager</div>
          </div>
        </div>

        <nav aria-label="Primary">
          <button className={tab === 'dashboard' ? 'active' : ''} onClick={() => setTab('dashboard')}>
            <span className="nav-icon">{icons.dashboard}</span>
            <span>Dashboard</span>
          </button>
          {Object.entries(pages).map(([key, p]) => (
            <button key={key} className={tab === key ? 'active' : ''} onClick={() => setTab(key)}>
              <span className="nav-icon">{icons[key]}</span>
              <span>{p.label}</span>
            </button>
          ))}
        </nav>

        <div className="side-foot">
          <span className="dot" aria-hidden="true" />
          <span>MySQL Live Sync</span>
        </div>
      </aside>

      <main>
        {tab === 'dashboard' ? (
          <Dashboard notify={notify} onNavigate={setTab} />
        ) : (
          <CrudPage key={tab} title={pages[tab].label} notify={notify} {...pages[tab]} />
        )}
      </main>

      {toast && (
        <div className={`toast ${toast.type}`} role="status">
          <span>{toast.message}</span>
          <button
            type="button"
            className="toast-close"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
          >
            ×
          </button>
        </div>
      )}
    </div>
  );
}
