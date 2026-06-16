"use client";

import React, { useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useApp } from "@/context/AppContext";
import {
  LayoutDashboard,
  MessageSquare,
  Award,
  Settings,
  LogOut,
  Menu,
  X,
  GraduationCap,
} from "lucide-react";
import Link from "next/link";

export default function NavigationShell({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useApp();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const menuItems = [
    { name: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    { name: "Study Chat", href: "/chat", icon: MessageSquare },
    { name: "Quizzes", href: "/quizzes", icon: Award },
    { name: "Settings", href: "/settings", icon: Settings },
  ];

  return (
    <div className="flex min-h-screen bg-zinc-950">
      {/* Desktop Sidebar */}
      <aside className="hidden md:flex flex-col w-64 glass-panel border-r border-zinc-800/80 p-5 shrink-0 z-30">
        {/* Brand */}
        <div className="flex items-center gap-3 px-2 py-4 mb-8">
          <div className="p-2 rounded-xl bg-indigo-600/20 text-indigo-400 border border-indigo-500/20 shadow-inner">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-extrabold text-lg tracking-tight bg-gradient-to-r from-white via-indigo-200 to-indigo-400 bg-clip-text text-transparent">
              LearnSphere AI
            </h1>
            <span className="text-xs text-zinc-500 font-semibold tracking-wider uppercase">
              Study Hub
            </span>
          </div>
        </div>

        {/* Menu Navigation */}
        <nav className="flex-1 space-y-1.5">
          {menuItems.map((item) => {
            const isActive = pathname === item.href;
            const Icon = item.icon;
            return (
              <Link
                key={item.name}
                href={item.href}
                className={`flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 ${
                  isActive
                    ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20 border-l-2 border-indigo-400"
                    : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-900/60"
                }`}
              >
                <Icon className={`h-4 w-4 ${isActive ? "text-white" : "text-zinc-500"}`} />
                {item.name}
              </Link>
            );
          })}
        </nav>

        {/* User Info & Logout */}
        <div className="border-t border-zinc-800/60 pt-4 mt-auto">
          {user && (
            <div className="px-2 mb-3">
              <p className="text-sm font-semibold text-zinc-200 truncate">{user.name}</p>
              <p className="text-xs text-zinc-500 truncate">{user.email}</p>
            </div>
          )}
          <button
            onClick={() => logout()}
            className="flex w-full items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium text-red-400 hover:text-red-300 hover:bg-red-500/10 transition-all duration-200"
          >
            <LogOut className="h-4 w-4" />
            Logout
          </button>
        </div>
      </aside>

      {/* Mobile Top Nav */}
      <div className="flex md:hidden fixed top-0 left-0 right-0 h-16 glass-panel border-b border-zinc-800/80 items-center justify-between px-5 z-40">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-5 w-5 text-indigo-400" />
          <span className="font-extrabold text-sm tracking-tight bg-gradient-to-r from-white via-indigo-200 to-indigo-400 bg-clip-text text-transparent">
            LearnSphere AI
          </span>
        </div>
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 rounded-xl text-zinc-400 hover:bg-zinc-900/80"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden fixed inset-0 bg-black/90 backdrop-blur-md z-30 pt-20 px-6 flex flex-col justify-between pb-8">
          <nav className="space-y-3">
            {menuItems.map((item) => {
              const isActive = pathname === item.href;
              const Icon = item.icon;
              return (
                <Link
                  key={item.name}
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className={`flex items-center gap-4 px-4 py-3.5 rounded-2xl text-base font-semibold ${
                    isActive
                      ? "bg-indigo-600 text-white shadow-lg shadow-indigo-600/20"
                      : "text-zinc-400 hover:text-zinc-200"
                  }`}
                >
                  <Icon className="h-5 w-5" />
                  {item.name}
                </Link>
              );
            })}
          </nav>

          <div className="border-t border-zinc-850 pt-5 space-y-4">
            {user && (
              <div className="px-4">
                <p className="text-base font-bold text-zinc-200">{user.name}</p>
                <p className="text-sm text-zinc-500">{user.email}</p>
              </div>
            )}
            <button
              onClick={() => {
                setMobileMenuOpen(false);
                logout();
              }}
              className="flex w-full items-center gap-4 px-4 py-3.5 rounded-2xl text-base font-semibold text-red-400 hover:bg-red-500/10"
            >
              <LogOut className="h-5 w-5" />
              Logout
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area */}
      <main className="flex-1 min-w-0 md:pl-0 pt-16 md:pt-0 overflow-y-auto max-h-screen">
        <div className="p-6 md:p-10 max-w-7xl mx-auto w-full min-h-full flex flex-col justify-between">
          <div className="flex-1 flex flex-col justify-start">
            {children}
          </div>
          <footer className="mt-16 text-center text-xs text-zinc-600 border-t border-zinc-900/60 pt-6 font-medium">
            LearnSphere AI Study Assistant © {new Date().getFullYear()} — Made for Students, powered by Gemini.
          </footer>
        </div>
      </main>
    </div>
  );
}
