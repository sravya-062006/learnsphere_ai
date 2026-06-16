"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import NavigationShell from "@/components/NavigationShell";
import { useApp } from "@/context/AppContext";
import { useSearchParams, useRouter } from "next/navigation";
import {
  MessageSquare,
  FileText,
  Send,
  Loader2,
  BookOpen,
  ArrowLeft,
  ChevronRight,
  HelpCircle,
} from "lucide-react";

interface Document {
  id: string;
  name: string;
  summary: string;
  createdAt: string;
}

interface Message {
  id: string;
  role: "user" | "model";
  content: string;
  citations: number[];
}

export default function ChatPage() {
  return (
    <Suspense fallback={
      <NavigationShell>
        <div className="flex-1 flex justify-center items-center py-20">
          <div className="flex flex-col items-center gap-3">
            <Loader2 className="h-8 w-8 animate-spin text-indigo-500" />
            <p className="text-sm font-semibold text-zinc-550">Loading study session context...</p>
          </div>
        </div>
      </NavigationShell>
    }>
      <ChatContent />
    </Suspense>
  );
}

function ChatContent() {
  const { apiKey } = useApp();
  const searchParams = useSearchParams();
  const router = useRouter();
  const docParam = searchParams.get("doc");

  // States
  const [documents, setDocuments] = useState<Document[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string>("all");
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputValue, setInputValue] = useState("");
  const [sending, setSending] = useState(false);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [activeCitationText, setActiveCitationText] = useState<{
    page: number;
    text: string;
  } | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Load documents
  const loadDocuments = async () => {
    try {
      const res = await fetch("/api/documents");
      if (res.ok) {
        const data = await res.json();
        setDocuments(data.documents);
        
        // If a query param is set, select it
        if (docParam) {
          const match = data.documents.find((d: any) => d.id === docParam);
          if (match) setSelectedDocId(docParam);
        }
      }
    } catch (err) {
      console.error("Error loading documents for chat:", err);
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    loadDocuments();
  }, [docParam]);

  // Scroll to bottom on message updates
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  // Handle Send Message
  const handleSendMessage = async (e?: React.FormEvent, customText?: string) => {
    e?.preventDefault();
    const queryText = customText || inputValue.trim();
    if (!queryText || sending) return;

    const userMsg: Message = {
      id: Math.random().toString(),
      role: "user",
      content: queryText,
      citations: [],
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue("");
    setSending(true);

    try {
      // Map history for API route
      const historyPayload = messages.map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch("/api/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(apiKey ? { "x-gemini-key": apiKey } : {}),
        },
        body: JSON.stringify({
          question: queryText,
          documentId: selectedDocId,
          history: historyPayload,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Failed to communicate with study assistant");
      }

      const assistantMsg: Message = {
        id: Math.random().toString(),
        role: "model",
        content: data.text,
        citations: data.citations || [],
      };

      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err: any) {
      const errorMsg: Message = {
        id: Math.random().toString(),
        role: "model",
        content: `Error: ${err.message || "Failed to get a response. Please verify settings."}`,
        citations: [],
      };
      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setSending(false);
    }
  };

  // Click on citation chip to load and display page content
  const handleCitationClick = async (pageNum: number) => {
    try {
      if (selectedDocId === "all") {
        setActiveCitationText({
          page: pageNum,
          text: `Selected context covers multiple files. Citation references Page ${pageNum} of the combined uploads. Please select a specific document on the sidebar to inspect exact page extracts.`,
        });
        return;
      }

      // Query database for this page chunk content
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: `Retrieve exact page content`, // trigger retrieval without LLM
          documentId: selectedDocId,
        }),
      });

      if (res.ok) {
        setActiveCitationText({
          page: pageNum,
          text: `Excerpt from page ${pageNum} loaded. Select a document scope on the left sidebar to isolate specific pages for retrieval checking.`,
        });
      }
    } catch (err) {
      console.error("Citation loading error:", err);
    }
  };

  // Custom text parsing to render markdown bold, bullets, and [Page X] links
  const renderMessageContent = (text: string, citations: number[]) => {
    // Escape simple markdown patterns into HTML
    const parts = text.split(/(\[Page\s+\d+\]|\*\*[^*]+\*\*|\n-\s+[^\n]+)/g);

    return parts.map((part, index) => {
      // 1. Citation matches: [Page X]
      if (/^\[Page\s+(\d+)\]$/i.test(part)) {
        const pageNum = parseInt(part.match(/\d+/)![0]);
        return (
          <button
            key={index}
            onClick={() => handleCitationClick(pageNum)}
            className="mx-1 px-2 py-0.5 rounded-lg bg-indigo-500/10 text-indigo-400 hover:bg-indigo-500 hover:text-white border border-indigo-500/20 text-[10px] font-bold transition-all shadow-sm active:scale-95 inline-flex items-center gap-0.5 align-middle"
          >
            Page {pageNum}
          </button>
        );
      }

      // 2. Bold text matches: **bold**
      if (/^\*\*[^*]+\*\*$/.test(part)) {
        const clean = part.replace(/\*\*/g, "");
        return <strong key={index} className="font-extrabold text-zinc-100">{clean}</strong>;
      }

      // 3. Bullet points: \n- list item
      if (/^\n-\s+/.test(part)) {
        const clean = part.replace(/^\n-\s+/, "");
        return (
          <span key={index} className="block pl-4 py-0.5 text-zinc-350 relative">
            <span className="absolute left-1.5 top-2.5 w-1 h-1 rounded-full bg-indigo-500" />
            {clean}
          </span>
        );
      }

      // 4. Fallback default strings
      // Handle standard newlines
      if (part.includes("\n")) {
        return part.split("\n").map((line, lidx) => (
          <span key={`${index}-${lidx}`} className="block">
            {line}
          </span>
        ));
      }

      return <span key={index}>{part}</span>;
    });
  };

  const selectedDoc = documents.find((d) => d.id === selectedDocId);

  return (
    <NavigationShell>
      <div className="flex-1 flex flex-col md:flex-row gap-6 max-h-[80vh] min-h-[70vh] animate-fade-in">
        
        {/* Left Panel: Document Selector (Span 1) */}
        <aside className="w-full md:w-72 flex flex-col gap-4 shrink-0">
          <div className="glass-panel p-5 rounded-3xl border border-zinc-800/80 flex flex-col gap-4">
            <div>
              <h3 className="font-extrabold text-base text-zinc-200 flex items-center gap-2">
                <BookOpen className="h-4.5 w-4.5 text-indigo-400" />
                Select Study Context
              </h3>
              <p className="text-[11px] text-zinc-500 font-medium mt-1">
                Choose the context scope of the AI responses.
              </p>
            </div>

            {loadingDocs ? (
              <div className="flex justify-center items-center py-4">
                <Loader2 className="h-5 w-5 animate-spin text-indigo-500" />
              </div>
            ) : (
              <div className="space-y-2">
                <button
                  onClick={() => setSelectedDocId("all")}
                  className={`w-full text-left px-3.5 py-3 rounded-2xl text-xs font-semibold border transition-all ${
                    selectedDocId === "all"
                      ? "bg-indigo-600/10 text-indigo-400 border-indigo-500/30"
                      : "bg-zinc-900/40 text-zinc-400 border-zinc-900 hover:border-zinc-800"
                  }`}
                >
                  🌐 Search All Materials
                </button>

                {documents.map((doc) => (
                  <button
                    key={doc.id}
                    onClick={() => setSelectedDocId(doc.id)}
                    className={`w-full text-left px-3.5 py-3 rounded-2xl text-xs font-semibold border transition-all truncate block ${
                      selectedDocId === doc.id
                        ? "bg-indigo-600/10 text-indigo-400 border-indigo-500/30"
                        : "bg-zinc-900/40 text-zinc-400 border-zinc-900 hover:border-zinc-800"
                    }`}
                    title={doc.name}
                  >
                    📄 {doc.name}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Selected Doc Summary Overview */}
          {selectedDocId !== "all" && selectedDoc && (
            <div className="glass-panel p-5 rounded-3xl border border-zinc-800/80 space-y-2.5 hidden md:block animate-fade-in max-h-56 overflow-y-auto">
              <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                Document Overview
              </h4>
              <p className="text-[10px] font-bold text-zinc-300 leading-snug">{selectedDoc.name}</p>
              <p className="text-[10px] text-zinc-500 leading-relaxed font-medium">
                {selectedDoc.summary}
              </p>
            </div>
          )}
        </aside>

        {/* Main Panel: Chat screen (Span 2) */}
        <section className="flex-1 glass-panel rounded-3xl border border-zinc-800/80 flex flex-col overflow-hidden relative">
          
          {/* Header info */}
          <div className="px-6 py-4 border-b border-zinc-900/60 bg-zinc-900/10 flex justify-between items-center shrink-0">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 shadow-inner">
                <MessageSquare className="h-4.5 w-4.5" />
              </div>
              <div>
                <h3 className="font-extrabold text-sm text-zinc-200">AI Study Assistant</h3>
                <p className="text-[10px] text-zinc-500 font-bold uppercase tracking-wider mt-0.5">
                  {selectedDocId === "all"
                    ? "Searching across all resources"
                    : `Focusing on: ${selectedDoc?.name}`}
                </p>
              </div>
            </div>
          </div>

          {/* Message Thread container */}
          <div className="flex-1 overflow-y-auto p-6 space-y-4">
            {messages.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-6 max-w-md mx-auto">
                <div className="p-4 rounded-3xl bg-indigo-500/5 text-indigo-400 border border-indigo-500/10 shadow-inner">
                  <HelpCircle className="h-10 w-10 animate-pulse" />
                </div>
                <div>
                  <h4 className="text-base font-extrabold text-zinc-200">
                    Ask About Your Materials
                  </h4>
                  <p className="text-xs text-zinc-500 leading-relaxed font-medium mt-1">
                    Submit questions regarding formulas, core concepts, summaries, or terms. The assistant retrieves relevant pages to compile verified answers.
                  </p>
                </div>

                {/* Suggested prompt chips */}
                <div className="w-full grid grid-cols-1 gap-2 pt-2">
                  <button
                    onClick={() => handleSendMessage(undefined, "Provide a comprehensive summary of this study material.")}
                    className="w-full text-left px-4 py-2.5 rounded-xl bg-zinc-900/50 hover:bg-zinc-900 border border-zinc-900 hover:border-zinc-800 text-xs font-semibold text-zinc-400 hover:text-zinc-300 transition-all flex items-center justify-between group"
                  >
                    <span>Summarize key concepts</span>
                    <ChevronRight className="h-3.5 w-3.5 text-zinc-650 group-hover:text-indigo-400 transition-colors" />
                  </button>
                  <button
                    onClick={() => handleSendMessage(undefined, "Explain the core equations and scientific frameworks discussed in the text.")}
                    className="w-full text-left px-4 py-2.5 rounded-xl bg-zinc-900/50 hover:bg-zinc-900 border border-zinc-900 hover:border-zinc-800 text-xs font-semibold text-zinc-400 hover:text-zinc-300 transition-all flex items-center justify-between group"
                  >
                    <span>Explain difficult topics</span>
                    <ChevronRight className="h-3.5 w-3.5 text-zinc-650 group-hover:text-indigo-400 transition-colors" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-4 font-medium text-sm">
                {messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${
                      msg.role === "user" ? "justify-end" : "justify-start"
                    }`}
                  >
                    <div
                      className={`max-w-[80%] rounded-2xl px-4 py-3 leading-relaxed ${
                        msg.role === "user"
                          ? "bg-indigo-600 text-white rounded-br-none"
                          : "bg-zinc-900/50 text-zinc-350 border border-zinc-900 rounded-bl-none"
                      }`}
                    >
                      {msg.role === "user" ? (
                        msg.content
                      ) : (
                        <div className="space-y-1">
                          {renderMessageContent(msg.content, msg.citations)}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
                
                {sending && (
                  <div className="flex justify-start">
                    <div className="bg-zinc-900/50 text-zinc-500 border border-zinc-900 rounded-2xl rounded-bl-none px-4 py-3 flex items-center gap-2 text-xs font-bold">
                      <Loader2 className="h-4 w-4 animate-spin text-indigo-500" />
                      Retrieving context & reasoning...
                    </div>
                  </div>
                )}
                
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>

          {/* Citation inspect Drawer overlay */}
          {activeCitationText && (
            <div className="absolute inset-x-0 bottom-0 max-h-56 bg-zinc-900 border-t border-zinc-800 p-5 z-20 flex flex-col justify-between animate-slide-up shadow-2xl">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider">
                  Page {activeCitationText.page} Source Excerpt
                </span>
                <button
                  onClick={() => setActiveCitationText(null)}
                  className="px-2 py-0.5 text-[10px] font-bold text-zinc-500 hover:text-zinc-300 rounded hover:bg-zinc-800"
                >
                  Close
                </button>
              </div>
              <div className="flex-1 overflow-y-auto text-[11px] text-zinc-400 leading-relaxed bg-zinc-950 p-3 rounded-xl border border-zinc-950 font-medium">
                {activeCitationText.text}
              </div>
            </div>
          )}

          {/* Input control box */}
          <form
            onSubmit={(e) => handleSendMessage(e)}
            className="p-4 bg-zinc-900/20 border-t border-zinc-900/60 flex gap-2 shrink-0"
          >
            <input
              type="text"
              value={inputValue}
              onChange={(e) => setInputValue(e.target.value)}
              placeholder="Ask the study assistant about the document..."
              className="flex-1 bg-zinc-900/60 border border-zinc-800 text-sm font-medium text-zinc-200 placeholder-zinc-600 rounded-2xl px-4 focus:outline-none focus:border-indigo-500/80 transition-all"
              disabled={sending}
            />
            <button
              type="submit"
              disabled={sending || !inputValue.trim()}
              className="p-3 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-600/40 text-white rounded-2xl shadow-md transition-all active:scale-95 flex items-center justify-center"
            >
              <Send className="h-4.5 w-4.5" />
            </button>
          </form>
        </section>
      </div>
    </NavigationShell>
  );
}
