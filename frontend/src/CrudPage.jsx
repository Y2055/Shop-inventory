import { useCallback, useEffect, useMemo, useState } from 'react';
import { api } from './api.js';

// One reusable page that gives Create / Read / Update / Delete for any table.
export default function CrudPage({
  title,
  singular,
  subtitle,
  endpoint,
  idKey,
  columns,
  fields,
  searchKeys,
  stockFilter = false,
  categoryFilter = false,
  renderModalSummary,
  notify,
}) {
  const [rows, setRows] = useState([]);
  const [options, setOptions] = useState({});
  const [search, setSearch] = useState('');
  const [stockMode, setStockMode] = useState('all'); // 'all' | 'ok' | 'low' | 'out'
  const [catFilter, setCatFilter] = useState('');
  const [sort, setSort] = useState({ key: null, dir: 'asc' });
  const [modal, setModal] = useState(null); // { mode: 'add' | 'edit', id?, data }
  const [confirmRow, setConfirmRow] = useState(null);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [loadError, setLoadError] = useState('');

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError('');
      const optionFields = fields.filter((f) => f.optionsFrom);
      const [listData, ...optData] = await Promise.all([
        api.get(endpoint),
        ...optionFields.map((f) => api.get(f.optionsFrom)),
      ]);
      setRows(listData);
      const opts = {};
      optionFields.forEach((f, idx) => {
        opts[f.name] = optData[idx];
      });
      setOptions(opts);
    } catch (e) {
      setLoadError(e.message);
      notify(e.message, 'error');
    } finally {
      setLoading(false);
    }
  }, [endpoint, fields, notify]);

  useEffect(() => {
    setSearch('');
    setStockMode('all');
    setCatFilter('');
    setSort({ key: null, dir: 'asc' });
    load();
  }, [load]);

  useEffect(() => {
    if (!modal && !confirmRow) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !saving && !deleting) {
        setModal(null);
        setConfirmRow(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modal, confirmRow, saving, deleting]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    const keys = searchKeys || columns.map((c) => c.key);

    const filtered = rows.filter((r) => {
      if (stockFilter) {
        if (stockMode === 'out' && r.stock_qty !== 0) return false;
        if (stockMode === 'low' && (r.stock_qty === 0 || r.stock_qty > r.reorder_level)) return false;
        if (stockMode === 'ok' && r.stock_qty <= r.reorder_level) return false;
      }
      if (categoryFilter && catFilter && String(r.category_id) !== String(catFilter)) {
        return false;
      }
      if (!q) return true;
      return keys.some((k) => String(r[k] ?? '').toLowerCase().includes(q));
    });

    if (!sort.key) return filtered;
    const col = columns.find((c) => c.key === sort.key);
    const mult = sort.dir === 'asc' ? 1 : -1;
    return [...filtered].sort((a, b) => {
      const av = a[sort.key];
      const bv = b[sort.key];
      if (av == null && bv == null) return 0;
      if (av == null) return 1;
      if (bv == null) return -1;
      if (col?.sortType === 'number') return (Number(av) - Number(bv)) * mult;
      if (col?.sortType === 'date') return (new Date(av).getTime() - new Date(bv).getTime()) * mult;
      const an = Number(av);
      const bn = Number(bv);
      if (av !== '' && bv !== '' && Number.isFinite(an) && Number.isFinite(bn)) {
        return (an - bn) * mult;
      }
      return String(av).localeCompare(String(bv)) * mult;
    });
  }, [rows, search, searchKeys, columns, stockFilter, stockMode, categoryFilter, catFilter, sort]);

  const toggleSort = (key) => {
    setSort((s) => (s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' }));
  };

  const openAdd = () => {
    setErrors({});
    setModal({ mode: 'add', data: Object.fromEntries(fields.map((f) => [f.name, f.default ?? ''])) });
  };

  const openEdit = (row) => {
    setErrors({});
    setModal({ mode: 'edit', id: row[idKey], data: Object.fromEntries(fields.map((f) => [f.name, row[f.name] ?? ''])) });
  };

  const validate = (data, mode) => {
    const e = {};
    for (const f of fields) {
      if (mode === 'edit' && f.lockOnEdit) continue;
      const v = String(data[f.name] ?? '').trim();
      if (!v) {
        if (f.required) e[f.name] = `${f.label} is required`;
        continue;
      }
      if (f.type === 'number') {
        const n = Number(v);
        if (!Number.isFinite(n)) e[f.name] = 'Enter a valid number';
        else if (f.int && !Number.isInteger(n)) e[f.name] = 'Enter a whole number';
        else if (f.min !== undefined && n < f.min) e[f.name] = `Must be at least ${f.min}`;
        else if (f.max !== undefined && n > f.max) e[f.name] = `Must be at most ${f.max}`;
      }
      if (f.pattern && !f.pattern.test(v)) e[f.name] = f.patternMessage;
    }
    return e;
  };

  const save = async (ev) => {
    ev.preventDefault();
    if (saving) return;
    const e = validate(modal.data, modal.mode);
    setErrors(e);
    if (Object.keys(e).length) return;

    const payload = {};
    for (const f of fields) {
      if (modal.mode === 'edit' && f.lockOnEdit) continue;
      const v = modal.data[f.name];
      payload[f.name] = f.type === 'number' && v !== '' ? Number(v) : v;
    }

    try {
      setSaving(true);
      if (modal.mode === 'add') await api.post(endpoint, payload);
      else await api.put(`${endpoint}/${modal.id}`, payload);
      notify(modal.mode === 'add' ? `${singular} added` : `${singular} updated`);
      setModal(null);
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!confirmRow || deleting) return;
    try {
      setDeleting(true);
      await api.del(`${endpoint}/${confirmRow[idKey]}`);
      notify(`${singular} deleted`);
      setConfirmRow(null);
      load();
    } catch (err) {
      notify(err.message, 'error');
    } finally {
      setDeleting(false);
    }
  };

  const setField = (name, value) => {
    setModal((m) => ({ ...m, data: { ...m.data, [name]: value } }));
    setErrors((prev) => {
      if (!prev[name]) return prev;
      const next = { ...prev };
      delete next[name];
      return next;
    });
  };

  const stockCounts = useMemo(() => {
    if (!stockFilter) return null;
    let out = 0;
    let low = 0;
    let ok = 0;
    for (const r of rows) {
      if (r.stock_qty === 0) out += 1;
      else if (r.stock_qty <= r.reorder_level) low += 1;
      else ok += 1;
    }
    return { all: rows.length, ok, low, out };
  }, [rows, stockFilter]);

  return (
    <section className="page-section">
      <header className="page-head">
        <div>
          <h1>{title}</h1>
          {subtitle && <p className="page-sub">{subtitle}</p>}
        </div>
        <div className="tools">
          <div className="search-box">
            <svg className="search-icon" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="9" cy="9" r="5.5" />
              <path d="M13.5 13.5L17 17" strokeLinecap="round" />
            </svg>
            <input
              className="search"
              placeholder={`Search ${title.toLowerCase()}…`}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button
                type="button"
                className="search-clear"
                aria-label="Clear search"
                onClick={() => setSearch('')}
              >
                ×
              </button>
            )}
          </div>
          <button className="btn primary" onClick={openAdd}>
            + Add {singular.toLowerCase()}
          </button>
        </div>
      </header>

      {(stockFilter || categoryFilter) && (
        <div className="filter-bar">
          {stockFilter && stockCounts && (
            <div className="pills" role="group" aria-label="Filter by stock status">
              {[
                { key: 'all', label: `All (${stockCounts.all})` },
                { key: 'ok', label: `Healthy (${stockCounts.ok})` },
                { key: 'low', label: `Low stock (${stockCounts.low})` },
                { key: 'out', label: `Out of stock (${stockCounts.out})` },
              ].map((p) => (
                <button
                  key={p.key}
                  type="button"
                  className={`pill ${stockMode === p.key ? 'active' : ''}`}
                  onClick={() => setStockMode(p.key)}
                >
                  {p.label}
                </button>
              ))}
            </div>
          )}

          {categoryFilter && (
            <select
              className="cat-filter"
              aria-label="Filter by category"
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
            >
              <option value="">All categories</option>
              {(options.category_id || []).map((c) => (
                <option key={c.category_id} value={c.category_id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      )}

      <div className="table-card">
        <div className="table-meta">
          <span>
            {loading
              ? `Loading ${title.toLowerCase()}…`
              : `Showing ${shown.length} of ${rows.length} ${rows.length === 1 ? singular.toLowerCase() : title.toLowerCase()}`}
          </span>
          {(search || stockMode !== 'all' || catFilter) && (
            <button
              type="button"
              className="link-btn"
              onClick={() => {
                setSearch('');
                setStockMode('all');
                setCatFilter('');
              }}
            >
              Reset filters
            </button>
          )}
        </div>

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                {columns.map((c) => {
                  const isSorted = sort.key === c.key;
                  return (
                    <th key={c.key} className={c.align}>
                      <button
                        type="button"
                        className={`th-sort ${c.align === 'right' ? 'right' : ''} ${isSorted ? 'sorted' : ''}`}
                        onClick={() => toggleSort(c.key)}
                      >
                        <span>{c.label}</span>
                        <span className="sort-ind" aria-hidden="true">
                          {isSorted ? (sort.dir === 'asc' ? '▲' : '▼') : '⇅'}
                        </span>
                      </button>
                    </th>
                  );
                })}
                <th className="right">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading && (
                <tr>
                  <td colSpan={columns.length + 1} className="empty">
                    Loading {title.toLowerCase()}…
                  </td>
                </tr>
              )}
              {!loading && loadError && (
                <tr>
                  <td colSpan={columns.length + 1} className="empty" role="alert">
                    Could not load {title.toLowerCase()}: {loadError}
                    <div style={{ marginTop: 10 }}>
                      <button className="btn small" onClick={load}>Try again</button>
                    </div>
                  </td>
                </tr>
              )}
              {!loading && !loadError && shown.map((r) => (
                <tr key={r[idKey]}>
                  {columns.map((c) => (
                    <td key={c.key} className={`${c.align || ''} ${c.numeric ? 'num' : ''}`}>
                      {c.render ? c.render(r[c.key], r) : r[c.key] || '—'}
                    </td>
                  ))}
                  <td className="right actions">
                    <button className="btn small" onClick={() => openEdit(r)}>Edit</button>
                    <button className="btn small danger" onClick={() => setConfirmRow(r)}>Delete</button>
                  </td>
                </tr>
              ))}
              {!loading && !loadError && shown.length === 0 && (
                <tr>
                  <td colSpan={columns.length + 1} className="empty">
                    {rows.length === 0
                      ? `No ${title.toLowerCase()} yet. Use “Add ${singular.toLowerCase()}” to create the first one.`
                      : 'Nothing matches your current filters.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {modal && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !saving) setModal(null);
          }}
        >
          <form className="modal" onSubmit={save} noValidate>
            <div className="modal-head">
              <h2>{modal.mode === 'add' ? `Add ${singular.toLowerCase()}` : `Edit ${singular.toLowerCase()}`}</h2>
              <button
                type="button"
                className="icon-close"
                aria-label="Close dialog"
                disabled={saving}
                onClick={() => setModal(null)}
              >
                ×
              </button>
            </div>

            {fields.map((f) => {
              const locked = modal.mode === 'edit' && f.lockOnEdit;
              const val = modal.data[f.name];
              return (
                <label key={f.name} className="field">
                  <span>
                    {f.label}
                    {f.required && <em className="req"> *</em>}
                  </span>
                  {f.type === 'select' ? (
                    <select value={val} disabled={locked || saving} onChange={(e) => setField(f.name, e.target.value)}>
                      <option value="">{f.required ? 'Select…' : 'None'}</option>
                      {(options[f.name] || []).map((o) => {
                        const isDisabled =
                          modal.mode === 'add' && f.optionDisabled ? f.optionDisabled(o) : false;
                        return (
                          <option key={o[f.optionValue]} value={o[f.optionValue]} disabled={isDisabled}>
                            {f.optionLabel(o)}
                          </option>
                        );
                      })}
                    </select>
                  ) : f.type === 'textarea' ? (
                    <textarea
                      rows="3"
                      value={val}
                      disabled={saving}
                      placeholder={f.placeholder}
                      onChange={(e) => setField(f.name, e.target.value)}
                    />
                  ) : (
                    <input
                      type={f.type === 'number' ? 'number' : f.type || 'text'}
                      step={f.step}
                      min={f.min}
                      max={f.max}
                      value={val}
                      disabled={locked || saving}
                      placeholder={f.placeholder}
                      onChange={(e) => setField(f.name, e.target.value)}
                    />
                  )}
                  {errors[f.name] && <small className="err">{errors[f.name]}</small>}
                </label>
              );
            })}

            {renderModalSummary && renderModalSummary(modal, options)}

            <div className="modal-actions">
              <button type="button" className="btn" disabled={saving} onClick={() => setModal(null)}>
                Cancel
              </button>
              <button type="submit" className="btn primary" disabled={saving}>
                {saving
                  ? 'Saving…'
                  : modal.mode === 'add'
                    ? `Add ${singular.toLowerCase()}`
                    : 'Save changes'}
              </button>
            </div>
          </form>
        </div>
      )}

      {confirmRow && (
        <div
          className="overlay"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget && !deleting) setConfirmRow(null);
          }}
        >
          <div className="modal confirm-modal" role="alertdialog" aria-modal="true">
            <div className="modal-head">
              <h2>Delete {singular.toLowerCase()}?</h2>
              <button
                type="button"
                className="icon-close"
                aria-label="Close dialog"
                disabled={deleting}
                onClick={() => setConfirmRow(null)}
              >
                ×
              </button>
            </div>
            <p className="confirm-text">
              Are you sure you want to delete{' '}
              <strong>
                {confirmRow.name || confirmRow.product_name || `#${confirmRow[idKey]}`}
              </strong>
              ? This action cannot be undone.
            </p>
            <div className="modal-actions">
              <button type="button" className="btn" disabled={deleting} onClick={() => setConfirmRow(null)}>
                Cancel
              </button>
              <button type="button" className="btn danger-solid" disabled={deleting} onClick={confirmDelete}>
                {deleting ? 'Deleting…' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
