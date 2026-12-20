<p align="center">
  <img src="./assets/02-price-monitor-pipeline.svg" alt="Mewnook Price &amp; Data Monitor Pipeline Architecture" width="800" />
</p>

<h1 align="center">Mewnook — Price &amp; Data Monitor Pipeline</h1>

<p align="center">
  <strong>Proof Pack Repo 02 (Panel D: Scraping &amp; Automation · Panel E: Connected Pipelines · Panel F: Local Docker &amp; Deploy)</strong><br/>
  Python (Requests / BeautifulSoup / pandas / openpyxl) · SQLite · LINE Flex &amp; Telegram Alerts · React + Tailwind + daisyUI · Basic Local Docker
</p>

<p align="center">
  <a href="#ภาษาไทย-th"><strong>อ่านคู่มือภาษาไทย (TH)</strong></a>
  &nbsp;&nbsp;|&nbsp;&nbsp;
  <a href="#english-en"><strong>Read English Guide (EN)</strong></a>
</p>

---

## ภาษาไทย (TH)

### 1. เรโปนี้คืออะไร และมีอะไรอยู่ข้างใน?

**`mewnook-price-monitor-pipeline`** คือโปรเจกต์ผลงานต้นแบบสาย **Data Scraping, Excel Cleaning, Automation และ Connected Pipeline** ของสตูดิโอ **`Mewnook`** ที่รันได้จริงครบทั้ง 4 ขั้นตอนในโปรเจกต์เดียว:

1. **ดึงข้อมูลเว็บสาธารณะอย่างสุภาพ (`pipeline/scraper.py`):** รองรับทั้งโหมดดึงจริงจากเว็บซ้อมสาธารณะถูกกฎหมาย (`https://books.toscrape.com/`) พร้อม Polite Delay และโหมด **`--demo-offline`** สำหรับทดสอบข้อมูล 2 ภาษาทันทีโดยไม่ต้องต่อเน็ต
2. **เก็บลงฐานข้อมูล SQLite แบบกันแถวซ้ำ 100% (`pipeline/storage.py`):** ใช้ `UNIQUE(sku)` + `ON CONFLICT(sku) DO UPDATE` และสร้างประวัติราคา (`price_history`) พร้อมตาราง **`sent_alerts`** ที่ใช้รหัสแฮช `SHA-256` ป้องกันบอทส่งแจ้งเตือนซ้ำ
3. **ส่งออกไฟล์ Excel / CSV ภาษาไทยไม่เพี้ยน (`pipeline/exporter.py`):** ส่งออกทั้ง `.csv` (`encoding="utf-8-sig"`) และ `.xlsx` ที่ล็อกฟอร์แมตคอลัมน์รหัสสินค้าและเบอร์ติดต่อเป็น Text (`@`) เพื่อรักษาเลข `0` นำหน้าไม่ให้หายบน Microsoft Excel
4. **ยิงการ์ดแจ้งเตือน LINE Flex / Telegram (`pipeline/notifier.py`) + แดชบอร์ด React (`dashboard/`):** มีโหมด Dry-Run ปลอดภัยโดยค่าเริ่มต้น และอัปเดตข้อมูลเข้าหน้าเว็บแดชบอร์ด React + daisyUI ให้ค้นหา กรอง และกด Export CSV จริงได้ทันที

### 2. เรโปนี้ครอบคลุมบริการหมวดไหนและรหัส SKU ใดบ้าง?

| หมวดบริการ | รหัส SKU ที่พิสูจน์ในเรโปนี้ | หลักฐานที่รันและตรวจได้จริงในโค้ด |
| :--- | :---: | :--- |
| **แผง D: Scraping & Automation** | `DS-01`, `DS-02` | สคริปต์ Python ดึงข้อมูลสาธารณะ ส่งออก `.xlsx` / `.csv` (`utf-8-sig`) พร้อมคู่มือรันและ `.env.example` |
| **แผง D: Scraping & Automation** | `DS-03`, `DS-04` | ระบบตรวจราคาเปลี่ยนแปลงและยิง LINE Messaging API (Flex Message) / Telegram พร้อมกลไกกันส่งซ้ำ (`SHA-256`) |
| **แผง D: Scraping & Automation** | `DS-05` | คลีนช่องว่าง, แปลงสกุลเงินเป็นตัวเลข, ตัดแถวซ้ำ และรักษาเลขศูนย์นำหน้า (`00412`, `081-234-5678`) |
| **แผง E: Connected Pipelines** | `FS-01` | เชื่อมครบเส้น `Scrape -> SQLite Dedupe -> LINE/Telegram Alert` รันซ้ำกี่รอบก็ไม่เบิ้ล |
| **แผง E: Connected Pipelines** | `FS-02` | หน้าเว็บแดชบอร์ด React + daisyUI ค้นหา กรองหมวด กรองรายการลดราคา และ Export CSV จริง |
| **แผง F: Deploy & Chores** | `OP-01`, `OP-02`, `OP-03` | `dashboard/` พร้อมขึ้น Vercel ทันที + `Dockerfile` & `docker-compose.yml` แบบ Basic Local สำหรับรันในเครื่อง |

