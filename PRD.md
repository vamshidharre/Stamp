# Product Requirements Document (PRD): VergabeGuard (Demo MVP)

**Product Type:** GovTech Decision-Support Web Application (Rapid Demo MVP)

**Target Market:** German Public Sector Construction Authorities (*Bauämter / Vergabestellen*)

**Primary Goal:** Build a clickable, end-to-end demonstrable MVP within 1–2 days (assisted by a coding agent) that detects tender gaps, flags speculative low-ball construction bids, and generates legally grounded clarification letters.

---

## 1. Executive Summary & Problem Statement

Public construction projects in Germany frequently suffer from severe cost overruns driven by supplementary claims (*Nachträge*). While German procurement law does **not** force authorities to accept the cheapest bid—it requires awarding the *most economical* bid (§ 127 GWB / § 16d VOB/A) and mandates price verification when a bid is abnormally low (*Aufgreifschwelle*)—municipal procurement officers face two operational bottlenecks:

1. **Incomplete Bills of Quantities (*Leistungsverzeichnisse* / LVs):** Understaffed agencies publish tenders missing critical risk items (e.g., hazardous waste/asbestos remediation for 1970s buildings), creating loopholes contractors exploit.
2. **Evidence & Time Pressure:** Officers lack automated tools to benchmark incoming bids against historical norms or detect speculative pricing (*Spekulationspreise* / unbalanced bidding) within tight award deadlines.

**Solution:** A lightweight web tool that ingests standard German **GAEB XML** tender files (`.X83`) and bidder submissions (`.X84`), applies **Reference Class Forecasting (RCF)** and **speculative-bidding heuristics**, and outputs an audit-ready clarification request under **§ 15 VOB/A**.

---

## 2. Target Users & Core Demo Journey

**Primary Persona:** Municipal Procurement Officer / Construction Project Manager (*Vergabestelle / Hochbauamt*).

**3-Minute Pitch Flow:**

1. **Upload Tender (`.X83`) + Metadata:** User drags in a demolition tender for a 1972 school building. The app immediately flags missing hazardous-material line items (Asbestos / TRGS 519) and estimates the resulting claim risk.
2. **Upload 4 Bids (`.X84`):** User drops four bidder files. The dashboard renders an RCF benchmark band, highlights an abnormally low bidder ("Billig-Abriss24") crossing the 20% threshold, and pinpoints specific line items showing penny-bidding and markup-shifting.
3. **Generate Audit Letter:** User clicks one button to export a formal **§ 15 VOB/A Clarification Request** citing the exact item numbers (*Ordnungszahlen*) requiring cost-breakdown proof (*Urkalkulation*).

---

## 3. Functional Requirements

### Module 1: Pre-Tender Gap Scanner (`.X83` Analysis)

* **FR-1.1 File Ingestion:** Accept `.X83` (GAEB DA XML 3.2/3.3) files via drag-and-drop. Provide a "Load Demo Scenario" button for instant pitching.
* **FR-1.2 Project Context Input:** Capture 4 lightweight metadata fields:
* Building Type (e.g., School, Office, Residential, Infrastructure)
* Construction Year (e.g., `1972`)
* Trade / Lot (*Gewerk*, e.g., Demolition / *Abbruch*, Roofing, Shell Construction)
* Gross Volume / Reference Quantity (e.g., `12,000 m³` *umbauter Raum*)


* **FR-1.3 Reference Class Risk Check:** Match project metadata against a rule/heuristic table (optionally augmented by an LLM pass over line-item descriptions) to detect missing high-risk positions.
* *Example Rule:* If `Trade == Demolition` AND `Year between 1955 and 1993`, verify presence of keywords/positions for `Asbest`, `TRGS 519`, `KMF`, `Schadstoffkataster`, and `Sonderabfall`.


* **FR-1.4 Risk Output:** Display red/amber warning cards showing missing mandatory/recommended items and an estimated supplementary claim exposure range (e.g., `+35% to +60%`).

### Module 2: Bid Filter & Anomaly Detection (`.X84` Analysis)

