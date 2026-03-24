"use client";

import { useState, useRef, useEffect } from "react";

interface Message {
  role: "user" | "bot";
  content: string;
}

export default function ChatPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  async function sendMessage() {
    const text = input.trim();
    if (!text || loading) return;

    setMessages((prev) => [...prev, { role: "user", content: text }]);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: text }),
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData?.error ?? `HTTP ${res.status}`);
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let botStarted = false;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          const raw = line.slice(6).trim();
          if (raw === "[DONE]") break;

          let json: Record<string, unknown>;
          try {
            json = JSON.parse(raw);
          } catch {
            continue;
          }

          if (json.type === "response.output_text.delta") {
            const delta = json.delta as string;
            if (!botStarted) {
              setMessages((prev) => [...prev, { role: "bot", content: delta }]);
              botStarted = true;
            } else {
              setMessages((prev) => {
                const last = prev[prev.length - 1];
                if (last?.role === "bot") {
                  return [...prev.slice(0, -1), { role: "bot", content: last.content + delta }];
                }
                return prev;
              });
            }
          } else if (json.type === "response.completed" && !botStarted) {
            const resp = json.response as { output?: { content?: { text?: string }[] }[] };
            const fallback = resp?.output?.[0]?.content?.[0]?.text ?? JSON.stringify(json);
            setMessages((prev) => [...prev, { role: "bot", content: fallback }]);
          } else if (json.error) {
            throw new Error(String(json.error));
          }
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "오류가 발생했습니다.";
      setMessages((prev) => [...prev, { role: "bot", content: `오류: ${msg}` }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="flex flex-col flex-1 min-h-0 bg-gray-950 text-gray-100">
      <header className="px-6 py-4 border-b border-gray-800 text-lg font-semibold">
        PAI Chat
      </header>

      <main className="flex-1 overflow-y-auto px-4 py-6 space-y-4">
        {messages.length === 0 && (
          <p className="text-center text-gray-500 mt-20">
            메시지를 입력해 대화를 시작하세요.
          </p>
        )}
        {messages.map((msg, i) => (
          <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
            <div
              className={`max-w-[70%] rounded-2xl px-4 py-3 text-sm whitespace-pre-wrap ${
                msg.role === "user" ? "bg-blue-600 text-white" : "bg-gray-800 text-gray-100"
              }`}
            >
              {msg.content}
            </div>
          </div>
        ))}
        <div ref={bottomRef} />
      </main>

      <footer className="px-4 py-4 border-t border-gray-800">
        <div className="flex gap-2 max-w-4xl mx-auto">
          <textarea
            className="flex-1 resize-none rounded-xl bg-gray-800 border border-gray-700 px-4 py-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
            rows={1}
            placeholder="메시지 입력... (Enter: 전송, Shift+Enter: 줄바꿈)"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                sendMessage();
              }
            }}
          />
          <button
            onClick={sendMessage}
            disabled={loading || !input.trim()}
            className="px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-500 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-medium transition-colors"
          >
            전송
          </button>
        </div>
      </footer>
    </div>
  );
}
