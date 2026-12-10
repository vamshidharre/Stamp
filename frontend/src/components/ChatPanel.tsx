"use client";

import { ExternalLink, Loader2, Send } from "lucide-react";
import Image from "next/image";
import { type FormEvent, useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import type { Messages } from "@/i18n/locales/de";
import { api, type Analysis, type BidderHistory, type ChatAnswer, type ChatTurn, type Risk } from "@/lib/api";
import { bidderLetter, type Formatters } from "@/lib/format";

type QuestionKey = "alert" | "flags" | "shift" | "risks" | "history";

interface ChatLink {
  label: string;
  quote: string;
  url: string;
  oz: string | null;
}

type Message =
  | { role: "user"; text: string }
  | { role: "assistant"; kind: "fixed"; text: string; links: ChatLink[] }
  | { role: "assistant"; kind: "claude"; answer: ChatAnswer | null };

const QUESTIONS: QuestionKey[] = ["alert", "flags", "shift", "risks", "history"];

const answeredTurns = (messages: Message[]): ChatTurn[] =>
  messages.flatMap((message, index) => {
    const reply = messages[index + 1];
    if (message.role !== "user" || reply?.role !== "assistant" || reply.kind !== "claude") return [];
    if (reply.answer?.status !== "answered") return [];
    return [
      { role: "user", text: message.text },
      { role: "assistant", text: reply.answer.text },
    ];
  });

function fixedAnswer(
  key: QuestionKey,
  analysis: Analysis,
  risks: Risk[],
  histories: BidderHistory[],
  t: Messages,
  fmt: Formatters,
): { text: string; links: ChatLink[] } {
  const bidder = (bidderId: string) => t.common.bidder(bidderLetter(bidderId));
  const lowest = bidder(analysis.lowest_bidder_id);
  const lowestFlags = analysis.flags.filter((flag) => flag.bidder_id === analysis.lowest_bidder_id);
  const itemLinks = (ozs: string[]): ChatLink[] =>
    ozs.map((oz) => ({ label: t.common.item(oz), quote: "", url: "", oz }));
  if (key === "alert") {
    return {
      text: t.chat.fixed.alert(lowest, fmt.pct(analysis.gap_lowest_to_second_pct), t.summary.headline[analysis.alert]),
      links: itemLinks(lowestFlags.map((flag) => flag.oz)),
    };
  }
  if (key === "flags") {
    const low = lowestFlags.filter((flag) => flag.kind === "dumping").length;
    return { text: t.chat.fixed.flags(lowest, low, lowestFlags.length - low), links: itemLinks(lowestFlags.map((flag) => flag.oz)) };
  }
  if (key === "shift") {
    const shift = analysis.cost_shifts.find((entry) => entry.bidder_id === analysis.lowest_bidder_id);
    if (!shift) return { text: t.chat.fixed.noShift(lowest), links: [] };
    return {
      text: t.chat.fixed.shift(lowest, shift.low_ozs.join(", "), fmt.money(shift.shortfall), shift.high_ozs.join(", "), fmt.money(shift.surplus)),
      links: itemLinks([...shift.low_ozs, ...shift.high_ozs]),
    };
  }
  if (key === "risks") {
    if (risks.length === 0) return { text: t.chat.fixed.noRisks, links: [] };
    return {
      text: t.chat.fixed.risks(risks.length, risks.map((risk) => risk.oz).join(", ")),
      links: risks.map((risk) => ({ label: t.common.item(risk.oz), quote: risk.source.quote, url: "", oz: risk.oz })),
    };
  }
  const review = histories.filter((entry) => entry.status === "review").map((entry) => bidder(entry.bidder_id));
  return { text: review.length > 0 ? t.chat.fixed.history(review.join(", ")) : t.chat.fixed.noHistory, links: [] };
}

export function ChatPanel({
  caseId,
  analysis,
  risks,
  histories,
  claudeReady,
  onOpenItem,
}: {
  caseId: string;
  analysis: Analysis;
  risks: Risk[];
  histories: BidderHistory[];
  claudeReady: boolean;
  onOpenItem: (oz: string) => void;
}) {
  const { t, fmt } = useI18n();
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);

  const askFixed = (key: QuestionKey) => {
    const reply = fixedAnswer(key, analysis, risks, histories, t, fmt);
    setMessages((current) => [
      ...current,
      { role: "user", text: t.chat.questions[key] },
      { role: "assistant", kind: "fixed", ...reply },
    ]);
  };

  const ask = async (event: FormEvent) => {
    event.preventDefault();
    const text = question.trim();
    if (!text || asking) return;
    const history = answeredTurns(messages);
    setMessages((current) => [...current, { role: "user", text }]);
    setQuestion("");
    setAsking(true);
    const answer = await api.chat(caseId, text, history).catch(() => null);
    setMessages((current) => [...current, { role: "assistant", kind: "claude", answer }]);
    setAsking(false);
  };

  const replyText = (answer: ChatAnswer | null) => {
    if (answer === null) return t.chat.failed;
    if (answer.status === "offline") return t.chat.offline;
    if (answer.status === "unverified") return t.chat.unverified;
    return answer.text;
  };

  const claudeLinks = (answer: ChatAnswer | null): ChatLink[] =>
    answer?.sources.map((source) => {
      const oz = source.kind === "lv" ? source.ref.replace(/^OZ\s+/, "") : null;
      return { label: oz ? t.common.item(oz) : source.ref, quote: source.quote, url: source.url, oz };
    }) ?? [];

  const linkList = (links: ChatLink[]) =>
    links.length > 0 ? (
      <ul className="chat-links" aria-label={t.chat.sources}>
        {links.map((link) => (
          <li key={`${link.label}-${link.url}`}>
            {link.oz ? (
              <button type="button" className="chip chat-link" title={link.quote || undefined} onClick={() => link.oz && onOpenItem(link.oz)}>
                {link.label}
              </button>
            ) : (
              <a href={link.url} target="_blank" rel="noreferrer" className="chip chat-link" title={link.quote || undefined}>
                <span>{link.label}</span>
                <ExternalLink size={12} aria-hidden="true" />
              </a>
            )}
          </li>
        ))}
      </ul>
    ) : null;

  return (
    <section id="chat" className="chat-section panel" aria-labelledby="chat-title">
      <h2 id="chat-title">
        <span className="brand-emblem" aria-hidden="true">
          <Image src="/stamp.avif" alt="" width={32} height={32} unoptimized />
        </span>
        <span>{t.chat.title}</span>
      </h2>
      <p className="muted small">{t.chat.intro}</p>
      <div className="chat-questions" role="group" aria-label={t.chat.suggested}>
        {QUESTIONS.map((key) => (
          <button key={key} type="button" className="chip chat-question" onClick={() => askFixed(key)}>
            {t.chat.questions[key]}
          </button>
        ))}
      </div>
      <ol className="chat-log" aria-live="polite">
        {messages.map((message, index) => {
          if (message.role === "user") {
            return (
              <li key={index} className="chat-msg chat-user">
                {message.text}
              </li>
            );
          }
          if (message.kind === "fixed") {
            return (
              <li key={index} className="chat-msg chat-assistant">
                <p>{message.text}</p>
                {linkList(message.links)}
                <span className="muted small">{t.chat.byCode}</span>
              </li>
            );
          }
          const answered = message.answer?.status === "answered";
          return (
            <li key={index} className={`chat-msg chat-assistant${answered ? "" : " muted"}`}>
              <p>{replyText(message.answer)}</p>
              {linkList(claudeLinks(message.answer))}
              {answered ? <span className="muted small">{t.chat.byClaude}</span> : null}
            </li>
          );
        })}
        {asking ? (
          <li className="chat-msg chat-assistant muted">
            <Loader2 size={15} className="spin" aria-hidden="true" /> {t.chat.thinking}
          </li>
        ) : null}
      </ol>
      <form className="chat-form" onSubmit={ask}>
        <input
          aria-label={t.chat.label}
          value={question}
          maxLength={1000}
          disabled={!claudeReady}
          placeholder={claudeReady ? t.chat.placeholder : t.chat.noKey}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={!claudeReady || asking || !question.trim()}>
          <Send size={15} aria-hidden="true" />
          <span>{t.chat.send}</span>
        </button>
      </form>
    </section>
  );
}
