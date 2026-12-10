"use client";

import { useEffect, useRef, useState } from "react";

import { type Decision, FlagList } from "@/components/FlagList";
import { LetterView } from "@/components/LetterView";
import { PriceTable } from "@/components/PriceTable";
import { RiskList } from "@/components/RiskList";
import { Summary } from "@/components/Summary";
import { api, type CaseView, type Explanation, type Health, type Letter, type Risk } from "@/lib/api";
import { bidderLetter } from "@/lib/format";

export default function Home() {
  const [health, setHealth] = useState<Health | null>(null);
  const [view, setView] = useState<CaseView | null>(null);
  const [risks, setRisks] = useState<Risk[] | null>(null);
  const [explanations, setExplanations] = useState<Explanation[] | null>(null);
  const [decisions, setDecisions] = useState<Record<string, Decision>>({});
  const [selected, setSelected] = useState<string | null>(null);
  const [letter, setLetter] = useState<Letter | null>(null);
  const [busy, setBusy] = useState(false);
  const [writing, setWriting] = useState(false);
  const currentCase = useRef<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tenderFile, setTenderFile] = useState<File | null>(null);
  const [bidFiles, setBidFiles] = useState<File[]>([]);

  useEffect(() => {
    api.health().then(setHealth, () => setHealth(null));
  }, []);

  const open = async (load: () => Promise<CaseView>) => {
    setBusy(true);
    setError(null);
    setView(null);
    setRisks(null);
    setExplanations(null);
    setDecisions({});
    setLetter(null);
    setSelected(null);
    currentCase.current = null;
    try {
      const loaded = await load();
      const caseId = loaded.case_id;
      currentCase.current = caseId;
      setView(loaded);
      const forThisCase =
        <T,>(apply: (value: T) => void) =>
        (value: T) => {
          if (currentCase.current === caseId) apply(value);
        };
      const showError = forThisCase((e: Error) => setError(e.message));
      api.risks(caseId).then(forThisCase(setRisks), showError);
      api.explanations(caseId).then(forThisCase(setExplanations), showError);
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const decide = (flagId: string, decision: Decision) => {
    setDecisions((current) => ({ ...current, [flagId]: decision }));
    setLetter(null);
  };

  const select = (flagId: string) => {
    setSelected(flagId);
    document.getElementById(`flag-${flagId}`)?.scrollIntoView({ behavior: "smooth", block: "center" });
  };

  const lowestId = view?.analysis.lowest_bidder_id ?? "";
  const lowestFlags = view?.analysis.flags.filter((flag) => flag.bidder_id === lowestId) ?? [];
  const otherFlags = view?.analysis.flags.filter((flag) => flag.bidder_id !== lowestId) ?? [];
  const confirmedFlags = lowestFlags.filter((flag) => decisions[flag.flag_id] === "confirmed");
  const confirmed = confirmedFlags.map((flag) => flag.flag_id);
  const legalBasis = confirmedFlags.some((flag) => flag.kind === "dumping")
    ? "§ 15 Abs. 1 Nr. 1 und § 16d Abs. 1 Nr. 2 VOB/A"
    : "§ 15 Abs. 1 Nr. 1 VOB/A";
  const open_count = lowestFlags.filter((flag) => !decisions[flag.flag_id]).length;

  const writeLetter = async () => {
    if (!view) return;
    setBusy(true);
    setWriting(true);
    setError(null);
    try {
      setLetter(await api.letter(view.case_id, lowestId, confirmed));
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
      setWriting(false);
    }
  };

  return (
    <main className="page">
      <header className="masthead">
        <div>
          <p className="brand">VergabeGuard</p>
          <p className="tagline">Prüfhilfe für Angebote im kommunalen Bauvergabeverfahren (VOB/A)</p>
        </div>
        <p className="status small">
          {health === null
            ? "Backend nicht erreichbar"
            : health.claude
              ? `Claude aktiv (${health.model})`
              : "Claude ohne API-Schlüssel: Textbausteine"}
        </p>
      </header>

      <section className="start">
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => open(api.demo)}>
          Demo laden: Rückbau Grundschule (1972)
        </button>
        <span className="muted">oder GAEB-Dateien prüfen:</span>
        <label className="file">
          LV (.X83)
          <input type="file" accept=".x83,.X83" onChange={(e) => setTenderFile(e.target.files?.[0] ?? null)} />
        </label>
        <label className="file">
          Angebote (.X84)
          <input
            type="file"
            accept=".x84,.X84"
            multiple
            onChange={(e) => setBidFiles(Array.from(e.target.files ?? []))}
          />
        </label>
        <button
          type="button"
          className="btn"
          disabled={busy || tenderFile === null || bidFiles.length < 2}
          onClick={() => tenderFile && open(() => api.upload(tenderFile, bidFiles))}
        >
          Prüfen
        </button>
      </section>

      {error ? <p className="error">{error}</p> : null}

      {view ? (
        <>
          <h1 className="project">{view.analysis.project_name}</h1>
          {view.case_id === "demo" ? (
            <p className="muted small">Synthetische Demodaten. Alle Bieter sind fiktiv.</p>
          ) : null}
          <Summary analysis={view.analysis} />

          <section className="grid">
            <div>
              <h2>Preisspiegel</h2>
              <p className="muted small legend">
                <span className="swatch swatch-dumping" /> auffällig niedrig <span className="swatch swatch-markup" />{" "}
                auffällig hoch · Zelle anklicken für Details
              </p>
              <PriceTable analysis={view.analysis} items={view.items} selected={selected} onSelect={select} />
            </div>
            <aside>
              <h2>Schadstoffrisiko im LV</h2>
              <RiskList risks={risks} />
            </aside>
          </section>

          <section>
            <h2>
              Hinweise zum günstigsten Angebot (Bieter {bidderLetter(lowestId)})
              <span className="count">{open_count} offen</span>
            </h2>
            <FlagList
              flags={lowestFlags}
              explanations={explanations}
              decisions={decisions}
              selected={selected}
              onDecide={decide}
            />
            {otherFlags.length > 0 ? (
              <details className="others">
                <summary>Weitere Hinweise bei anderen Bietern ({otherFlags.length})</summary>
                <FlagList
                  flags={otherFlags}
                  explanations={explanations}
                  decisions={decisions}
                  selected={selected}
                  onDecide={decide}
                />
              </details>
            ) : null}
          </section>

          <section className="letter-section">
            <h2>Aufklärungsschreiben</h2>
            <p className="muted">
              Nur bestätigte Hinweise gehen in das Schreiben ({confirmed.length} bestätigt). Rechtsgrundlage: {legalBasis}.
            </p>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy || confirmed.length === 0}
              onClick={writeLetter}
            >
              {writing ? (health?.claude ? "Claude formuliert den Entwurf …" : "Entwurf wird erstellt …") : "Entwurf erstellen"}
            </button>
            {letter ? <LetterView letter={letter} /> : null}
          </section>
        </>
      ) : null}
    </main>
  );
}
