import React, { useState, useEffect } from 'react';
import { Sun, Moon, Globe, Table2, Activity, FileSpreadsheet, CheckCircle2, AlertTriangle } from 'lucide-react';
import BrandMark from './components/BrandMark';
import MonitorTableView from './components/MonitorTableView';
import PipelineAlertLab from './components/PipelineAlertLab';
import DataCleaningProof from './components/DataCleaningProof';

export default function App() {
  const [tab, setTab] = useState('monitor'); // 'monitor' | 'pipeline' | 'cleaning'
  const [lang, setLang] = useState('th');
  const [theme, setTheme] = useState('mewnook-dark');
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('lang', lang);
  }, [lang]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('./data/monitor_snapshot.json')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (active) {
          setSnapshot(data);
          setError('');
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message || 'Failed to load pipeline snapshot');
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const tabs = [
    { id: 'monitor', icon: Table2, th: '1. แดชบอร์ดราคา & Export CSV', en: '1. Live Monitor & CSV Export' },
    { id: 'pipeline', icon: Activity, th: '2. ทดสอบ Pipeline & การ์ด LINE', en: '2. Pipeline & LINE Flex Lab' },
    { id: 'cleaning', icon: FileSpreadsheet, th: '3. เทียบคลีนไฟล์ Excel/UTF-8', en: '3. Data Cleaning Proof' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-base-100 text-base-content">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 border-b border-base-300 bg-base-100/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandMark size={34} />
            <div className="leading-tight min-w-0">
              <p className="font-display text-sm sm:text-base font-bold truncate">
                Mewnook · Price &amp; Data Monitor Pipeline
              </p>
              <p className="font-mono text-[10px] mn-muted uppercase truncate">
                Proof Pack Repo 02 · Panel D, E &amp; F
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLang(lang === 'th' ? 'en' : 'th')}
              className="btn btn-xs btn-ghost border border-base-300 font-mono gap-1"
              aria-label="Switch Language"
            >
              <Globe className="h-3.5 w-3.5 text-primary" />
              <span>{lang.toUpperCase()}</span>
            </button>

            <button
              type="button"
              onClick={() => setTheme(theme === 'mewnook-dark' ? 'mewnook-light' : 'mewnook-dark')}
              className="btn btn-xs btn-ghost btn-square border border-base-300"
              aria-label="Toggle Theme"
            >
              {theme === 'mewnook-dark' ? (
                <Sun className="h-3.5 w-3.5 text-secondary" />
              ) : (
                <Moon className="h-3.5 w-3.5 text-primary" />
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-7 sm:px-6 space-y-6">
        {/* Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-2">
            {tabs.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`btn btn-xs sm:btn-sm gap-1.5 ${
                    active ? 'btn-primary' : 'btn-ghost border border-base-300'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{item[lang]}</span>
                </button>
              );
            })}
          </div>

          {snapshot?.generated_at && (
            <span className="font-mono text-[11px] mn-muted">
              Synced: {snapshot.generated_at}
            </span>
          )}
        </div>

        {/* Explicit Loading / Error / Data States (Mewnook Frontend Floor) */}
        {loading && (
          <div className="mn-card rounded-2xl p-10 text-center space-y-2">
            <span className="loading loading-spinner loading-md text-primary" />
            <p className="font-mono text-xs mn-muted">
              {lang === 'th' ? 'กำลังโหลดข้อมูลจาก Python Pipeline Snapshot...' : 'Loading snapshot from Python pipeline...'}
            </p>
          </div>
        )}

        {!loading && error && (
          <div className="rounded-2xl border border-secondary/50 bg-secondary/10 p-6 flex items-start gap-3">
            <AlertTriangle className="h-5 w-5 text-secondary shrink-0 mt-0.5" />
            <div className="space-y-1 text-sm">
              <p className="font-bold text-secondary">
                {lang === 'th' ? 'ไม่พบไฟล์ monitor_snapshot.json' : 'Unable to load monitor_snapshot.json'}
              </p>
              <p className="font-mono text-xs mn-muted">
                {error} — Run: python pipeline/run_pipeline.py --demo-offline
              </p>
            </div>
          </div>
        )}

        {!loading && !error && snapshot && (
          <>
            {tab === 'monitor' && <MonitorTableView snapshot={snapshot} lang={lang} />}
            {tab === 'pipeline' && <PipelineAlertLab snapshot={snapshot} lang={lang} />}
            {tab === 'cleaning' && <DataCleaningProof lang={lang} />}
          </>
        )}
      </main>

      {/* Footer */}
      <footer className="mt-12 border-t border-base-300 bg-base-200/60">
        <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs mn-muted">
          <span className="inline-flex items-center gap-1.5 font-mono">
            <CheckCircle2 className="h-3.5 w-3.5 text-primary shrink-0" />
            <span>Mewnook Pipeline Proof · Python + SQLite + utf-8-sig Excel + LINE Flex + React</span>
          </span>
          <span className="font-mono">Basic Local Docker Ready · Zero Secrets Committed</span>
        </div>
      </footer>
    </div>
  );
}