### 3. วิธีลองกดเล่นบนหน้าแดชบอร์ด (Live Demo Walkthrough)

เมื่อเปิดหน้าเว็บแดชบอร์ด (`dashboard/`) จะมี **3 แท็บให้กดทดลองเล่นได้จริง**:

1. **แท็บ 1 — แดชบอร์ดราคา & Export CSV:**
   * ลองพิมพ์ค้นหาชื่อภาษาไทย/อังกฤษ หรือรหัส `00412`, กดติ๊ก **`เฉพาะรายการลดราคา`**, กดกรองหมวดหมู่และเปลี่ยนลำดับการเรียง
   * กดปุ่ม **`Export CSV (utf-8-sig)`** เพื่อดาวน์โหลดไฟล์ `.csv` ของจริงไปลองเปิดใน Microsoft Excel (ภาษาไทยไม่เพี้ยนและเลข `0` นำหน้าอยู่ครบ)
2. **แท็บ 2 — ทดสอบ Pipeline & การ์ด LINE:**
   * กดปุ่ม **`จำลองรันซ้ำรอบที่ 2, 3, 4`** เพื่อดูการทำงานของ Idempotent Upsert และตัวบล็อกแจ้งเตือนซ้ำ
   * คลิกเลือกรายการลดราคาทางซ้ายเพื่อดู **การ์ด LINE Flex Message**, **ข้อความ Telegram** และกด **`Inspect Flex JSON`** เพื่อดู Payload จริงที่ยิงเข้า LINE Messaging API
3. **แท็บ 3 — เทียบคลีนไฟล์ Excel/UTF-8:**
   * กดสลับระหว่างข้อมูลดิบที่พัง (`à¹à¸ªà¸‡à¹„à¸Ÿ`, เลข `0` หาย, แถวซ้ำ) กับผลลัพธ์หลังคลีน พร้อมปุ่มคัดลอกโค้ด Python

### 4. โครงสร้างตารางฐานข้อมูล SQLite (`pipeline/storage.py`)

*(เน้นโครงสร้างใช้งานจริงพร้อม Constraint และ Index — ไม่ใช้ภาพ ER Diagram)*

| ตาราง | คอลัมน์หลัก & ข้อจำกัด (Constraints) | หน้าที่ |
| :--- | :--- | :--- |
| `products` | `sku TEXT PRIMARY KEY`, `title`, `title_th`, `category`, `price CHECK (>=0)`, `previous_price`, `rating (1-5)`, `supplier_code`, `updated_at` + `idx_products_category_price` | เก็บสถานะล่าสุดของสินค้า (รันซ้ำใช้ `ON CONFLICT(sku) DO UPDATE`) |
| `price_history` | `id INTEGER PRIMARY KEY`, `sku FOREIGN KEY`, `price`, `recorded_at` + `idx_price_history_sku_time` | เก็บประวัติการเปลี่ยนแปลงราคาเฉพาะรอบที่ราคาเปลี่ยนจริง |
| `sent_alerts` | `event_key TEXT PRIMARY KEY (SHA-256)`, `sku FOREIGN KEY`, `price`, `channel`, `sent_at` | ล็อกไม่ให้บอทส่งแจ้งเตือนสินค้า+ราคาเดิมซ้ำหลายรอบ |

### 5. วิธีรันทดสอบจริงบนเครื่อง (Windows PowerShell)

