"use client";

import { ExternalLink, Loader2, MessageCircleQuestion, Send, X } from "lucide-react";
import { type FormEvent, useEffect, useRef, useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import type { Messages } from "@/i18n/locales/de";
import {
  api,
  type BidderHistory,
  type CaseView,
  type ChatSource,
  type ChatTurn,
  type LawSource,
  type Risk,
} from "@/lib/api";
import { bidderLetter, type Formatters } from "@/lib/format";

type QuestionKey = "alert" | "flags" | "shift" | "risks" | "history";

interface ChatMessage {
  role: "user" | "assistant";
  text: string;
  sources: ChatSource[];
  origin: "question" | "fixed" | "claude" | "notice";
}

interface CaseFacts {
  view: CaseView;
  risks: Risk[];
  histories: BidderHistory[];
  law: LawSource[];
}

const QUESTIONS: QuestionKey[] = ["alert", "flags", "shift", "risks", "history"];

const lawSource = (law: LawSource[], id: string): ChatSource[] =>
  law.filter((entry) => entry.id === id).map((entry) => ({ kind: "law", ref: entry.id, label: entry.cite, quote: entry.quote, url: entry.url }));

const bidderName = (t: Messages, bidderId: string) => t.common.bidder(bidderLetter(bidderId));

function fixedAnswer(key: QuestionKey, facts: CaseFacts, t: Messages, fmt: Formatters): ChatMessage {
  const { analysis } = facts.view;
  const lowest = bidderName(t, analysis.lowest_bidder_id);
  const lowestFlags = analysis.flags.filter((flag) => flag.bidder_id === analysis.lowest_bidder_id);
  const flagSources = (ozs?: string[]): ChatSource[] =>
    lowestFlags
      .filter((flag) => !ozs || ozs.includes(flag.oz))
      .map((flag) => ({ kind: "flag", ref: flag.flag_id, label: t.common.item(flag.oz), quote: flag.short_text, url: "" }));
  const reply = (text: string, sources: ChatSource[]): ChatMessage => ({ role: "assistant", text, sources, origin: "fixed" });
  if (key === "alert") {
    return reply(
      t.chat.fixed.alert(lowest, fmt.pct(analysis.gap_lowest_to_second_pct), t.summary.headline[analysis.alert]),
      [...flagSources(), ...lawSource(facts.law, "vob_a_16d_1_1")],
    );
  }
  if (key === "flags") {
    const low = lowestFlags.filter((flag) => flag.kind === "dumping").length;
    return reply(t.chat.fixed.flags(lowest, low, lowestFlags.length - low), [
      ...flagSources(),
      ...lawSource(facts.law, "vob_a_16d_1_2"),
    ]);
  }
  if (key === "shift") {
    const shift = analysis.cost_shifts.find((entry) => entry.bidder_id === analysis.lowest_bidder_id);
    if (!shift) return reply(t.chat.fixed.noShift(lowest), []);
    return reply(
      t.chat.fixed.shift(lowest, shift.low_ozs.join(", "), fmt.money(shift.shortfall), shift.high_ozs.join(", "), fmt.money(shift.surplus)),
      flagSources([...shift.low_ozs, ...shift.high_ozs]),
    );
  }
  if (key === "risks") {
    if (facts.risks.length === 0) return reply(t.chat.fixed.noRisks, []);
    return reply(
      t.chat.fixed.risks(facts.risks.length, facts.risks.map((risk) => risk.oz).join(", ")),
      facts.risks.map((risk) => ({ kind: "risk", ref: risk.oz, label: t.common.item(risk.oz), quote: risk.source.quote, url: "" })),
    );
  }
  const review = facts.histories.filter((entry) => entry.status === "review").map((entry) => bidderName(t, entry.bidder_id));
  return reply(review.length > 0 ? t.chat.fixed.history(review.join(", ")) : t.chat.fixed.noHistory, []);
}

export function ChatDrawer({
  view,
  risks,
  histories,
  claudeReady,
  onOpenSource,
}: {
  view: CaseView;
  risks: Risk[];
  histories: BidderHistory[];
  claudeReady: boolean;
  onOpenSource: (source: ChatSource) => void;
}) {
  const { t, fmt, locale } = useI18n();
  const drawer = useRef<HTMLDialogElement>(null);
  const log = useRef<HTMLOListElement>(null);
  const [law, setLaw] = useState<LawSource[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);

  useEffect(() => {
    api.law().then((store) => setLaw(store.sources), () => setLaw([]));
  }, []);

  useEffect(() => {
    log.current?.lastElementChild?.scrollIntoView({ block: "end" });
  }, [messages, pending]);

  const facts: CaseFacts = { view, risks, histories, law };

  const askFixed = (key: QuestionKey) => {
    setMessages((current) => [
      ...current,
      { role: "user", text: t.chat.questions[key], sources: [], origin: "question" },
      fixedAnswer(key, facts, t, fmt),
    ]);
  };

  const askClaude = async (event: FormEvent) => {
    event.preventDefault();
    const question = draft.trim();
    if (!question || pending) return;
    const asked: ChatMessage = { role: "user", text: question, sources: [], origin: "question" };
    const history: ChatTurn[] = [...messages, asked]
      .filter((message) => message.origin !== "notice")
      .map((message) => ({ role: message.role, content: message.text }));
    setMessages((current) => [...current, asked]);
    setDraft("");
    setPending(true);
    try {
      const reply = await api.chat(view.case_id, history, locale);
      const answer: ChatMessage =
        reply.status === "claude"
          ? { role: "assistant", text: reply.answer, sources: reply.sources, origin: "claude" }
          : { role: "assistant", text: t.chat.status[reply.status], sources: [], origin: "notice" };
      setMessages((current) => [...current, answer]);
    } catch {
      setMessages((current) => [...current, { role: "assistant", text: t.chat.status.unavailable, sources: [], origin: "notice" }]);
    } finally {
      setPending(false);
    }
  };

  const openSource = (source: ChatSource) => {
    if (source.kind === "law") {
      if (source.url) window.open(source.url, "_blank", "noopener,noreferrer");
      return;
    }
    drawer.current?.close();
    onOpenSource(source);
  };

  return (
    <>
      <button type="button" className="btn chat-launch" onClick={() => drawer.current?.showModal()}>
        <MessageCircleQuestion size={16} aria-hidden="true" />
        <span>{t.chat.open}</span>
      </button>
      <dialog
        ref={drawer}
        className="letter-drawer chat-drawer"
        aria-labelledby="chat-title"
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
      >
        <div className="chat-content">
          <div className="chat-head">
            <h2 id="chat-title">{t.chat.title}</h2>
            <button type="button" className="btn btn-compact" onClick={() => drawer.current?.close()}>
              <X size={14} aria-hidden="true" />
              <span>{t.letter.focusClose}</span>
            </button>
          </div>
          <p className="muted small">{t.chat.intro}</p>
          <div className="chat-chips" role="group" aria-label={t.chat.suggested}>
            {QUESTIONS.map((key) => (
              <button key={key} type="button" className="chip" onClick={() => askFixed(key)}>
                {t.chat.questions[key]}
              </button>
            ))}
          </div>
          <ol className="chat-log" ref={log} aria-live="polite">
            {messages.map((message, index) => (
              <li key={index} className={`chat-msg chat-${message.role} chat-${message.origin}`}>
                <p>{message.text}</p>
                {message.origin === "fixed" || message.origin === "claude" ? (
                  <p className="muted small">{message.origin === "claude" ? t.chat.byClaude : t.chat.byCode}</p>
                ) : null}
                {message.sources.length > 0 ? (
                  <ul className="chat-sources" aria-label={t.letter.sources}>
                    {message.sources.map((source) => (
                      <li key={`${source.kind}-${source.ref}`}>
                        <button type="button" className="chip chip-source" title={source.quote} onClick={() => openSource(source)}>
                          <span>{source.label}</span>
                          {source.kind === "law" ? <ExternalLink size={12} aria-hidden="true" /> : null}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </li>
            ))}
            {pending ? (
              <li className="chat-msg chat-assistant">
                <Loader2 size={15} className="spin" aria-hidden="true" /> <span>{t.chat.thinking}</span>
              </li>
            ) : null}
          </ol>
          {t.chat.germanNotice ? <p className="muted small">{t.chat.germanNotice}</p> : null}
          <form className="chat-form" onSubmit={askClaude}>
            <label className="sr-only-input" htmlFor="chat-input">{t.chat.inputLabel}</label>
            <textarea
              id="chat-input"
              rows={2}
              maxLength={2000}
              value={draft}
              disabled={!claudeReady}
              placeholder={claudeReady ? t.chat.placeholder : t.chat.noKey}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <button type="submit" className="btn btn-primary" disabled={!claudeReady || pending || !draft.trim()}>
              <Send size={14} aria-hidden="true" />
              <span>{t.chat.send}</span>
            </button>
          </form>
        </div>
      </dialog>
    </>
  );
}
