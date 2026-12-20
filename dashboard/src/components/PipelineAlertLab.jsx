import React, { useState } from 'react';
import { Play, RefreshCw, Bell, CheckCircle2, ShieldCheck, Code2, Send } from 'lucide-react';

export default function PipelineAlertLab({ snapshot, lang }) {
  const alerts = snapshot?.alerts_preview || [];
  const totalItems = snapshot?.items?.length || 12;

  const [runCount, setRunCount] = useState(1);
  const [activeStage, setActiveStage] = useState(4);
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [showRawJson, setShowRawJson] = useState(false);

  const selectedAlert = alerts[selectedIdx] || null;

  const stages = [
    { num: '01', th: 'Python ดึงข้อมูลสาธารณะ', en: 'Python Scrapes Public Web' },
    { num: '02', th: 'SQLite Upsert (0 แถวซ้ำ)', en: 'SQLite Upsert (0 Dupes)' },
    { num: '03', th: 'SHA-256 กันบอทส่งเบิ้ล', en: 'SHA-256 Alert Dedupe' },
    { num: '04', th: 'ส่งออก Excel + อัปเดตหน้าเว็บ', en: 'Export Excel + Sync UI' },
  ];

  const simulateRerun = () => {
    setActiveStage(1);
    setTimeout(() => setActiveStage(2), 260);
    setTimeout(() => setActiveStage(3), 520);
    setTimeout(() => {
      setActiveStage(4);
      setRunCount((c) => c + 1);
    }, 800);
  };

  const alertsTriggeredThisRun = runCount === 1 ? alerts.length : 0;
  const alertsBlockedThisRun = runCount === 1 ? 0 : alerts.length;

  return (
    <div className="space-y-6">
      {/* Interactive Idempotency & Rerun Simulator */}
      <div className="mn-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1 min-w-0">
            <span className="font-mono text-xs font-bold text-primary">SKU: FS-01 · DS-03 · IDEMPOTENCY PROOF</span>
            <h2 className="font-display text-lg sm:text-xl font-bold break-words">
              {lang === 'th'
                ? 'ทดสอบรัน Pipeline ซ้ำหลายรอบ (พิสูจน์ว่าข้อมูลไม่เบิ้ลและบอทไม่ส่งซ้ำ)'
                : 'Idempotency & Deduplication Drill (Re-run Same Scrape Safely)'}
            </h2>
            <p className="text-xs sm:text-sm mn-muted break-words">
              {lang === 'th'
                ? 'กดปุ่มด้านขวาเพื่อจำลองตั้ง Cron รันสคริปต์ซ้ำรอบที่ 2, 3, 4 — ดูจำนวนแถวใน DB และจำนวนแจ้งเตือนที่ถูกบล็อกไม่ให้สแปมลูกค้า'
                : 'Click below to simulate scheduled Cron reruns #2, #3, #4 and verify that SQLite row count stays exact while duplicate LINE alerts are blocked.'}
            </p>
          </div>

          <button
            type="button"
            onClick={simulateRerun}
            className="btn btn-sm btn-primary gap-1.5 shrink-0 self-start sm:self-center"
          >
            {runCount === 1 ? <Play className="h-3.5 w-3.5" /> : <RefreshCw className="h-3.5 w-3.5" />}
            <span>
              {lang === 'th' ? `จำลองรันซ้ำรอบที่ ${runCount + 1}` : `Simulate Cron Run #${runCount + 1}`}
            </span>
          </button>
        </div>

        {/* 4-Stage Progress Bar */}
        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {stages.map((st, idx) => {
            const reached = activeStage >= idx + 1;
            return (
              <div
                key={st.num}
                className={`rounded-xl border p-3 transition-colors ${
                  reached ? 'border-primary/60 bg-primary/10' : 'border-base-300 bg-base-100'
                }`}
              >
                <span className={`font-mono text-[11px] font-bold ${reached ? 'text-primary' : 'mn-muted'}`}>
                  STAGE {st.num}
                </span>
                <p className="mt-1 text-xs font-semibold leading-snug break-words">{st[lang]}</p>
              </div>
            );
          })}
        </div>

        {/* Live Telemetry Counters */}
        <div className="grid gap-3 grid-cols-1 sm:grid-cols-4 font-mono">
          <div className="rounded-xl border border-base-300 bg-base-100 p-3">
            <p className="text-[10px] mn-muted uppercase">Pipeline Run #</p>
            <p className="text-lg font-bold text-base-content">{runCount}x</p>
          </div>
          <div className="rounded-xl border border-base-300 bg-base-100 p-3">
            <p className="text-[10px] mn-muted uppercase">SQLite Rows (Unique)</p>
            <p className="text-lg font-bold text-primary">{totalItems} (0 Dupes)</p>
          </div>
          <div className="rounded-xl border border-base-300 bg-base-100 p-3">
            <p className="text-[10px] mn-muted uppercase">Alerts Sent This Run</p>
            <p className="text-lg font-bold text-secondary">{alertsTriggeredThisRun}</p>
          </div>
          <div className="rounded-xl border border-base-300 bg-base-100 p-3">
            <p className="text-[10px] mn-muted uppercase">Duplicate Spam Blocked</p>
            <p className="text-lg font-bold text-primary">{alertsBlockedThisRun}</p>
          </div>
        </div>
      </div>

      {/* Authentic LINE Flex Message + Telegram Preview */}
      {selectedAlert && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Alert Item Picker (4 cols) */}
          <div className="lg:col-span-4 mn-card rounded-2xl p-4 space-y-2.5">
            <p className="font-mono text-xs font-bold text-primary flex items-center gap-1.5">
              <Bell className="h-3.5 w-3.5" />
              <span>
                {lang === 'th' ? `เลือกรายการแจ้งเตือน (${alerts.length})` : `Detected Drop Alerts (${alerts.length})`}
              </span>
            </p>
            <div className="space-y-2">
              {alerts.map((al, idx) => (
                <button
                  key={al.sku}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`w-full rounded-xl border p-3 text-left transition-colors ${
                    idx === selectedIdx
                      ? 'border-primary bg-primary/10'
                      : 'border-base-300 bg-base-100 hover:bg-base-200/70'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-xs">
                    <span className="font-bold text-primary">SKU {al.sku}</span>
                    <span className="font-bold text-secondary">-{al.drop_pct}%</span>
                  </div>
                  <p className="mt-1 text-xs font-semibold leading-snug break-words">
                    {lang === 'th' ? al.title_th : al.title}
                  </p>
                  <p className="mt-0.5 font-mono text-[11px] mn-muted">
                    £{al.price.toFixed(2)} (was £{al.previous_price.toFixed(2)})
                  </p>
                </button>
              ))}
            </div>
          </div>

          {/* Visual LINE Flex Bubble + Telegram Card (8 cols) */}
          <div className="lg:col-span-8 mn-card rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-base-300 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-primary" />
                <span className="font-display text-sm sm:text-base font-bold">
                  {lang === 'th' ? 'ตัวอย่างการ์ดแจ้งเตือน LINE Flex & Telegram จริง' : 'Generated LINE Flex & Telegram Alert Preview'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowRawJson((v) => !v)}
                className="btn btn-xs btn-ghost border border-base-300 gap-1 font-mono"
              >
                <Code2 className="h-3.5 w-3.5 text-primary" />
                <span>{showRawJson ? 'Visual Card' : 'Inspect Flex JSON'}</span>
              </button>
            </div>

            {showRawJson ? (
              <pre className="rounded-xl border border-[#313740] bg-[#16191D] p-4 font-mono text-xs text-[#EDEFF2] overflow-x-auto leading-relaxed max-h-[360px]">
                {JSON.stringify(selectedAlert.line_flex, null, 2)}
              </pre>
            ) : (
              <div className="grid gap-4 md:grid-cols-2 items-start">
                {/* LINE Messaging API Flex Bubble Mock */}
                <div className="rounded-2xl overflow-hidden border border-base-300 bg-base-100 shadow-sm">
                  <div className="bg-[#16191D] px-4 py-3.5 space-y-0.5">
                    <p className="font-mono text-[10px] font-bold text-[#5CC4A9]">MEWNOOK · PRICE DROP ALERT</p>
                    <p className="font-display text-sm font-bold text-[#EDEFF2]">
                      SKU {selectedAlert.sku} (-{selectedAlert.drop_pct}%)
                    </p>
                  </div>
                  <div className="p-4 space-y-2.5">
                    <p className="font-bold text-sm leading-snug break-words">{selectedAlert.title_th}</p>
                    <p className="text-xs mn-muted break-words">{selectedAlert.title}</p>
                    <div className="flex items-baseline gap-2 pt-1 font-mono">
                      <span className="text-xl font-bold text-primary">
                        {selectedAlert.currency} {selectedAlert.price.toFixed(2)}
                      </span>
                      <span className="text-xs text-secondary line-through">
                        {selectedAlert.previous_price.toFixed(2)}
                      </span>
                    </div>
                    <div className="pt-2 border-t border-base-300 flex items-center justify-between font-mono text-[11px] text-primary">
                      <span className="inline-flex items-center gap-1">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>SHA-256 Dedupe Passed</span>
                      </span>
                      <span>LINE Flex</span>
                    </div>
                  </div>
                </div>

                {/* Telegram Bot Message Mock */}
                <div className="rounded-2xl border border-base-300 bg-base-100 p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs font-mono">
                    <span className="inline-flex items-center gap-1.5 font-bold text-accent">
                      <Send className="h-3.5 w-3.5" />
                      <span>Telegram Bot Message</span>
                    </span>
                    <span className="badge badge-xs badge-ghost font-mono">{selectedAlert.status}</span>
                  </div>
                  <pre className="whitespace-pre-wrap rounded-xl bg-base-200 border border-base-300 p-3 font-mono text-xs leading-relaxed">
                    {selectedAlert.telegram_text}
                  </pre>
                  <p className="text-[11px] mn-muted leading-relaxed">
                    {lang === 'th'
                      ? 'รองรับโหมด Dry-Run โดยค่าเริ่มต้น และส่งเข้า LINE OA / Telegram จริงได้ทันทีเมื่อใส่ Token ในไฟล์ .env'
                      : 'Runs in safe Dry-Run preview mode by default; switches to live LINE/Telegram delivery as soon as .env tokens are provided.'}
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
