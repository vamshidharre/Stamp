"use client";

import { FolderPlus, Plus } from "lucide-react";
import { type ReactNode, useId, useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";

export function NewProjectTile({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const dockId = useId();

  return (
    <article className="tender-card new-project-card" aria-labelledby={`${dockId}-title`}>
      <div className="new-project-figure" aria-hidden="true">
        <FolderPlus size={44} />
      </div>
      <div className="tender-content">
        <p className="tender-label">{t.board.newProjectLabel}</p>
        <h2 id={`${dockId}-title`}>{t.board.newProjectTitle}</h2>
        <p className="tender-preview">{t.board.newProjectText}</p>
        <div className="tender-actions">
          <button
            type="button"
            className={open ? "btn" : "btn btn-primary"}
            aria-expanded={open}
            aria-controls={dockId}
            onClick={() => setOpen((current) => !current)}
          >
            <Plus size={17} aria-hidden="true" />
            {t.board.newProject}
          </button>
        </div>
      </div>
      {open ? <div className="new-project-dock" id={dockId}>{children}</div> : null}
    </article>
  );
}
