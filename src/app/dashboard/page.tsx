"use client";

import React, { useState, useEffect, useRef } from "react";
import NavigationShell from "@/components/NavigationShell";
import { useApp } from "@/context/AppContext";
import {
  FileText,
  Upload,
  Calendar,
  Flame,
  Award,
  BookOpen,
  ArrowRight,
  CheckCircle,
  Clock,
  Loader2,
  Trash,
  ChevronDown,
  ChevronUp,
} from "lucide-react";
import Link from "next/link";

interface Document {
  id: string;
  name: string;
  fileSize: number;
  summary: string;
  chapters: { title: string; content: string }[];
  createdAt: string;
}

interface Recommendation {
  id: string;
  topic: string;
  reason: string;
  isCompleted: boolean;
}

interface StatsData {
  documentCount: number;
  totalStudyMinutes: number;
  quizzesCompleted: number;
  averageScorePercent: number;
  recommendations: Recommendation[];
  recentDocuments: Omit<Document, "summary" | "chapters">[];
  dailyChartData: { day: string; minutes: number }[];
}

export default function DashboardPage() {
  const { user, apiKey } = useApp();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // States
  const [stats, setStats] = useState<StatsData | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const [selectedDocForSummary, setSelectedDocForSummary] = useState<Document | null>(null);
  const [documents, setDocuments] = useState<Document[]>([]);

  // Load stats and documents
  const fetchData = async () => {
    try {
      // Fetch stats
      const statsRes = await fetch("/api/stats");
      if (statsRes.ok) {
        const statsData = await statsRes.json();
        setStats(statsData);
      }

      // Fetch full documents list (for detailed displays like summaries)
      const docsRes = await fetch("/api/documents");
      if (docsRes.ok) {
        const docsData = await docsRes.json();
        setDocuments(docsData.documents);
      }
    } catch (error) {
      console.error("Error loading dashboard data:", error);
    } finally {
      setLoadingStats(false);
    }
  };

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  // Handle PDF Upload
  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".pdf")) {
      setUploadError("Only PDF files are supported.");
      return;
    }

    setUploading(true);
    setUploadError("");
    setUploadSuccess("");

    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/documents", {
        method: "POST",
        headers: {
          ...(apiKey ? { "x-gemini-key": apiKey } : {}),
        },
        body: formData,
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "Upload failed");
      }

      setUploadSuccess(`"${file.name}" uploaded and summarized successfully!`);
      if (fileInputRef.current) fileInputRef.current.value = "";
      
      // Reload stats and documents
      fetchData();
    } catch (err: any) {
      setUploadError(err.message || "Failed to process PDF. Please check file structure.");
    } finally {
      setUploading(false);
    }
  };

  // Mark recommendation as completed
  const handleCompleteRecommendation = async (recId: string) => {
    try {
      const res = await fetch("/api/stats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ recommendationId: recId, isCompleted: true }),
      });

      if (res.ok) {
        // Optimistically update local state
        if (stats) {
          setStats({
            ...stats,
            recommendations: stats.recommendations.filter((r) => r.id !== recId),
          });
        }
      }
    } catch (err) {
      console.error("Error completing recommendation:", err);
    }
  };

  // Format bytes to readable string
  const formatBytes = (bytes: number) => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const dm = 1;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(dm)) + " " + sizes[i];
  };

  return (
    <NavigationShell>
      <div className="space-y-8 animate-fade-in">
        {/* User Greeting header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-zinc-900 pb-6">
          <div>
            <h1 className="text-3xl font-black bg-gradient-to-r from-white via-zinc-200 to-zinc-400 bg-clip-text text-transparent">
              Hello, {user?.name || "Student"}!
            </h1>
            <p className="text-sm text-zinc-500 font-medium mt-1">
              Ready to crush your exams? Select a document or upload notes below to begin.
            </p>
          </div>
          <div className="flex items-center gap-3 bg-zinc-900/60 border border-zinc-800/80 px-4 py-2.5 rounded-2xl shrink-0">
            <Flame className="h-5 w-5 text-amber-500 fill-amber-500/10" />
            <div>
              <p className="text-xs text-zinc-500 font-bold uppercase tracking-wider">
                Study Streak
              </p>
              <p className="text-sm font-extrabold text-zinc-200">3 Days Active</p>
            </div>
          </div>
        </div>

        {/* Stats Row */}
        {loadingStats ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="h-28 glass-panel rounded-3xl animate-pulse" />
            ))}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {/* Card 1: Study Time */}
            <div className="glass-panel p-5 rounded-3xl relative overflow-hidden group border border-zinc-800/80 hover:border-indigo-500/20 transition-all duration-300">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">
                  Total Study Time
                </span>
                <Clock className="h-5 w-5 text-indigo-400" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-white">
                  {Math.round(stats?.totalStudyMinutes || 0)}
                </span>
                <span className="text-sm font-semibold text-zinc-500">mins</span>
              </div>
              <div className="mt-2 text-xs font-medium text-zinc-600">
                Logged automatically via session activities
              </div>
            </div>

            {/* Card 2: Documents Count */}
            <div className="glass-panel p-5 rounded-3xl relative overflow-hidden group border border-zinc-800/80 hover:border-purple-500/20 transition-all duration-300">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">
                  Uploaded Materials
                </span>
                <FileText className="h-5 w-5 text-purple-400" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-white">
                  {stats?.documentCount || 0}
                </span>
                <span className="text-sm font-semibold text-zinc-500">PDFs</span>
              </div>
              <div className="mt-2 text-xs font-medium text-zinc-600">
                Fully chunked & ready for RAG searches
              </div>
            </div>

            {/* Card 3: Quizzes Completed */}
            <div className="glass-panel p-5 rounded-3xl relative overflow-hidden group border border-zinc-800/80 hover:border-teal-500/20 transition-all duration-300">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">
                  Quizzes Taken
                </span>
                <Award className="h-5 w-5 text-teal-400" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-white">
                  {stats?.quizzesCompleted || 0}
                </span>
                <span className="text-sm font-semibold text-zinc-500">completed</span>
              </div>
              <div className="mt-2 text-xs font-medium text-zinc-600">
                Across MCQ, True/False & Short Answer
              </div>
            </div>

            {/* Card 4: Avg Score */}
            <div className="glass-panel p-5 rounded-3xl relative overflow-hidden group border border-zinc-800/80 hover:border-amber-500/20 transition-all duration-300">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-zinc-500 uppercase tracking-wider">
                  Avg. Assessment Score
                </span>
                <Flame className="h-5 w-5 text-amber-400" />
              </div>
              <div className="mt-3 flex items-baseline gap-2">
                <span className="text-3xl font-black text-white">
                  {stats?.averageScorePercent || 0}%
                </span>
                <span className="text-sm font-semibold text-zinc-500">mastery</span>
              </div>
              <div className="mt-2 text-xs font-medium text-zinc-600">
                Aim for 80% to clear revision alerts
              </div>
            </div>
          </div>
        )}

        {/* Content Section Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Left Column: Upload & Recent files (Span 2) */}
          <div className="lg:col-span-2 space-y-8">
            {/* Upload Box */}
            <div className="glass-panel p-6 rounded-3xl border border-zinc-800/80">
              <h3 className="font-extrabold text-base text-zinc-200 mb-4 flex items-center gap-2">
                <Upload className="h-4.5 w-4.5 text-indigo-400" />
                Upload New Study Material
              </h3>

              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-zinc-800 hover:border-indigo-500/50 rounded-2xl p-8 text-center cursor-pointer bg-zinc-900/20 hover:bg-zinc-900/40 transition-all duration-200 flex flex-col items-center justify-center group"
              >
                <input
                  type="file"
                  ref={fileInputRef}
                  onChange={handleFileUpload}
                  accept=".pdf"
                  className="hidden"
                  disabled={uploading}
                />
                
                {uploading ? (
                  <Loader2 className="h-8 w-8 text-indigo-500 animate-spin mb-3" />
                ) : (
                  <Upload className="h-8 w-8 text-zinc-500 group-hover:text-indigo-400 mb-3 transition-colors" />
                )}

                <p className="text-sm font-bold text-zinc-300">
                  {uploading ? "Analyzing & Chunking PDF..." : "Drag & Drop or Click to Upload PDF"}
                </p>
                <p className="text-xs text-zinc-500 mt-1 font-medium">
                  We parse pages, extract chunks, and generate chapter summaries instantly.
                </p>
              </div>

              {uploadError && (
                <div className="mt-4 p-3.5 rounded-xl bg-red-500/10 border border-red-500/20 text-xs font-semibold text-red-400 text-center animate-shake">
                  {uploadError}
                </div>
              )}

              {uploadSuccess && (
                <div className="mt-4 p-3.5 rounded-xl bg-teal-500/10 border border-teal-500/20 text-xs font-semibold text-teal-400 text-center">
                  {uploadSuccess}
                </div>
              )}
            </div>

            {/* Recent Documents list */}
            <div className="glass-panel p-6 rounded-3xl border border-zinc-800/80">
              <h3 className="font-extrabold text-base text-zinc-200 mb-4 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <FileText className="h-4.5 w-4.5 text-indigo-400" />
                  Uploaded Resources
                </span>
                <span className="text-xs text-zinc-500 font-bold">
                  {documents.length} Files Total
                </span>
              </h3>

              {documents.length === 0 ? (
                <div className="text-center py-10 rounded-2xl bg-zinc-900/20 border border-zinc-900 border-dashed text-sm font-semibold text-zinc-600">
                  No materials uploaded yet. Upload a PDF above to begin.
                </div>
              ) : (
                <div className="space-y-3">
                  {documents.map((doc) => {
                    const isSummaryOpen = selectedDocForSummary?.id === doc.id;
                    return (
                      <div
                        key={doc.id}
                        className="rounded-2xl border border-zinc-900 bg-zinc-900/20 hover:bg-zinc-900/40 p-4 transition-all duration-200"
                      >
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="p-2 rounded-xl bg-zinc-950 text-indigo-400 border border-zinc-800 shrink-0">
                              <FileText className="h-5 w-5" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-sm font-bold text-zinc-200 truncate pr-2">
                                {doc.name}
                              </p>
                              <p className="text-xs text-zinc-500 font-medium mt-0.5">
                                {formatBytes(doc.fileSize)} • Uploaded{" "}
                                {new Date(doc.createdAt).toLocaleDateString()}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              onClick={() =>
                                setSelectedDocForSummary(isSummaryOpen ? null : doc)
                              }
                              className="px-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-850 hover:border-zinc-700 text-xs font-semibold text-zinc-400 hover:text-zinc-200 transition-all flex items-center gap-1.5"
                            >
                              Summary
                              {isSummaryOpen ? (
                                <ChevronUp className="h-3.5 w-3.5" />
                              ) : (
                                <ChevronDown className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <Link
                              href={`/chat?doc=${doc.id}`}
                              className="px-3.5 py-1.5 rounded-lg bg-indigo-600/10 hover:bg-indigo-600 text-indigo-400 hover:text-white border border-indigo-500/20 text-xs font-bold transition-all"
                            >
                              Chat
                            </Link>
                            <Link
                              href={`/quizzes?doc=${doc.id}`}
                              className="px-3.5 py-1.5 rounded-lg bg-purple-600/10 hover:bg-purple-600 text-purple-400 hover:text-white border border-purple-500/20 text-xs font-bold transition-all"
                            >
                              Quiz
                            </Link>
                          </div>
                        </div>

                        {/* Collapsible Summary section */}
                        {isSummaryOpen && (
                          <div className="mt-4 border-t border-zinc-850 pt-4 space-y-4 animate-fade-in">
                            <div>
                              <h4 className="text-xs font-bold text-indigo-400 uppercase tracking-wider mb-1">
                                Executive Summary
                              </h4>
                              <p className="text-xs text-zinc-400 font-medium leading-relaxed bg-zinc-950/40 p-3 rounded-xl border border-zinc-900">
                                {doc.summary}
                              </p>
                            </div>

                            {doc.chapters && doc.chapters.length > 0 && (
                              <div className="space-y-2">
                                <h4 className="text-xs font-bold text-purple-400 uppercase tracking-wider">
                                  Chapter Breakdown
                                </h4>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                  {doc.chapters.map((chap, idx) => (
                                    <div
                                      key={idx}
                                      className="p-3 rounded-xl bg-zinc-950 border border-zinc-900"
                                    >
                                      <h5 className="text-xs font-bold text-zinc-300 truncate">
                                        {chap.title}
                                      </h5>
                                      <p className="text-[11px] text-zinc-500 leading-normal mt-1 line-clamp-4 font-medium">
                                        {chap.content}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right Column: Recommendations & Daily Chart */}
          <div className="space-y-8">
            {/* Recommendations Panel */}
            <div className="glass-panel p-6 rounded-3xl border border-zinc-800/80">
              <h3 className="font-extrabold text-base text-zinc-200 mb-4 flex items-center gap-2">
                <BookOpen className="h-4.5 w-4.5 text-indigo-400" />
                Adaptive Revision Topics
              </h3>

              {stats?.recommendations && stats.recommendations.length > 0 ? (
                <div className="space-y-3">
                  {stats.recommendations.map((rec) => (
                    <div
                      key={rec.id}
                      className="p-4 rounded-2xl bg-zinc-900/20 border border-zinc-900 flex gap-3 items-start group relative hover:border-indigo-500/10 transition-colors"
                    >
                      <button
                        onClick={() => handleCompleteRecommendation(rec.id)}
                        className="text-zinc-600 hover:text-teal-400 shrink-0 mt-0.5 transition-colors"
                        title="Mark revised"
                      >
                        <CheckCircle className="h-5 w-5" />
                      </button>
                      <div>
                        <h4 className="text-xs font-bold text-zinc-200">{rec.topic}</h4>
                        <p className="text-[11px] text-zinc-500 font-medium mt-0.5 leading-relaxed">
                          {rec.reason}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-6 rounded-2xl bg-zinc-900/10 border border-zinc-900 border-dashed text-xs font-semibold text-zinc-600">
                  You are all caught up! Work on custom quizzes to populate customized guidelines here.
                </div>
              )}
            </div>

            {/* Daily study minutes chart */}
            <div className="glass-panel p-6 rounded-3xl border border-zinc-800/80">
              <h3 className="font-extrabold text-base text-zinc-200 mb-4 flex items-center justify-between">
                <span className="flex items-center gap-2">
                  <Calendar className="h-4.5 w-4.5 text-indigo-400" />
                  Study Analytics
                </span>
                <span className="text-xs text-zinc-500 font-bold uppercase">7 Days</span>
              </h3>

              {stats?.dailyChartData && stats.dailyChartData.length > 0 ? (
                <div className="relative">
                  {/* SVG Custom Chart */}
                  <svg
                    viewBox="0 0 300 120"
                    className="w-full h-auto text-indigo-500 overflow-visible mt-2"
                  >
                    {/* Grid lines */}
                    <line x1="0" y1="20" x2="300" y2="20" stroke="#1f1f2e" strokeWidth="1" strokeDasharray="3" />
                    <line x1="0" y1="50" x2="300" y2="50" stroke="#1f1f2e" strokeWidth="1" strokeDasharray="3" />
                    <line x1="0" y1="80" x2="300" y2="80" stroke="#1f1f2e" strokeWidth="1" strokeDasharray="3" />
                    <line x1="0" y1="100" x2="300" y2="100" stroke="#2a2a3e" strokeWidth="1" />

                    {/* Chart bars */}
                    {stats.dailyChartData.map((item, index) => {
                      const barWidth = 24;
                      const gap = 16;
                      const x = index * (barWidth + gap) + 12;
                      const maxVal = Math.max(...stats.dailyChartData.map(d => d.minutes), 10);
                      const height = (item.minutes / maxVal) * 80;
                      const y = 100 - height;

                      return (
                        <g key={index} className="group/bar">
                          {/* Hover Tooltip background */}
                          <rect
                            x={x - 6}
                            y={Math.max(y - 20, 0)}
                            width={barWidth + 12}
                            height="16"
                            rx="4"
                            className="fill-zinc-900 opacity-0 group-hover/bar:opacity-100 transition-opacity"
                          />
                          <text
                            x={x + barWidth / 2}
                            y={Math.max(y - 8, 12)}
                            textAnchor="middle"
                            fontSize="8"
                            fontWeight="bold"
                            fill="#fafafa"
                            className="opacity-0 group-hover/bar:opacity-100 transition-opacity"
                          >
                            {item.minutes}m
                          </text>

                          {/* Bar */}
                          <rect
                            x={x}
                            y={y}
                            width={barWidth}
                            height={height}
                            rx="4"
                            className="fill-indigo-600 group-hover/bar:fill-indigo-400 transition-colors"
                          />
                          
                          {/* Label */}
                          <text
                            x={x + barWidth / 2}
                            y="115"
                            textAnchor="middle"
                            fontSize="8"
                            fontWeight="bold"
                            fill="#52525b"
                          >
                            {item.day}
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                </div>
              ) : (
                <div className="h-32 flex items-center justify-center text-xs font-semibold text-zinc-600">
                  Generating study charts...
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </NavigationShell>
  );
}
