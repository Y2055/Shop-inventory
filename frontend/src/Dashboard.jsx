import { useCallback, useEffect, useState } from 'react';
import { api } from './api.js';

export const money = (v) =>
  `Rs. ${Number(v || 0).toLocaleString('en-LK', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default function Dashboard({ notify, onNavigate }) {
  const [d, setD] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setD(await api.get('/dashboard'));
    } catch (e) {
      setError(e.message);
      notify(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    load();
  }, [load]);

  if (loading) {
    return (
      <section className="page-section">
        <header className="page-head">
          <div>
            <h1>Today at the shop</h1>
            <p className="page-sub">Loading live store metrics…</p>
          </div>
        </header>
        <div className="stats">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className={`stat skeleton ${i === 1 ? 'lead' : ''}`} style={{ minHeight: 112 }} />
          ))}
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <div className="load-error" role="alert">
        <h1>Dashboard couldn’t load</h1>
        <p>{error}</p>
        <p>Check that the Shop Inventory backend and MySQL are running, then try again.</p>
        <button className="btn primary" onClick={load}>Try again</button>
      </div>
    );
  }

  const avgSale = d.salesCount > 0 ? d.revenue / d.salesCount : 0;
  const recentSales = d.recentSales || [];

  return (
    <section className="page-section">
      <header className="page-head">
        <div>
          <h1>Today at the shop</h1>
          <p className="page-sub">
            {new Date().toLocaleDateString('en-LK', {
              weekday: 'long',
              year: 'numeric',
              month: 'short',
              day: 'numeric',
            })}
          </p>
        </div>
        <div className="tools">
          <button className="btn" onClick={load}>Refresh</button>
          {onNavigate && (
            <>
              <button className="btn" onClick={() => onNavigate('products')}>Manage products</button>
              <button className="btn primary" onClick={() => onNavigate('sales')}>+ New sale</button>
            </>
          )}
        </div>
      </header>

      <div className="stats">
        <div className="stat lead">
          <div className="stat-top">
            <span>Total revenue</span>
            <span className="stat-pill">Sales</span>
          </div>
          <strong className="num">{money(d.revenue)}</strong>
          <small>
            From {d.salesCount} sales · Avg {money(avgSale)}
          </small>
        </div>

        <div className="stat">
          <div className="stat-top">
            <span>Inventory value</span>
          </div>
          <strong className="num">{money(d.inventoryValue)}</strong>
          <small>{Number(d.totalStockUnits || 0).toLocaleString()} units in stock</small>
        </div>

        <div className="stat">
          <div className="stat-top">
            <span>Products</span>
          </div>
          <strong className="num">{d.products}</strong>
          <small>
            {d.lowStock.length > 0
              ? `${d.lowStock.length} need restocking${d.outOfStockCount ? ` (${d.outOfStockCount} out)` : ''}`
              : 'All stock healthy'}
          </small>
        </div>

        <div className="stat">
          <div className="stat-top">
            <span>Catalog &amp; Partners</span>
          </div>
          <strong className="num">{d.categories} / {d.suppliers}</strong>
          <small>{d.categories} categories · {d.suppliers} suppliers</small>
        </div>
      </div>

      <div className="dash-grid">
        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Running low</h2>
              <p className="panel-sub">Products at or below reorder threshold</p>
            </div>
            {onNavigate && (
              <button className="link-btn" onClick={() => onNavigate('products')}>
                View all →
              </button>
            )}
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="right">In stock</th>
                  <th className="right">Reorder at</th>
                </tr>
              </thead>
              <tbody>
                {d.lowStock.map((p) => {
                  const pct = p.reorder_level > 0 ? Math.min(100, Math.round((p.stock_qty / p.reorder_level) * 100)) : 0;
                  const isOut = p.stock_qty === 0;
                  return (
                    <tr key={p.product_id}>
                      <td>
                        <div className="cell-title">{p.name}</div>
                        {p.category_name && <div className="cell-sub">{p.category_name}</div>}
                      </td>
                      <td className="right num">
                        <span className={`badge ${isOut ? 'danger' : 'warn'}`}>
                          {isOut ? 'Out (0)' : p.stock_qty}
                        </span>
                        <div className="mini-bar" aria-hidden="true">
                          <span className={isOut ? 'danger' : 'warn'} style={{ width: `${pct}%` }} />
                        </div>
                      </td>
                      <td className="right num">{p.reorder_level}</td>
                    </tr>
                  );
                })}
                {d.lowStock.length === 0 && (
                  <tr>
                    <td colSpan="3" className="empty">All products are above their reorder level.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="panel">
          <div className="panel-head">
            <div>
              <h2>Recent sales</h2>
              <p className="panel-sub">Latest transactions</p>
            </div>
            {onNavigate && (
              <button className="link-btn" onClick={() => onNavigate('sales')}>
                All sales →
              </button>
            )}
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th className="right">Qty</th>
                  <th className="right">Total</th>
                </tr>
              </thead>
              <tbody>
                {recentSales.map((s) => (
                  <tr key={s.sale_id}>
                    <td>
                      <div className="cell-title">{s.product_name}</div>
                      <div className="cell-sub">
                        #{s.sale_id} · {s.sale_date ? new Date(s.sale_date).toLocaleString() : '—'}
                      </div>
                    </td>
                    <td className="right num">{s.quantity}</td>
                    <td className="right num"><strong>{money(s.total)}</strong></td>
                  </tr>
                ))}
                {recentSales.length === 0 && (
                  <tr>
                    <td colSpan="3" className="empty">No sales recorded yet.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  );
}
