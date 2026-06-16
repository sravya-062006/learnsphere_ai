"use client";

import React, { useState, useEffect } from "react";
import NavigationShell from "@/components/NavigationShell";
import { useApp } from "@/context/AppContext";
import {
  Key,
  Database,
  CheckCircle2,
  AlertTriangle,
  Trash2,
  FileText,
  Loader2,
  Lock,
} from "lucide-react";

interface Document {
  id: string;
  name: string;
  fileSize: number;
  createdAt: string;
}

export default function SettingsPage() {
  const { apiKey, setApiKey } = useApp();
  
  // Local states
  const [localKey, setLocalKey] = useState("");
  const [isSaved, setIsSaved] = useState(false);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  useEffect(() => {
    setLocalKey(apiKey);
  }, [apiKey]);

  const fetchDocs = async () => {
    try {
      const res = await fetch("/api/documents");
      if (res.ok) {
        const data = await res.json();
        setDocuments(data.documents);
      }
    } catch (err) {
      console.error("Error loading documents:", err);
    } finally {
      setLoadingDocs(false);
    }
  };

  useEffect(() => {
    fetchDocs();
  }, []);

  const handleSaveKey = (e: React.FormEvent) => {
    e.preventDefault();
    setApiKey(localKey.trim());
    setIsSaved(true);
    setTimeout(() => setIsSaved(false), 3000);
  };

  const handleClearKey = () => {
    setApiKey("");
    setLocalKey("");
  };

  const handleDeleteDoc = async (id: string) => {
    setDeletingId(id);
    try {
      const res = await fetch(`/api/documents/${id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        // Reload documents list
        setDocuments(documents.filter((d) => d.id !== id));
      }
    } catch (err) {
      console.error("Error deleting document:", err);
    } finally {
      setDeletingId(null);
    }
  };

  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    return (bytes / k).toFixed(1) + " KB";
  };

  return (
    <NavigationShell>
      <div className="space-y-8 animate-fade-in">
        {/* Header */}
        <div className="border-b border-zinc-900 pb-6">
          <h1 className="text-3xl font-black bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
            System Settings
          </h1>
          <p className="text-sm text-zinc-500 font-medium mt-1">
            Configure Gemini AI API keys, view platform status, and manage workspace documents.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left: Key & DB configuration (Span 2) */}
          <div className="lg:col-span-2 space-y-8">
            {/* API Key Form */}
            <div className="glass-panel p-6 rounded-3xl border border-zinc-800/80">
              <h3 className="font-extrabold text-base text-zinc-200 mb-2 flex items-center gap-2">
                <Key className="h-4.5 w-4.5 text-indigo-400" />
                Gemini API Credentials
              </h3>
              <p className="text-xs text-zinc-500 font-medium leading-relaxed mb-6">
                LearnSphere uses the Gemini 1.5 Flash LLM. You can configure a personal key. It is saved only in your browser's local storage and is sent securely in request headers.
              </p>

              <form onSubmit={handleSaveKey} className="space-y-4">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-zinc-400 uppercase tracking-wider pl-1">
                    Gemini API Key
                  </label>
                  <div className="relative">
                    <Lock className="absolute left-4 top-1/2 -translate-y-1/2 h-4.5 w-4.5 text-zinc-500" />
                    <input
                      type="password"
                      value={localKey}
                      onChange={(e) => setLocalKey(e.target.value)}
                      placeholder="AIzaSy..."
                      className="w-full pl-11 pr-24 py-3 rounded-2xl bg-zinc-900/60 border border-zinc-800 text-zinc-100 placeholder-zinc-650 focus:outline-none focus:border-indigo-500/80 transition-all font-mono text-sm"
                    />
                    {localKey && (
                      <button
                        type="button"
                        onClick={handleClearKey}
                        className="absolute right-3 top-1/2 -translate-y-1/2 px-2.5 py-1 text-[10px] font-bold text-red-400 hover:text-red-300 rounded-lg hover:bg-red-500/10 transition-all"
                      >
                        Clear Key
                      </button>
                    )}
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-2">
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 font-bold text-xs text-white transition-all shadow-md shadow-indigo-600/10 active:scale-98"
                  >
                    Save API Key
                  </button>
                </div>
              </form>

              {isSaved && (
                <div className="mt-4 p-3 rounded-xl bg-teal-500/10 border border-teal-500/20 text-xs font-semibold text-teal-400 text-center animate-fade-in">
                  API Key updated and cached successfully!
                </div>
              )}
            </div>

            {/* Document Manager Table */}
            <div className="glass-panel p-6 rounded-3xl border border-zinc-800/80">
              <h3 className="font-extrabold text-base text-zinc-200 mb-4 flex items-center gap-2">
                <FileText className="h-4.5 w-4.5 text-indigo-400" />
                Manage Study Materials
              </h3>

              {loadingDocs ? (
                <div className="flex justify-center items-center py-8">
                  <Loader2 className="h-6 w-6 text-indigo-500 animate-spin" />
                </div>
              ) : documents.length === 0 ? (
                <div className="text-center py-8 bg-zinc-900/10 border border-zinc-900 border-dashed rounded-2xl text-xs font-semibold text-zinc-600">
                  No materials inside the workspace to manage.
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-zinc-900 text-zinc-500 font-bold uppercase tracking-wider">
                        <th className="pb-3 pl-2">Resource Name</th>
                        <th className="pb-3">Size</th>
                        <th className="pb-3">Created</th>
                        <th className="pb-3 text-right pr-2">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-900/60">
                      {documents.map((doc) => (
                        <tr key={doc.id} className="hover:bg-zinc-900/20 group">
                          <td className="py-3 pl-2 font-bold text-zinc-350 max-w-[200px] truncate">
                            {doc.name}
                          </td>
                          <td className="py-3 text-zinc-500 font-medium">
                            {formatBytes(doc.fileSize)}
                          </td>
                          <td className="py-3 text-zinc-500 font-medium">
                            {new Date(doc.createdAt).toLocaleDateString()}
                          </td>
                          <td className="py-3 text-right pr-2">
                            <button
                              onClick={() => handleDeleteDoc(doc.id)}
                              disabled={deletingId === doc.id}
                              className="p-1.5 rounded-lg text-red-500 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                              title="Delete permanently"
                            >
                              {deletingId === doc.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>

          {/* Right: Engine status info */}
          <div className="space-y-8">
            <div className="glass-panel p-6 rounded-3xl border border-zinc-800/80">
              <h3 className="font-extrabold text-base text-zinc-200 mb-4 flex items-center gap-2">
                <Database className="h-4.5 w-4.5 text-indigo-400" />
                Connection Profile
              </h3>

              <div className="space-y-4">
                {/* SQLite Status */}
                <div className="flex justify-between items-center bg-zinc-900/30 p-3 rounded-2xl border border-zinc-900">
                  <div className="flex gap-2.5 items-center">
                    <Database className="h-5 w-5 text-indigo-400" />
                    <div>
                      <h4 className="text-xs font-bold text-zinc-200">SQLite Database</h4>
                      <p className="text-[10px] text-zinc-500 font-semibold mt-0.5">dev.db</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20 text-[10px] font-bold">
                    <CheckCircle2 className="h-3 w-3" />
                    Connected
                  </div>
                </div>

                {/* AI Mode Status */}
                <div className="flex justify-between items-center bg-zinc-900/30 p-3 rounded-2xl border border-zinc-900">
                  <div className="flex gap-2.5 items-center">
                    <Database className="h-5 w-5 text-indigo-400" />
                    <div>
                      <h4 className="text-xs font-bold text-zinc-200">AI Core Services</h4>
                      <p className="text-[10px] text-zinc-500 font-semibold mt-0.5">
                        {apiKey ? "Gemini-1.5-Flash" : "Offline Keyword RAG"}
                      </p>
                    </div>
                  </div>
                  {apiKey ? (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-teal-500/10 text-teal-400 border border-teal-500/20 text-[10px] font-bold">
                      <CheckCircle2 className="h-3 w-3" />
                      Active
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-500 border border-amber-500/20 text-[10px] font-bold">
                      <AlertTriangle className="h-3 w-3 animate-pulse" />
                      Local RAG
                    </div>
                  )}
                </div>
              </div>

              {/* Status explanation block */}
              {!apiKey && (
                <div className="mt-6 p-4 rounded-2xl bg-amber-500/5 border border-amber-500/10 text-xs text-amber-500/90 font-medium leading-relaxed">
                  <strong>Notice:</strong> LearnSphere is currently operating in local mode. Document summary extraction, chat retrieval, and quiz setups will use local string token-matching. To activate full generative reasoning, add a Gemini Key.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </NavigationShell>
  );
}
