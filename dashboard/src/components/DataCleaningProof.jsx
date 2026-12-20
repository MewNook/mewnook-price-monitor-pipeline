import React, { useState } from 'react';
import { Sparkles, Bug, CheckCircle2, Copy, Check } from 'lucide-react';

const PYTHON_SNIPPET = `# Mewnook Data Quality Floor — UTF-8-SIG CSV & Leading-Zero Safe XLSX
df["sku"] = df["sku"].astype(str).str.strip().str.zfill(5)
df = df.drop_duplicates(subset=["sku"], keep="last")

# 1. Windows Excel Thai-Safe CSV (with UTF-8 BOM)
df.to_csv("output/books_clean_utf8sig.csv", index=False, encoding="utf-8-sig")

# 2. Styled XLSX with explicit Text ('@') format so '00412' & '081-...' stay intact
for row in range(2, len(df) + 2):
    ws.cell(row=row, column=1).number_format = "@"   # SKU
    ws.cell(row=row, column=12).number_format = "@"  # Supplier Contact`;

export default function DataCleaningProof({ lang }) {
  const [cleaned, setCleaned] = useState(true);
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(PYTHON_SNIPPET);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  return (
    <div className="space-y-5">
      <div className="mn-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <span className="font-mono text-xs font-bold text-primary">SKU: DS-01 · DS-05 · EXCEL HYGIENE PROOF</span>
            <h2 className="font-display text-lg sm:text-xl font-bold">
              {lang === 'th'
                ? 'เทียบข้อมูลดิบก่อนคลีน vs ไฟล์พร้อมส่งลูกค้า (ภาษาไทยไม่เพี้ยน + เลข 0 ไม่หาย)'
                : 'Raw Scraped Mess vs. Mewnook Cleaned Deliverable (UTF-8-SIG & Leading Zeros)'}
            </h2>
          </div>

          <button
            type="button"
            onClick={() => setCleaned((c) => !c)}
            className={`btn btn-sm gap-1.5 shrink-0 self-start sm:self-center ${
              cleaned ? 'btn-outline border-secondary text-secondary' : 'btn-primary'
            }`}
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>
              {cleaned
                ? lang === 'th' ? 'สลับดูข้อมูลดิบตอนพัง' : 'Show Raw Messy Data'
                : lang === 'th' ? 'ดูผลลัพธ์หลัง Mewnook คลีน' : 'Show Mewnook Cleaned Output'}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-xs font-semibold border ${
              cleaned
                ? 'border-primary/50 bg-primary/15 text-primary'
                : 'border-secondary/50 bg-secondary/15 text-secondary'
            }`}
          >
            {cleaned ? <CheckCircle2 className="h-3.5 w-3.5" /> : <Bug className="h-3.5 w-3.5" />}
            <span>
              {cleaned
                ? 'CLEANED · utf-8-sig · 0 Duplicates · Leading 0 Kept'
                : 'RAW DIRTY FEED · Mojibake + Stripped Zeros + Duplicates'}
            </span>
          </span>
        </div>

        <div className="w-full overflow-x-auto rounded-xl border border-base-300 bg-base-100">
          <table className="table table-xs sm:table-sm font-mono">
            <thead>
              <tr className="bg-base-200/70">
                <th>SKU</th>
                <th>Title (Thai)</th>
                <th>Price</th>
                <th>Supplier Phone</th>
                <th>Status</th>
              </tr>
            </thead>
            {!cleaned ? (
              <tbody>
                <tr className="text-secondary">
                  <td>412 (0 lost!)</td>
                  <td>à¹à¸ªà¸‡à¹„à¸Ÿà¹ƒà¸•à¹‰à¸«à¸¥à¸±à¸‡à¸„à¸²</td>
                  <td>" £ 19.50 "</td>
                  <td>812345678 (0 lost!)</td>
                  <td>Messy Spaces</td>
                </tr>
                <tr className="text-secondary">
                  <td>412 (DUPE!)</td>
                  <td>à¹à¸ªà¸‡à¹„à¸Ÿà¹ƒà¸•à¹‰à¸«à¸¥à¸±à¸‡à¸„à¸²</td>
                  <td>19.50</td>
                  <td>081-234-5678</td>
                  <td>Duplicate Row ✗</td>
                </tr>
                <tr className="text-secondary">
                  <td>425 (0 lost!)</td>
                  <td>à¸„à¸¹à¹ˆà¸¡à¸·à¸­à¹€à¸•à¸£à¸µà¸¢à¸¡à¸„à¸§à¸²à¸¡à¸žà¸£à¹‰à¸­à¸¡</td>
                  <td>"£18.90"</td>
                  <td>8.41E+08 (Excel bug!)</td>
                  <td>Duplicate Row ✗</td>
                </tr>
              </tbody>
            ) : (
              <tbody>
                <tr>
                  <td className="text-primary font-bold">00412</td>
                  <td className="font-sans">แสงไฟใต้หลังคา (ฉบับสะสม)</td>
                  <td className="text-primary">19.50</td>
                  <td className="text-primary">081-234-5678</td>
                  <td><span className="badge badge-xs bg-primary/15 text-primary border-primary/40">Clean ✓</span></td>
                </tr>
                <tr>
                  <td className="text-primary font-bold">00425</td>
                  <td className="font-sans">คู่มือเตรียมความพร้อมสายงานเทค</td>
                  <td className="text-primary">18.90</td>
                  <td className="text-primary">084-110-2299</td>
                  <td><span className="badge badge-xs bg-primary/15 text-primary border-primary/40">Deduplicated ✓</span></td>
                </tr>
              </tbody>
            )}
          </table>
        </div>

        {/* Copyable Python Quality Snippet */}
        <div className="rounded-xl border border-[#313740] bg-[#16191D] overflow-hidden">
          <div className="flex items-center justify-between border-b border-[#313740] px-4 py-2 font-mono text-xs text-[#A4ADB8]">
            <span>pipeline/exporter.py (Verified by unit tests)</span>
            <button type="button" onClick={handleCopy} className="inline-flex items-center gap-1 text-[#5CC4A9] hover:underline">
              {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copied ? (lang === 'th' ? 'คัดลอกแล้ว' : 'Copied') : (lang === 'th' ? 'คัดลอกโค้ด' : 'Copy Code')}</span>
            </button>
          </div>
          <pre className="p-4 font-mono text-xs text-[#EDEFF2] overflow-x-auto leading-relaxed">{PYTHON_SNIPPET}</pre>
        </div>
      </div>
    </div>
  );
}
