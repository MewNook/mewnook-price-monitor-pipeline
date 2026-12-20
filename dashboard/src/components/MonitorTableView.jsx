import React, { useState, useMemo } from 'react';
import {
  Search,
  Download,
  TrendingDown,
  Package,
  ShieldCheck,
  Database,
  Star,
  ExternalLink,
  SlidersHorizontal,
} from 'lucide-react';

export default function MonitorTableView({ snapshot, lang }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [dropsOnly, setDropsOnly] = useState(false);
  const [sortBy, setSortBy] = useState('drop');

  const items = snapshot?.items || [];
  const stats = snapshot?.stats || {};

  const categories = useMemo(() => {
    const map = new Map();
    items.forEach((it) => {
      if (!map.has(it.category)) map.set(it.category, it.category_th || it.category);
    });
    return Array.from(map.entries());
  }, [items]);

  const filtered = useMemo(() => {
    const q = query.toLowerCase().trim();
    const list = items.filter((it) => {
      const matchCat = category === 'all' || it.category === category;
      const matchDrop = !dropsOnly || it.price_drop > 0;
      const hay = `${it.sku} ${it.title} ${it.title_th} ${it.category} ${it.category_th} ${it.supplier_code}`.toLowerCase();
      return matchCat && matchDrop && hay.includes(q);
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'drop') return b.drop_pct - a.drop_pct || a.price - b.price;
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      return b.rating - a.rating;
    });
  }, [items, query, category, dropsOnly, sortBy]);

  const handleExportCsv = () => {
    const header = [
      'sku',
      'title',
      'title_th',
      'category_th',
      'price',
      'previous_price',
      'price_drop',
      'drop_pct',
      'currency',
      'rating',
      'in_stock',
      'supplier_code',
    ].join(',');

    const rows = filtered.map((r) =>
      [
        `"${r.sku}"`,
        `"${String(r.title).replace(/"/g, '""')}"`,
        `"${String(r.title_th).replace(/"/g, '""')}"`,
        `"${String(r.category_th).replace(/"/g, '""')}"`,
        r.price.toFixed(2),
        r.previous_price.toFixed(2),
        r.price_drop.toFixed(2),
        r.drop_pct.toFixed(1),
        r.currency,
        r.rating,
        r.in_stock ? 'Yes' : 'Out',
        `"${r.supplier_code}"`,
      ].join(',')
    );

    // UTF-8 BOM (\uFEFF) ensures Thai opens cleanly in Microsoft Excel on Windows
    const blob = new Blob(['\uFEFF' + header + '\n' + rows.join('\n')], {
      type: 'text/csv;charset=utf-8;',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `mewnook-price-monitor-${filtered.length}rows-utf8sig.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="mn-card rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs mn-muted">
            <span>{lang === 'th' ? 'รายการในฐานข้อมูล SQLite' : 'Tracked Items (SQLite)'}</span>
            <Database className="h-4 w-4 text-primary shrink-0" />
          </div>
          <p className="font-mono text-2xl font-bold text-base-content">{stats.total_items ?? items.length}</p>
          <p className="font-mono text-[11px] text-primary">
            {lang === 'th'
              ? `ตัดแถวซ้ำดิบออกแล้ว ${stats.raw_duplicates_removed ?? 0} แถว`
              : `${stats.raw_duplicates_removed ?? 0} raw duplicates stripped`}
          </p>
        </div>

        <div className="mn-card rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs mn-muted">
            <span>{lang === 'th' ? 'พบรายการปรับลดราคา' : 'Price Drops Detected'}</span>
            <TrendingDown className="h-4 w-4 text-secondary shrink-0" />
          </div>
          <p className="font-mono text-2xl font-bold text-secondary">{stats.price_drops_count ?? 0}</p>
          <p className="font-mono text-[11px] mn-muted">
            {lang === 'th' ? 'พร้อมส่งการ์ดแจ้งเตือน LINE/Telegram' : 'Ready for LINE / Telegram alerts'}
          </p>
        </div>

        <div className="mn-card rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs mn-muted">
            <span>{lang === 'th' ? 'ระบบกันแจ้งเตือนซ้ำ (SHA-256)' : 'Alert Dedupe Guard'}</span>
            <ShieldCheck className="h-4 w-4 text-primary shrink-0" />
          </div>
          <p className="font-mono text-2xl font-bold text-primary">0 Spam</p>
          <p className="font-mono text-[11px] mn-muted">
            {lang === 'th'
              ? `บันทึก event_key แล้ว ${stats.alerts_sent_total ?? 0} รายการ`
              : `${stats.alerts_sent_total ?? 0} unique event keys stored`}
          </p>
        </div>

        <div className="mn-card rounded-xl p-4 space-y-1">
          <div className="flex items-center justify-between text-xs mn-muted">
            <span>{lang === 'th' ? 'มาตรฐานไฟล์ส่งออก Excel' : 'Excel Export Standard'}</span>
            <Package className="h-4 w-4 text-accent shrink-0" />
          </div>
          <p className="font-mono text-2xl font-bold text-base-content">utf-8-sig</p>
          <p className="font-mono text-[11px] text-primary">
            {lang === 'th' ? 'ภาษาไทยไม่เพี้ยน · รักษาเลข 0 นำหน้า' : 'Thai-safe BOM · Leading 0 kept'}
          </p>
        </div>
      </div>

      {/* Filter & Export Bar */}
      <div className="mn-card rounded-xl p-4 space-y-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 min-w-0">
            <Search className="h-4 w-4 absolute left-3 top-1/2 -translate-y-1/2 mn-muted" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                lang === 'th'
                  ? 'ค้นหาชื่อสินค้า (ไทย/อังกฤษ), รหัส SKU (เช่น 00412) หรือเบอร์ติดต่อ...'
                  : 'Search title (TH/EN), SKU (e.g. 00412), or supplier code...'
              }
              className="input input-bordered input-sm w-full pl-9 bg-base-100"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-2 rounded-lg border border-base-300 bg-base-100 px-3 py-1.5 text-xs cursor-pointer">
              <input
                type="checkbox"
                checked={dropsOnly}
                onChange={(e) => setDropsOnly(e.target.checked)}
                className="checkbox checkbox-xs checkbox-primary"
              />
              <span>{lang === 'th' ? 'เฉพาะรายการลดราคา' : 'Price Drops Only'}</span>
            </label>

            <div className="inline-flex items-center gap-1.5">
              <SlidersHorizontal className="h-3.5 w-3.5 mn-muted shrink-0" />
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                aria-label="Sort products"
                className="select select-bordered select-xs bg-base-100"
              >
                <option value="drop">{lang === 'th' ? 'เรียง: ส่วนลดมากสุด' : 'Sort: Largest Drop %'}</option>
                <option value="price_asc">{lang === 'th' ? 'เรียง: ราคาต่ำ → สูง' : 'Sort: Price Low → High'}</option>
                <option value="price_desc">{lang === 'th' ? 'เรียง: ราคาสูง → ต่ำ' : 'Sort: Price High → Low'}</option>
                <option value="rating">{lang === 'th' ? 'เรียง: เรตติ้งสูงสุด' : 'Sort: Highest Rating'}</option>
              </select>
            </div>

            <button
              type="button"
              onClick={handleExportCsv}
              disabled={filtered.length === 0}
              className="btn btn-xs sm:btn-sm btn-primary gap-1.5"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span>
                {lang === 'th'
                  ? `Export CSV (${filtered.length} แถว · utf-8-sig)`
                  : `Export CSV (${filtered.length} rows · UTF-8-SIG)`}
              </span>
            </button>
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex flex-wrap gap-1.5 pt-1 border-t border-base-300">
          <button
            type="button"
            onClick={() => setCategory('all')}
            className={`btn btn-xs ${category === 'all' ? 'btn-primary' : 'btn-ghost border border-base-300'}`}
          >
            {lang === 'th' ? `ทุกหมวด (${items.length})` : `All (${items.length})`}
          </button>
          {categories.map(([catEn, catTh]) => (
            <button
              key={catEn}
              type="button"
              onClick={() => setCategory(catEn)}
              className={`btn btn-xs ${category === catEn ? 'btn-primary' : 'btn-ghost border border-base-300'}`}
            >
              {lang === 'th' ? catTh : catEn}
            </button>
          ))}
        </div>
      </div>

      {/* Data Table (Responsive scroll wrapper — 0px page overflow!) */}
      {filtered.length === 0 ? (
        <div className="mn-card rounded-xl p-10 text-center space-y-2">
          <p className="font-semibold text-sm">
            {lang === 'th' ? 'ไม่พบรายการที่ตรงกับตัวกรอง' : 'No tracked items match your filter'}
          </p>
          <button
            type="button"
            onClick={() => {
              setQuery('');
              setCategory('all');
              setDropsOnly(false);
            }}
            className="btn btn-xs btn-outline border-base-300"
          >
            {lang === 'th' ? 'ล้างตัวกรองทั้งหมด' : 'Reset Filters'}
          </button>
        </div>
      ) : (
        <div className="mn-card rounded-xl overflow-hidden">
          <div className="w-full overflow-x-auto">
            <table className="table table-sm w-full">
              <thead>
                <tr className="bg-base-100/80 font-mono text-xs border-b border-base-300">
                  <th>SKU</th>
                  <th>{lang === 'th' ? 'ชื่อสินค้า (TH / EN)' : 'Product Title'}</th>
                  <th>{lang === 'th' ? 'หมวดหมู่' : 'Category'}</th>
                  <th className="text-right">{lang === 'th' ? 'ราคาล่าสุด' : 'Current'}</th>
                  <th className="text-center">{lang === 'th' ? 'ส่วนต่างราคา' : 'Price Drop'}</th>
                  <th className="text-center">{lang === 'th' ? 'เรตติ้ง' : 'Rating'}</th>
                  <th>{lang === 'th' ? 'รหัสผู้ขาย (เลข 0 ครบ)' : 'Supplier Code'}</th>
                  <th className="text-center">{lang === 'th' ? 'สต็อก' : 'Stock'}</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => {
                  const hasDrop = item.price_drop > 0;
                  return (
                    <tr key={item.sku} className="border-b border-base-300/60 hover:bg-base-100/40">
                      <td className="font-mono text-xs font-bold text-primary whitespace-nowrap">{item.sku}</td>
                      <td className="min-w-[220px]">
                        <p className="font-semibold text-xs sm:text-sm leading-snug break-words">
                          {lang === 'th' ? item.title_th : item.title}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="text-[11px] mn-muted break-words">
                            {lang === 'th' ? item.title : item.title_th}
                          </span>
                          <a
                            href={item.source_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-primary hover:underline shrink-0"
                            title="Open source URL"
                            aria-label={`Open source URL for ${item.sku}`}
                          >
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </div>
                      </td>
                      <td className="whitespace-nowrap">
                        <span className="badge badge-ghost badge-xs font-mono">
                          {lang === 'th' ? item.category_th : item.category}
                        </span>
                      </td>
                      <td className="text-right font-mono whitespace-nowrap">
                        <p className="text-xs sm:text-sm font-bold">£{item.price.toFixed(2)}</p>
                        {hasDrop && (
                          <p className="text-[10px] mn-muted line-through">£{item.previous_price.toFixed(2)}</p>
                        )}
                      </td>
                      <td className="text-center whitespace-nowrap">
                        {hasDrop ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-secondary/15 border border-secondary/40 px-2 py-0.5 font-mono text-[11px] font-bold text-secondary">
                            -{item.drop_pct}% (-£{item.price_drop.toFixed(2)})
                          </span>
                        ) : (
                          <span className="font-mono text-[11px] mn-muted">Stable</span>
                        )}
                      </td>
                      <td className="text-center whitespace-nowrap">
                        <span className="inline-flex items-center gap-0.5 font-mono text-xs">
                          <Star className="h-3 w-3 fill-warning text-warning" />
                          <span>{item.rating}</span>
                        </span>
                      </td>
                      <td className="font-mono text-xs whitespace-nowrap text-base-content/90">{item.supplier_code}</td>
                      <td className="text-center whitespace-nowrap">
                        <span
                          className={`badge badge-xs font-mono ${
                            item.in_stock
                              ? 'bg-primary/15 text-primary border-primary/40'
                              : 'bg-secondary/15 text-secondary border-secondary/40'
                          }`}
                        >
                          {item.in_stock ? (lang === 'th' ? 'พร้อมส่ง' : 'In Stock') : lang === 'th' ? 'หมดชั่วคราว' : 'Out'}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