#### ก) รันฝั่ง Python Pipeline & Automated Unit Tests
```powershell
# 1. สร้าง Virtual Environment และติดตั้งแพ็กเกจ
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r pipeline/requirements.txt

# 2. รันชุด Unit Test (ตรวจ SQLite Upsert, SHA-256 Dedupe, UTF-8-SIG BOM & เลข 0 ใน Excel)
python -m unittest discover -s tests -v

# 3. รัน Pipeline โหมดออฟไลน์ (สร้างไฟล์ Excel, CSV และอัปเดต JSON ให้แดชบอร์ด)
python pipeline/run_pipeline.py --demo-offline

# 4. ลองรันซ้ำรอบที่ 2 เพื่อดูระบบกันข้อมูลซ้ำและกันบอทส่งเบิ้ลทำงานจริง
python pipeline/run_pipeline.py --demo-offline

# 5. (เสริม) รันดึงข้อมูลจริงจากเว็บซ้อมสาธารณะ books.toscrape.com
python pipeline/run_pipeline.py --live --pages 2 --delay 1.0
```

#### ข) รันด้วย Basic Local Docker (1 คำสั่ง — สำหรับรันทดสอบในเครื่อง)
```powershell
docker compose up --build
```

#### ค) รันหน้าเว็บแดชบอร์ด React (และนำขึ้น Vercel)
```powershell
cd dashboard
npm install
npm run dev
npm run build
```
*(หากนำขึ้น **Vercel**: เลือก Repo นี้แล้วตั้งค่า **Root Directory** เป็น `dashboard` จากนั้นกด Deploy ได้เลย)*

---

## English (EN)

### 1. What Is Inside This Repository?

**`mewnook-price-monitor-pipeline`** is Proof Pack Repo 02 by **Mewnook (Web & Data Micro-Studio)**. It demonstrates a complete, runnable **Extract → Clean → Store (SQLite) → Deduplicated Alert → React Dashboard** pipeline engineered to production-grade hygiene:

1. **Polite Public Scraper (`pipeline/scraper.py`):** Scrapes the legal practice sandbox (`books.toscrape.com`) with configurable User-Agent, timeout, and request delay—or runs deterministically offline (`--demo-offline`) with a bilingual TH/EN catalog.
2. **Idempotent SQLite Storage (`pipeline/storage.py`):** Uses `ON CONFLICT(sku) DO UPDATE`, foreign keys, composite indexes, and a `SHA-256` `sent_alerts` ledger so scheduled reruns create **0 duplicate rows** and **0 duplicate bot alerts**.
3. **Excel-Safe Exports (`pipeline/exporter.py`):** Produces `utf-8-sig` (BOM) CSVs and styled `.xlsx` workbooks with explicit `@` Text cell formatting so Thai text never corrupts and leading zeros (`00412`, `081-234-5678`) stay intact.
4. **LINE Flex & Telegram Notifier (`pipeline/notifier.py`) + React Dashboard (`dashboard/`):** Safe dry-run previews by default, paired with a responsive React + Tailwind + daisyUI dashboard supporting live search, filters, and real `utf-8-sig` CSV export.

### 2. Services & SKUs Demonstrated

| Panel | Covered SKUs | Verified Proof in This Repo |
| :--- | :---: | :--- |
| **Panel D: Scraping & Auto** | `DS-01` – `DS-05` | Public scraper, Thai-safe Excel/CSV cleaning, leading-zero preservation, deduplicated LINE/Telegram alerts |
| **Panel E: Connected Pipelines** | `FS-01`, `FS-02` | Full `Scrape -> SQLite -> Alert -> React Dashboard` connected workflow |
| **Panel F: Deploy & Chores** | `OP-01` – `OP-03` | Vercel-ready React frontend (`dashboard/`) + Basic Local `Dockerfile` & `docker-compose.yml` |

### 3. Quickstart Commands

```bash
# 1. Run Python unit tests (verifies idempotent upsert, SHA-256 dedupe, UTF-8 BOM & XLSX '@' format)
pip install -r pipeline/requirements.txt
python -m unittest discover -s tests -v

# 2. Run the pipeline twice to observe zero duplicates & blocked repeat alerts
python pipeline/run_pipeline.py --demo-offline
python pipeline/run_pipeline.py --demo-offline

# 3. Or run via Basic Local Docker
docker compose up --build

# 4. Launch the React + daisyUI Dashboard (or deploy `dashboard/` directly to Vercel)
cd dashboard && npm install && npm run dev
```

### 4. Mewnook Engineering Quality Floor Checklist
- [x] Verified by automated unit tests (`tests/test_pipeline.py` — 4/4 tests passing)
- [x] Idempotent SQLite upsert (`0` duplicate rows on rerun) & `SHA-256` alert deduplication (`0` duplicate bot spam)
- [x] Thai-safe `utf-8-sig` CSV & explicit `@` Text formatted `.xlsx` preserving leading zeros
- [x] Zero secrets committed (`.env.example` + clean `.gitignore`) · Basic Local Docker ready (no Linux VPS ops)
