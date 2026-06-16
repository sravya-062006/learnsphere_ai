"use client";

import React from "react";
import Link from "next/link";
import { useApp } from "@/context/AppContext";
import {
  GraduationCap,
  MessageSquare,
  Award,
  BookOpen,
  ChevronRight,
  TrendingUp,
  Brain,
} from "lucide-react";

export default function Home() {
  const { user } = useApp();

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 flex flex-col justify-between relative overflow-hidden font-sans">
      {/* Background ambient spots */}
      <div className="absolute top-0 left-1/4 -translate-x-1/2 w-[500px] h-[500px] bg-indigo-500/10 rounded-full blur-[100px] pointer-events-none" />
      <div className="absolute bottom-0 right-1/4 translate-x-1/2 w-[500px] h-[500px] bg-teal-500/5 rounded-full blur-[100px] pointer-events-none" />

      {/* Header navbar */}
      <header className="fixed top-0 left-0 right-0 glass-panel border-b border-zinc-900/60 h-16 flex items-center justify-between px-6 md:px-12 z-50">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-indigo-600/20 text-indigo-400 border border-indigo-500/20">
            <GraduationCap className="h-5 w-5" />
          </div>
          <span className="font-extrabold text-base tracking-tight bg-gradient-to-r from-white via-indigo-200 to-indigo-400 bg-clip-text text-transparent">
            LearnSphere AI
          </span>
        </div>

        <div className="flex items-center gap-4 font-semibold text-sm">
          {user ? (
            <Link
              href="/dashboard"
              className="flex items-center gap-1 px-4 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 shadow-md shadow-indigo-600/10 transition-all active:scale-98"
            >
              Enter Dashboard
              <ChevronRight className="h-4 w-4" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="text-zinc-400 hover:text-zinc-200 transition-colors"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="px-4 py-2 rounded-xl bg-indigo-600 text-white hover:bg-indigo-500 shadow-md shadow-indigo-600/15 transition-all active:scale-98"
              >
                Get Started
              </Link>
            </>
          )}
        </div>
      </header>

      {/* Hero section */}
      <main className="flex-1 pt-32 pb-16 px-6 md:px-12 max-w-5xl mx-auto flex flex-col justify-center items-center text-center">
        {/* Tagline */}
        <div className="inline-flex items-center gap-2 px-3 py-1.5 mb-6 rounded-full bg-zinc-900/80 border border-zinc-800 text-xs font-semibold text-indigo-400 tracking-wide uppercase">
          <Brain className="h-3.5 w-3.5" />
          Interactive AI Study Companion
        </div>

        {/* Hero Title */}
        <h1 className="text-4xl md:text-6xl font-black tracking-tight leading-[1.1] mb-6">
          Transform Static Learning into{" "}
          <span className="bg-gradient-to-r from-indigo-400 via-purple-300 to-teal-400 bg-clip-text text-transparent">
            Conversational Tutors
          </span>
        </h1>

        {/* Hero Subtitle */}
        <p className="text-zinc-400 font-medium text-base md:text-lg max-w-2xl leading-relaxed mb-10">
          LearnSphere AI simplifies preparing for exams. Upload notes, PDFs, or presentations to engage in context-aware RAG chats, generate customized quizzes, and check progress streaks instantly.
        </p>

        {/* Hero CTA buttons */}
        <div className="flex flex-col sm:flex-row gap-4 mb-20 font-bold">
          <Link
            href={user ? "/dashboard" : "/register"}
            className="flex items-center justify-center gap-2 px-8 py-4 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white shadow-xl shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all duration-200 active:scale-98 text-base"
          >
            Start Studying Free
            <ChevronRight className="h-5 w-5" />
          </Link>
          <Link
            href="/login"
            className="flex items-center justify-center gap-2 px-8 py-4 rounded-2xl bg-zinc-900/60 border border-zinc-800 text-zinc-300 hover:text-zinc-100 hover:bg-zinc-900 transition-all duration-200 text-base"
          >
            Explore Demo
          </Link>
        </div>

        {/* Feature showcase grid */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 w-full text-left">
          {/* Card 1 */}
          <div className="glass-panel p-6 rounded-3xl relative border border-zinc-800/80">
            <div className="w-10 h-10 rounded-2xl bg-indigo-500/10 text-indigo-400 flex items-center justify-center border border-indigo-500/20 mb-4">
              <MessageSquare className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-lg text-zinc-100 mb-2">
              Context-Aware Study Chat
            </h3>
            <p className="text-sm text-zinc-500 font-medium leading-relaxed">
              Ask deep questions directly from your materials. Get citation-based responses linked back to specific PDF pages to build absolute trust.
            </p>
          </div>

          {/* Card 2 */}
          <div className="glass-panel p-6 rounded-3xl relative border border-zinc-800/80">
            <div className="w-10 h-10 rounded-2xl bg-purple-500/10 text-purple-400 flex items-center justify-center border border-purple-500/20 mb-4">
              <Award className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-lg text-zinc-100 mb-2">
              Smart Quiz Generator
            </h3>
            <p className="text-sm text-zinc-500 font-medium leading-relaxed">
              Instantly create MCQs, True/False, or Short Answer assessments from document text to self-test concepts and reinforce retention.
            </p>
          </div>

          {/* Card 3 */}
          <div className="glass-panel p-6 rounded-3xl relative border border-zinc-800/80">
            <div className="w-10 h-10 rounded-2xl bg-teal-500/10 text-teal-400 flex items-center justify-center border border-teal-500/20 mb-4">
              <BookOpen className="h-5 w-5" />
            </div>
            <h3 className="font-bold text-lg text-zinc-100 mb-2">
              Intelligent Summaries
            </h3>
            <p className="text-sm text-zinc-500 font-medium leading-relaxed">
              Generate full document-level summaries and structured chapter/topic breakdowns for quick revisions without reading hundreds of pages.
            </p>
          </div>
        </div>

        {/* Secondary Info */}
        <div className="mt-20 flex flex-col md:flex-row items-center gap-8 justify-between w-full p-8 rounded-3xl border border-indigo-500/10 bg-indigo-500/2/80 backdrop-blur-md">
          <div className="flex gap-4 items-start text-left max-w-lg">
            <div className="p-3 bg-indigo-500/10 rounded-2xl text-indigo-400 border border-indigo-500/20 shrink-0 mt-0.5">
              <TrendingUp className="h-6 w-6" />
            </div>
            <div>
              <h4 className="font-bold text-base text-zinc-200">
                Personalized Revision Recommendations
              </h4>
              <p className="text-xs text-zinc-500 font-medium leading-relaxed mt-1">
                The platform analyzes your performance across custom quiz attempts and automatically populates study guidelines pointing to subjects that need focus.
              </p>
            </div>
          </div>
          <Link
            href="/register"
            className="flex items-center gap-1 px-5 py-3 rounded-2xl bg-zinc-900 border border-zinc-800 hover:bg-zinc-850 transition-all font-semibold text-sm shrink-0"
          >
            Create Free Account
            <ChevronRight className="h-4 w-4 text-indigo-400" />
          </Link>
        </div>
      </main>

      {/* Footer */}
      <footer className="w-full text-center py-6 text-xs text-zinc-700 border-t border-zinc-900/60 font-medium">
        LearnSphere AI study assistant — Designed to simplify exam preparations.
      </footer>
    </div>
  );
}