* **FR-2.1 Multi-Bid Ingestion:** Accept 2 to 10 `.X84` files corresponding to the uploaded `.X83` structure. Match line items by item ID / *Ordnungszahl* (`RNoPart`).
* **FR-2.2 Reference Class Forecasting (RCF) Macro-Check:**
* Calculate each bidder's total price and normalized unit metric (e.g., `EUR / m³`).
* Compare against static Reference Class benchmark percentiles (P10, Median/P50, P90) derived from DIN 276 / BKI-style reference ranges.
* Flag any bid below the P10 threshold as **High Underpricing Risk**.


* **FR-2.3 Statutory Threshold Alert (*Aufgreifschwelle*):**
* Automatically calculate the percentage gap between the lowest bidder (#1) and the second-lowest bidder (#2), as well as the gap to the median bid.
* **Amber Alert:** Gap between 10% and 20%.
* **Red Alert:** Gap above 20% (triggers mandatory clarification under VOB/A).


* **FR-2.4 Speculative Pricing Heuristics (Micro-Check):** Flag individual line items per bidder using two core heuristics:
* **Penny-Bidding / Dumping:** Unit price (`UP`) is less than or equal to 1.00 EUR (or below 25% of the bidder median) on high-quantity or lump-sum items.
* **Unbalanced / Speculative Markup (*Mischkalkulation*):** Unit price (`UP`) exceeds 200% of the bidder median on claim-prone positions (e.g., disposal by tonnage, hazardous waste, hourly labor rates / *Stundenlohnarbeiten*).


* **FR-2.5 Visual Comparison (*Preisspiegel*):**
* **Macro Chart:** Horizontal bar or scatter plot displaying all bids against the RCF safe corridor (P10–P90).
* **Line-Item Table:** Expandable *Preisspiegel* highlighting flagged cells in red (speculative markup) and orange (dumping/penny-bid), with a filter toggle for "Show Anomalies Only."



### Module 3: 1-Click § 15 VOB/A Clarification Generator

* **FR-3.1 Automated Letter Drafting:** Generate a formal, German-language procurement clarification letter (*Aufklärungsschreiben gemäß § 15 VOB/A i. V. m. § 16d EU Abs. 1 VOB/A*) for any selected flagged bidder.
* **FR-3.2 Dynamic Evidence Injection:** Automatically populate:
* Project title, bidder name, total bid sum, and percentage gap to Bid #2.
* A structured table of all flagged item numbers (*Ordnungszahlen*), descriptions, bidder unit prices, and deviation from the market median.
* Standard legal demand for submission of the original cost calculation (*Urkalkulation*) within a configurable deadline (default: 5 working days).


* **FR-3.3 Export:** Allow instant copy-to-clipboard and download as `.pdf` or `.docx` (or clean print-to-PDF view for MVP speed).

---

## 4. Technical Architecture & Data Specifications

### Recommended MVP Stack

* **Option A (Fastest SaaS Look):** Next.js (App Router) + TypeScript + Tailwind CSS + Recharts + `fast-xml-parser`.
* **Option B (Fastest Data-Science Prototype):** Python + Streamlit + Plotly + `lxml` + `reportlab` / `python-docx`.
* **LLM Integration (Optional for MVP):** Single API call (e.g., Gemini / OpenAI) for semantic LV gap-checking and polishing the § 15 VOB/A letter; deterministic fallback rules must work offline so the live demo never fails.

### GAEB DA XML Parsing Scope

Support standard GAEB DA XML (v3.2 / v3.3) structure:

* Project metadata: `<PrjInfo>`, `<NamePrj>`
* Bill of Quantities hierarchy: `<BoQ>` -> `<BoQBody>` -> `<BoQCtgy>` -> `<Itemlist>` -> `<Item>`
* Required item fields:
* `RNoPart` (Item Number / *Ordnungszahl*)
* `<Qty>` (Quantity) and `<QU>` (Unit, e.g., `m3`, `t`, `psch`, `Std`)
* `<OutlineText>` / `<CompleteText>` (Short and long item description)
* `<UP>` (Unit Price — present in `.X84` only)
* `<IT>` (Item Total = Qty × UP — present in `.X84` only)



### Synthetic Demo Dataset (Must Be Bundled in Repo)

Include a generator script (`/scripts/generate_demo_data.py` or `.ts`) that outputs a complete, valid GAEB test pack:

1. **`demo_schule_1972.X83`:** ~40 realistic demolition line items (site setup, interior strip-out, concrete demolition, disposal, hourly labor), intentionally omitting asbestos/hazardous waste remediation.
2. **4 Corresponding `.X84` Bidder Files:**
* `bieter_A_solide.X84`: Market baseline (±5% noise).
* `bieter_B_mittelstand.X84`: Slightly higher (+4% to +10%).
* `bieter_C_premium.X84`: High outlier (+22% to +28%).
* `bieter_D_billig_abriss24.X84`: **The Trap Bidder.** Total sum ~23% below Bieter A. Site setup and lump-sum items priced at 0.01 EUR–1.00 EUR, while tonnage-based contaminated waste disposal and hourly labor rates are inflated by 3.5×.



### Reference Class Benchmark Schema (Static JSON)

```json
{
  "reference_classes": [
    {
      "id": "demolition_public_1955_1993",
      "label": "Abbruch / Rückbau (Öffentliches Gebäude, Baujahr 1955–1993)",
      "unit": "EUR/m3",
      "benchmarks": { "p10": 24.0, "median": 34.5, "p90": 48.0 },
      "mandatory_checks": [
        {
          "risk_name": "Schadstoffkataster & Asbestsanierung (TRGS 519)",
          "keywords": ["asbest", "trgs 519", "schadstoff", "faserzement"],
          "estimated_claim_impact": "+35% bis +60%"
        },
        {
          "risk_name": "KMF-Entsorgung (Künstliche Mineralfasern)",
          "keywords": ["kmf", "trgs 521", "mineralwolle"],
          "estimated_claim_impact": "+10% bis +20%"
        }
      ]
    }
  ]
}

```

---

## 5. UI / UX Layout Requirements

* **Clean GovTech Aesthetic:** High-contrast, authoritative light theme (slate/navy/white) with semantic status badges (Green = Plausible, Amber = Review Recommended, Red = Critical Risk).
* **4-Step Linear Workspace (Tabs or Stepper):**
1. **Setup & Upload:** Drag-and-drop zones for `.X83` and `.X84`, plus a prominent **"Load 1972 School Demolition Demo"** button.
2. **Tender Health (LV-Check):** Summary score + red warning cards for missing positions.
3. **Bid Analysis (*Preisspiegel* & RCF):** Top KPI strip (Lowest Bid, Gap to #2, Flagged Positions Count), RCF benchmark chart, and filterable anomaly table.
4. **Clarification Letter (§ 15 VOB/A):** Live editable document preview + PDF/Word download button.



---

## 6. Out of Scope (MVP Guardrails)

To keep build time strictly within 1–2 days, explicitly exclude:

* User authentication, multi-tenancy, or persistent database storage (in-memory / browser state is sufficient).
* Legacy binary/ASCII GAEB formats (GAEB 90, GAEB 2000 `.D83`/`.P83`) — support **GAEB DA XML (`.X83`/`.X84`) only**.
* Live API integrations with e-procurement portals (eVergabe, DTVP, TED) or AVA software (Orca, Rib iTWO).
* Automated email dispatch to bidders.

---

## 7. Acceptance Criteria (Definition of Done)

* [ ] Clicking **"Load Demo Scenario"** populates all views without requiring manual file uploads.
* [ ] Uploading custom valid `.X83` and `.X84` files parses without crashing and recalculates all metrics dynamically.
* [ ] The LV-Check reliably flags missing asbestos/KMF items for pre-1993 demolition projects.
* [ ] The Bid Filter automatically flags `bieter_D_billig_abriss24.X84` for crossing the 20% *Aufgreifschwelle*, falling below the RCF P10 line, and highlights at least 3 specific penny-bid / speculative-markup line items.
* [ ] The § 15 VOB/A letter contains the exact flagged *Ordnungszahlen* and exports cleanly as a readable document.