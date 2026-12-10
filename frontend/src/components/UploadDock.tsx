"use client";

import { Calculator, CheckCircle2, FileCode2, Files, Loader2, Play, ShieldCheck, UploadCloud, X } from "lucide-react";
import { motion } from "motion/react";
import { type DragEvent, useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";

interface UploadDockProps {
  busy: boolean;
  tenderFile: File | null;
  bidFiles: File[];
  estimateFile: File | null;
  onLoadDemo: () => void;
  onTenderChange: (file: File | null) => void;
  onBidsChange: (files: File[]) => void;
  onEstimateChange: (file: File | null) => void;
  onSubmitFiles: () => void;
}

type SlotKey = "tender" | "bids" | "estimate";

export function UploadDock({
  busy,
  tenderFile,
  bidFiles,
  estimateFile,
  onLoadDemo,
  onTenderChange,
  onBidsChange,
  onEstimateChange,
  onSubmitFiles,
}: UploadDockProps) {
  const { t } = useI18n();
  const [dragSlot, setDragSlot] = useState<SlotKey | null>(null);

  const handleDragOver = (slot: SlotKey) => (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    if (dragSlot !== slot) setDragSlot(slot);
  };

  const handleDragLeave = (slot: SlotKey) => (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    if (dragSlot === slot) setDragSlot(null);
  };

  const handleDropTender = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragSlot(null);
    const file = e.dataTransfer.files?.[0] ?? null;
    if (file) onTenderChange(file);
  };

  const handleDropBids = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragSlot(null);
    const files = Array.from(e.dataTransfer.files ?? []);
    if (files.length > 0) onBidsChange(files);
  };

  const handleDropEstimate = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setDragSlot(null);
    const file = e.dataTransfer.files?.[0] ?? null;
    if (file) onEstimateChange(file);
  };

  const canCheck = !busy && tenderFile !== null && bidFiles.length >= 2;

  return (
    <section className="dock">
      <div className="dock-hero">
        <motion.button
          type="button"
          className="btn btn-primary dock-demo-btn"
          disabled={busy}
          whileTap={busy ? undefined : { scale: 0.97 }}
          transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
          onClick={onLoadDemo}
        >
          {busy ? <Loader2 size={16} className="spin" /> : <Play size={16} />}
          <span>{t.start.loadDemo}</span>
        </motion.button>
        <span className="dock-divider">{t.start.orCheckFiles}</span>
        <motion.button
          type="button"
          className={canCheck ? "btn btn-check is-ready" : "btn btn-check"}
          disabled={!canCheck}
          whileTap={canCheck ? { scale: 0.97 } : undefined}
          transition={{ duration: 0.14, ease: [0.23, 1, 0.32, 1] }}
          onClick={onSubmitFiles}
        >
          {busy ? <Loader2 size={15} className="spin" /> : <ShieldCheck size={15} />}
          <span>{t.start.check}</span>
        </motion.button>
      </div>

      <div className="dock-slots">
        <div className="dropzone-wrap">
          <label
            className={`dropzone ${tenderFile ? "has-file" : ""} ${dragSlot === "tender" ? "is-drag" : ""}`}
            onDragOver={handleDragOver("tender")}
            onDragLeave={handleDragLeave("tender")}
            onDrop={handleDropTender}
          >
            <input
              type="file"
              className="sr-only-input"
              accept=".x83,.X83,.p83,.P83,.d83,.D83"
              onChange={(e) => onTenderChange(e.target.files?.[0] ?? null)}
            />
            <span className="dropzone-head">
              <span className="dropzone-icon">
                {tenderFile ? <CheckCircle2 size={16} /> : <FileCode2 size={16} />}
              </span>
              <span className="dropzone-label">{t.start.tenderFile}</span>
            </span>
            <span className="dropzone-meta">{tenderFile ? tenderFile.name : t.start.tenderHint}</span>
            <span className="dropzone-sub">
              <UploadCloud size={13} />
              <span>{tenderFile ? t.start.filesSelected(1) : t.start.dropHere}</span>
            </span>
          </label>
          {tenderFile ? (
            <button
              type="button"
              className="dropzone-clear"
              aria-label={t.start.clearFile}
              onClick={() => onTenderChange(null)}
            >
              <X size={13} />
            </button>
          ) : null}
        </div>

        <div className="dropzone-wrap">
          <label
            className={`dropzone ${bidFiles.length > 0 ? "has-file" : ""} ${dragSlot === "bids" ? "is-drag" : ""}`}
            onDragOver={handleDragOver("bids")}
            onDragLeave={handleDragLeave("bids")}
            onDrop={handleDropBids}
          >
            <input
              type="file"
              className="sr-only-input"
              accept=".x84,.X84,.p84,.P84,.d84,.D84"
              multiple
              onChange={(e) => onBidsChange(Array.from(e.target.files ?? []))}
            />
            <span className="dropzone-head">
              <span className="dropzone-icon">
                {bidFiles.length >= 2 ? <CheckCircle2 size={16} /> : <Files size={16} />}
              </span>
              <span className="dropzone-label">{t.start.bidFiles}</span>
            </span>
            <span className="dropzone-meta">
              {bidFiles.length > 0 ? bidFiles.map((file) => file.name).join(", ") : t.start.bidsHint}
            </span>
            <span className="dropzone-sub">
              <UploadCloud size={13} />
              <span>{bidFiles.length > 0 ? t.start.filesSelected(bidFiles.length) : t.start.dropHereMany}</span>
            </span>
          </label>
          {bidFiles.length > 0 ? (
            <button
              type="button"
              className="dropzone-clear"
              aria-label={t.start.clearFile}
              onClick={() => onBidsChange([])}
            >
              <X size={13} />
            </button>
          ) : null}
        </div>

        <div className="dropzone-wrap">
          <label
            className={`dropzone ${estimateFile ? "has-file" : ""} ${dragSlot === "estimate" ? "is-drag" : ""}`}
            onDragOver={handleDragOver("estimate")}
            onDragLeave={handleDragLeave("estimate")}
            onDrop={handleDropEstimate}
          >
            <input
              type="file"
              className="sr-only-input"
              accept=".x84,.X84,.p84,.P84,.d84,.D84"
              onChange={(e) => onEstimateChange(e.target.files?.[0] ?? null)}
            />
            <span className="dropzone-head">
              <span className="dropzone-icon">
                {estimateFile ? <CheckCircle2 size={16} /> : <Calculator size={16} />}
              </span>
              <span className="dropzone-label">{t.start.estimateFile}</span>
            </span>
            <span className="dropzone-meta">{estimateFile ? estimateFile.name : t.start.estimateHint}</span>
            <span className="dropzone-sub">
              <UploadCloud size={13} />
              <span>{estimateFile ? t.start.filesSelected(1) : t.start.dropHere}</span>
            </span>
          </label>
          {estimateFile ? (
            <button
              type="button"
              className="dropzone-clear"
              aria-label={t.start.clearFile}
              onClick={() => onEstimateChange(null)}
            >
              <X size={13} />
            </button>
          ) : null}
        </div>
      </div>
    </section>
  );
}
