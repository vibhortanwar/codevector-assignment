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

  const [generateCount, setGenerateCount] = useState(10000);
  const [generating, setGenerating] = useState(false);
  const [generatorMessage, setGeneratorMessage] = useState(null);
  const activeTab = window.location.pathname === "/generate" ? "generator" : "catalog";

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

  const handleGenerate = async () => {
    if (generating || !generateCount || generateCount <= 0) return;
    setGenerating(true);
    setGeneratorMessage(null);

    try {
      const res = await fetch(`${API_BASE}/generate`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ count: generateCount }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to generate products");
      }

      setGeneratorMessage({
        type: "success",
        text: `Successfully generated ${data.count.toLocaleString()} products!`,
      });

      // Refetch categories list
      fetch(`${API_BASE}/categories`)
        .then((r) => r.json())
        .then(setCategories)
        .catch(() => { });

      // Refresh catalog data on current page in the background
      loadPage(pageIndex, category);
    } catch (err) {
      setGeneratorMessage({
        type: "error",
        text: err.message || "An unexpected error occurred",
      });
    } finally {
      setGenerating(false);
    }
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

      <style>{`
        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
      `}</style>

      {/* Tab navigation is removed. Access to Generator is on a dedicated route. */}

      {activeTab === "catalog" && (
        <div style={{ animation: 'fadeIn 0.2s ease-out' }}>
          <div className="controls-panel">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                <div className="search-box" style={{ maxWidth: '240px', width: '100%' }}>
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
                  <span className="stats-label">Page:</span>
                  <span className="stats-value">{pageIndex === 0 ? "Latest" : pageIndex + 1}</span>
                </div>
              </div>

              {/* Link button to open generator in a new tab */}
              <div>
                <a
                  href="/generate"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="action-btn"
                  style={{
                    textDecoration: 'none',
                    background: 'var(--accent-color)',
                    padding: '0.65rem 1.25rem',
                    fontSize: '0.9rem',
                    borderRadius: '6px',
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '0.5rem',
                    boxShadow: '0 2px 4px rgba(59, 130, 246, 0.2)',
                    transition: 'all 0.2s ease',
                    color: '#ffffff',
                    fontWeight: '600'
                  }}
                >
                  ⚡ Open Generator in New Tab
                </a>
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
                  {idx === 0 ? "Latest" : idx + 1}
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
      )}

      {activeTab === "generator" && (
        <div style={{
          background: 'var(--panel-bg)',
          border: '1px solid var(--border-color)',
          borderRadius: '12px',
          padding: '2.5rem',
          boxShadow: 'var(--shadow-sm)',
          maxWidth: '600px',
          margin: '2rem auto',
          animation: 'fadeIn 0.25s ease-out'
        }}>
          <div style={{ display: 'flex', justifyContent: 'flex-start', marginBottom: '1.5rem' }}>
            <a
              href="/"
              style={{
                fontSize: '0.9rem',
                fontWeight: '600',
                color: 'var(--accent-color)',
                textDecoration: 'none',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
            >
              ← Back to Catalog
            </a>
          </div>

          <div style={{ marginBottom: '1.5rem', textAlign: 'center' }}>
            <span style={{ fontSize: '3rem' }}>⚡</span>
            <h2 style={{ fontSize: '1.6rem', fontWeight: '700', marginTop: '0.5rem', color: 'var(--text-primary)' }}>Bulk Product Generator</h2>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.95rem', marginTop: '0.25rem' }}>
              Run the backend database seeding script dynamically with a custom product count.
            </p>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', marginTop: '2rem' }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <label style={{ fontSize: '0.9rem', fontWeight: '600', color: 'var(--text-secondary)' }}>
                Number of Products to Generate
              </label>
              <input
                type="number"
                min="1"
                max="500000"
                value={generateCount}
                onChange={(e) => setGenerateCount(Math.max(1, parseInt(e.target.value) || 0))}
                disabled={generating}
                style={{
                  width: '100%',
                  padding: '0.75rem 1rem',
                  border: '1px solid var(--border-color)',
                  borderRadius: '8px',
                  fontSize: '1rem',
                  fontWeight: '600',
                  color: 'var(--text-primary)',
                  boxSizing: 'border-box'
                }}
              />
              <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                Enter a count up to 500,000. Larger sets may take a few seconds to write to PostgreSQL.
              </span>
            </div>

            <button
              onClick={handleGenerate}
              disabled={generating || !generateCount}
              className="action-btn"
              style={{
                width: '100%',
                background: generating ? 'var(--text-muted)' : 'var(--success-color)',
                padding: '0.85rem',
                fontSize: '1rem',
                fontWeight: '700',
                borderRadius: '8px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.5rem',
                boxShadow: '0 4px 6px rgba(16, 185, 129, 0.2)',
                transition: 'all 0.2s ease',
                cursor: generating ? 'not-allowed' : 'pointer',
                border: 'none',
                color: '#fff'
              }}
            >
              {generating ? (
                <>
                  <span className="spinner" style={{
                    display: 'inline-block',
                    width: '16px',
                    height: '16px',
                    border: '3px solid #ffffff',
                    borderTop: '3px solid transparent',
                    borderRadius: '50%',
                    animation: 'spin 0.8s linear infinite'
                  }}></span>
                  Executing backend script.ts...
                </>
              ) : (
                <>⚡ Trigger script.ts</>
              )}
            </button>
          </div>

          {/* Message Banner */}
          {generatorMessage && (
            <div style={{
              marginTop: '1.5rem',
              padding: '1rem',
              borderRadius: '8px',
              fontSize: '0.92rem',
              fontWeight: '500',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: generatorMessage.type === 'success' ? '#ecfdf5' : '#fef2f2',
              border: `1px solid ${generatorMessage.type === 'success' ? '#a7f3d0' : '#fca5a5'}`,
              color: generatorMessage.type === 'success' ? '#065f46' : '#991b1b',
              animation: 'fadeIn 0.2s ease-out'
            }}>
              <span>{generatorMessage.text}</span>
              <button
                onClick={() => setGeneratorMessage(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: 'inherit',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  fontSize: '1.2rem',
                  padding: '0 0.25rem'
                }}
              >
                ×
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
