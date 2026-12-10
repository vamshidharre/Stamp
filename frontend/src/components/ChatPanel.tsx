"use client";

import { ExternalLink, Loader2, MessageSquare, Send } from "lucide-react";
import { type FormEvent, useState } from "react";

import { useI18n } from "@/i18n/I18nProvider";
import { api, type ChatAnswer, type ChatTurn } from "@/lib/api";

type Message = { role: "user"; text: string } | { role: "assistant"; answer: ChatAnswer | null };

const answeredTurns = (messages: Message[]): ChatTurn[] =>
  messages.flatMap((message, index) => {
    const reply = messages[index + 1];
    if (message.role !== "user" || reply?.role !== "assistant" || reply.answer?.status !== "answered") return [];
    return [
      { role: "user", text: message.text },
      { role: "assistant", text: reply.answer.text },
    ];
  });

export function ChatPanel({ caseId }: { caseId: string }) {
  const { t } = useI18n();
  const [messages, setMessages] = useState<Message[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);

  const ask = async (event: FormEvent) => {
    event.preventDefault();
    const text = question.trim();
    if (!text || asking) return;
    const history = answeredTurns(messages);
    setMessages((current) => [...current, { role: "user", text }]);
    setQuestion("");
    setAsking(true);
    const answer = await api.chat(caseId, text, history).catch(() => null);
    setMessages((current) => [...current, { role: "assistant", answer }]);
    setAsking(false);
  };

  const replyText = (answer: ChatAnswer | null) => {
    if (answer === null) return t.chat.failed;
    if (answer.status === "offline") return t.chat.offline;
    if (answer.status === "unverified") return t.chat.unverified;
    return answer.text;
  };

  return (
    <section id="chat" className="chat-section panel" aria-labelledby="chat-title">
      <h2 id="chat-title">
        <MessageSquare size={18} aria-hidden="true" />
        <span>{t.chat.title}</span>
      </h2>
      <p className="muted small">{t.chat.intro}</p>
      <ol className="chat-log" aria-live="polite">
        {messages.map((message, index) =>
          message.role === "user" ? (
            <li key={index} className="chat-msg chat-user">
              {message.text}
            </li>
          ) : (
            <li key={index} className={`chat-msg chat-assistant${message.answer?.status === "answered" ? "" : " muted"}`}>
              <p>{replyText(message.answer)}</p>
              {message.answer && message.answer.sources.length > 0 ? (
                <ul className="sources">
                  {message.answer.sources.map((source) => (
                    <li key={`${source.kind}-${source.ref}`}>
                      <strong>{source.ref}</strong>{" "}
                      {source.url ? (
                        <a href={source.url} target="_blank" rel="noreferrer" className="source-link">
                          <span>{t.chat.sourceLink}</span>
                          <ExternalLink size={12} aria-hidden="true" />
                        </a>
                      ) : null}
                      <p className="muted small" lang="de">
                        {source.quote}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : null}
              {message.answer?.status === "answered" ? <span className="muted small">{t.chat.byClaude}</span> : null}
            </li>
          ),
        )}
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
          placeholder={t.chat.placeholder}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button type="submit" className="btn btn-primary" disabled={asking || !question.trim()}>
          <Send size={15} aria-hidden="true" />
          <span>{t.chat.send}</span>
        </button>
      </form>
    </section>
  );
}
