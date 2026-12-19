import { createFileRoute } from "@tanstack/react-router";
import { Bot, History, MessageSquarePlus, Send, Sparkles, Trash2 } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import ReactMarkdown from "react-markdown";
import { toast } from "sonner";

import { useSnapshot } from "@/components/app/snapshot";
import { PageHeader, Pill } from "@/components/app/ui";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { SUGGESTED_QUESTIONS, askAssistant } from "@/lib/assistant";
import { chats, uid, useStore, type Chat, type ChatMessage } from "@/lib/data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/assistant")({
  head: () => ({
    meta: [
      { title: "AI Assistant — LIFEGUARD AI" },
      { name: "description", content: "Ask about your documents, spending, warranties, subscriptions and reminders." },
      { property: "og:title", content: "AI Assistant — LIFEGUARD AI" },
      { property: "og:description", content: "Ask about your documents, spending, warranties, subscriptions and reminders." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Assistant,
});

function HistoryList({
  list,
  activeId,
  onPick,
  onDelete,
  onNew,
}: {
  list: Chat[];
  activeId: string | null;
  onPick: (id: string) => void;
  onDelete: (id: string) => void;
  onNew: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <Button onClick={onNew} variant="outline" className="w-full">
        <MessageSquarePlus /> New chat
      </Button>
      <p className="mt-5 mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
        Chat history
      </p>
      {list.length === 0 ? (
        <p className="text-sm text-muted-foreground">Your conversations will be saved here.</p>
      ) : (
        <ul className="-mx-1 flex-1 space-y-1 overflow-y-auto px-1">
          {list.map((chat) => (
            <li key={chat.id} className="group grid grid-cols-[minmax(0,1fr)_auto] items-center gap-1">
              <button
                type="button"
                onClick={() => onPick(chat.id)}
                className={cn(
                  "cursor-pointer truncate rounded-md px-3 py-2 text-left text-sm transition-colors",
                  chat.id === activeId
                    ? "bg-primary/12 text-primary"
                    : "text-muted-foreground hover:bg-accent/60 hover:text-foreground",
                )}
              >
                {chat.title}
              </button>
              <Button
                variant="ghost"
                size="icon"
                className="size-8 text-muted-foreground"
                aria-label={`Delete chat ${chat.title}`}
                onClick={() => onDelete(chat.id)}
              >
                <Trash2 />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Assistant() {
  const snapshot = useSnapshot();
  const list = useStore(chats);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);
  const active = list.find((c) => c.id === activeId) ?? null;
  const messages = active?.messages ?? [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages.length, thinking]);

  async function send(text: string) {
    const question = text.trim();
    if (!question || thinking) return;
    setInput("");
    const message = (role: ChatMessage["role"], content: string): ChatMessage => ({
      id: uid(),
      role,
      content,
      at: new Date().toISOString(),
    });
    const chatId = active?.id ?? uid();
    const append = (m: ChatMessage) =>
      chats.set((all) => {
        const now = new Date().toISOString();
        const existing = all.find((c) => c.id === chatId);
        if (!existing) {
          return [{ id: chatId, title: question.slice(0, 48), messages: [m], updatedAt: now }, ...all];
        }
        const updated = { ...existing, messages: [...existing.messages, m], updatedAt: now };
        return [updated, ...all.filter((c) => c.id !== chatId)];
      });
    append(message("user", question));
    setActiveId(chatId);
    setThinking(true);
    try {
      const reply = await askAssistant(question, snapshot);
      append(message("assistant", reply));
    } catch {
      toast.error("The assistant couldn't answer just now. Please try again.");
    } finally {
      setThinking(false);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(input);
  }

  const history = (
    <HistoryList
      list={list}
      activeId={activeId}
      onNew={() => {
        setActiveId(null);
        setHistoryOpen(false);
      }}
      onPick={(id) => {
        setActiveId(id);
        setHistoryOpen(false);
      }}
      onDelete={(id) => {
        chats.set((all) => all.filter((c) => c.id !== id));
        if (id === activeId) setActiveId(null);
      }}
    />
  );

  return (
    <>
      <PageHeader title="AI Assistant" description="Ask anything about what you've saved in LIFEGUARD AI.">
        <Pill tone="primary">Preview answers</Pill>
        <Sheet open={historyOpen} onOpenChange={setHistoryOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="sm" className="lg:hidden">
              <History /> History
            </Button>
          </SheetTrigger>
          <SheetContent side="right" className="w-80 p-5">
            <SheetTitle className="sr-only">Chat history</SheetTitle>
            <SheetDescription className="sr-only">Open or delete an earlier chat</SheetDescription>
            {history}
          </SheetContent>
        </Sheet>
      </PageHeader>

      <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
        <aside className="glass hidden h-[calc(100vh-15rem)] min-h-[420px] rounded-xl p-4 lg:block">
          {history}
        </aside>

        <section className="glass flex h-[calc(100vh-15rem)] min-h-[420px] flex-col rounded-xl">
          <div className="flex-1 space-y-4 overflow-y-auto p-4 sm:p-6" aria-live="polite">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <span className="grid size-14 place-items-center rounded-2xl bg-primary/12 text-primary">
                  <Sparkles className="size-6" />
                </span>
                <h2 className="mt-4 text-xl font-semibold">How can I help today?</h2>
                <p className="mt-1 max-w-md text-sm text-muted-foreground">
                  I read your documents, expenses, warranties, subscriptions and reminders to answer.
                </p>
                <div className="mt-6 flex max-w-xl flex-wrap justify-center gap-2">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => void send(q)}
                      className="cursor-pointer rounded-full border border-border bg-background/40 px-3.5 py-1.5 text-sm text-muted-foreground transition-colors hover:border-primary/50 hover:text-foreground"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div key={m.id} className={cn("rise flex gap-3", m.role === "user" && "justify-end")}>
                  {m.role === "assistant" ? (
                    <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                      <Bot className="size-4" />
                    </span>
                  ) : null}
                  <div
                    className={cn(
                      "max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed sm:max-w-[75%]",
                      m.role === "user"
                        ? "rounded-br-sm bg-primary text-primary-foreground"
                        : "rounded-bl-sm border border-border bg-background/50 text-muted-foreground",
                    )}
                  >
                    {m.role === "assistant" ? (
                      <div className="md">
                        <ReactMarkdown>{m.content}</ReactMarkdown>
                      </div>
                    ) : (
                      m.content
                    )}
                  </div>
                </div>
              ))
            )}
            {thinking ? (
              <div className="flex gap-3" role="status" aria-label="Assistant is typing">
                <span className="grid size-8 shrink-0 place-items-center rounded-full bg-primary/15 text-primary">
                  <Bot className="size-4" />
                </span>
                <div className="flex items-center gap-1.5 rounded-2xl rounded-bl-sm border border-border bg-background/50 px-4 py-3.5">
                  {[0, 1, 2].map((i) => (
                    <span
                      key={i}
                      className="typing-dot size-1.5 rounded-full bg-primary"
                      style={{ animationDelay: `${i * 0.15}s` }}
                    />
                  ))}
                </div>
              </div>
            ) : null}
            <div ref={endRef} />
          </div>

          <form onSubmit={onSubmit} className="flex gap-2 border-t border-border p-3 sm:p-4">
            <label htmlFor="question" className="sr-only">
              Your question
            </label>
            <input
              id="question"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask about your spending, documents, warranties…"
              autoComplete="off"
              className="h-10 min-w-0 flex-1 rounded-lg border border-input bg-background/40 px-3.5 text-sm focus-visible:ring-1 focus-visible:ring-ring focus-visible:outline-hidden"
            />
            <Button type="submit" size="icon" className="size-10" disabled={!input.trim() || thinking} aria-label="Send">
              <Send />
            </Button>
          </form>
        </section>
      </div>
    </>
  );
}
