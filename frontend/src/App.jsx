import { useEffect, useRef, useState, useCallback } from "react";

const API_BASE = "/api";
const PAGE_SIZE = 50;

export default function ProductList() {
  const [items, setItems] = useState([]);
  const [categories, setCategories] = useState([]);
  const [category, setCategory] = useState("");
  const [pageIndex, setPageIndex] = useState(0); // 0-based page number
  const [hasMore, setHasMore] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const cursorStack = useRef([null]);
  const requestId = useRef(0);

  useEffect(() => {
    fetch(`${API_BASE}/categories`)
      .then((r) => r.json())
      .then(setCategories)
      .catch(() => { });
  }, []);

  const loadPage = useCallback(async (index, activeCategory) => {
    const myRequestId = ++requestId.current;
    setLoading(true);
    setError(null);

    const cursor = cursorStack.current[index] ?? null;
    const params = new URLSearchParams({ limit: String(PAGE_SIZE) });
    if (activeCategory) params.set("category", activeCategory);
    if (cursor) params.set("cursor", cursor);

    try {
      const res = await fetch(`${API_BASE}/products?${params.toString()}`);
      if (!res.ok) throw new Error("Request failed");
      const data = await res.json();

      if (myRequestId !== requestId.current) return;

      setItems(data.items);
      setHasMore(data.hasMore);

      // Record the cursor for the next page if not already recorded
      if (data.hasMore && cursorStack.current.length === index + 1) {
        cursorStack.current.push(data.nextCursor);
      }
    } catch (err) {
      if (myRequestId === requestId.current) {
        setError("Couldn't load products. Try again.");
      }
    } finally {
      if (myRequestId === requestId.current) setLoading(false);
    }
  }, []);

  // Category change: reset cursor history and go back to page 1
  useEffect(() => {
    cursorStack.current = [null];
    setPageIndex(0);
    loadPage(0, category);
  }, [category, loadPage]);

  const goNext = () => {
    if (!hasMore || loading) return;
    const next = pageIndex + 1;
    setPageIndex(next);
    loadPage(next, category);
  };

  const goPrev = () => {
    if (pageIndex === 0 || loading) return;
    const prev = pageIndex - 1;
    setPageIndex(prev);
    loadPage(prev, category);
  };

  return (
    <div className="app-container">
      <header className="app-header">
        <div className="logo-area">
          <span className="logo-icon">📦</span>
          <div>
            <h1>Product Inventory</h1>
            <div className="subtitle">Paginated with cursor-based API queries</div>
          </div>
        </div>
        <div className="stats-badge">
          <span className="stats-label">Items per page:</span>
          <span className="stats-value">{PAGE_SIZE}</span>
        </div>
      </header>

      <div className="controls-panel">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
          <div className="search-box" style={{ maxWidth: '300px', width: '100%' }}>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              style={{
                width: '100%',
                padding: '0.65rem 1rem',
                borderRadius: '6px',
                border: '1px solid var(--border-color)',
                background: '#ffffff',
                color: 'var(--text-primary)',
                fontFamily: 'inherit',
                fontSize: '0.95rem',
                cursor: 'pointer'
              }}
            >
              <option value="">All Categories</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <div className="stats-badge">
            <span className="stats-label">Current Page:</span>
            <span className="stats-value">{pageIndex + 1}</span>
          </div>
        </div>
      </div>

      <div className="products-list">
        <div className="list-header">
          <div className="col-id">ID</div>
          <div className="col-name">Name</div>
          <div className="col-category">Category</div>
          <div className="col-date">Date Added</div>
          <div className="col-price">Price</div>
        </div>

        {loading ? (
          <div className="skeletons-list">
            {[...Array(8)].map((_, i) => (
              <div key={i} className="skeleton-row">
                <div className="skeleton-line skeleton-col-id" />
                <div className="skeleton-line skeleton-col-name" />
                <div className="skeleton-line skeleton-col-category" />
                <div className="skeleton-line skeleton-col-date" />
                <div className="skeleton-line skeleton-col-price" />
              </div>
            ))}
          </div>
        ) : error ? (
          <div className="empty-state" style={{ color: 'var(--text-secondary)' }}>
            <div className="empty-icon">⚠️</div>
            <h3>Error Loading Products</h3>
            <p>{error}</p>
            <button onClick={() => loadPage(pageIndex, category)} className="action-btn" style={{ marginTop: '0.5rem' }}>
              Try Again
            </button>
          </div>
        ) : items.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">🔍</div>
            <h3>No Products Found</h3>
            <p>There are no products in this category.</p>
          </div>
        ) : (
          items.map((p) => (
            <div key={p.id} className="product-row">
              <div className="col-id product-id-cell">#{p.id}</div>
              <div className="col-name product-name-cell">{p.name}</div>
              <div className="col-category">
                <span className="category-tag">{p.category}</span>
              </div>
              <div className="col-date">
                {new Date(p.createdAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                  year: 'numeric'
                })}
              </div>
              <div className="col-price price-val">
                ₹{Number(p.price).toFixed(2)}
              </div>
            </div>
          ))
        )}
      </div>

      <div className="pagination-footer">
        <button
          onClick={goPrev}
          disabled={pageIndex === 0 || loading}
          className="pagination-btn"
        >
          ← Previous
        </button>

        <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', justifyContent: 'center' }}>
          {cursorStack.current.map((_, idx) => (
            <button
              key={idx}
              onClick={() => {
                setPageIndex(idx);
                loadPage(idx, category);
              }}
              style={{
                padding: '0.45rem 0.75rem',
                borderRadius: '6px',
                border: '1px solid',
                borderColor: idx === pageIndex ? 'var(--accent-color)' : 'var(--border-color)',
                background: idx === pageIndex ? 'var(--accent-color)' : '#ffffff',
                color: idx === pageIndex ? '#ffffff' : 'var(--text-secondary)',
                fontWeight: '600',
                fontSize: '0.85rem',
                cursor: 'pointer',
                transition: 'all 0.15s ease'
              }}
              disabled={loading}
            >
              {idx + 1}
            </button>
          ))}
        </div>

        <button
          onClick={goNext}
          disabled={!hasMore || loading}
          className="pagination-btn"
        >
          Next →
        </button>
      </div>
    </div>
  );
}
