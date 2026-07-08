'use client';

import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { Users, Zap, GitMerge, FileText, ArrowRight, Shield } from 'lucide-react';

export default function Home() {
  const { user } = useAuth();

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-slate-950 relative overflow-hidden">
      {/* Background radial glow */}
      <div className="absolute top-[-20%] left-[-10%] w-[600px] h-[600px] rounded-full bg-emerald-500/10 blur-[120px] pointer-events-none"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] rounded-full bg-blue-500/10 blur-[120px] pointer-events-none"></div>

      {/* Header */}
      <header className="w-full max-w-7xl mx-auto px-6 py-6 flex items-center justify-between z-10 border-b border-slate-900">
        <div className="flex items-center gap-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-lg shadow-emerald-500/20">
            <span className="font-bold text-slate-950 text-xl tracking-tight">RC</span>
          </div>
          <div>
            <span className="font-bold text-xl text-white tracking-tight">REAL-TIME <span className="text-emerald-400">COLLAB</span></span>
            <span className="text-xs block text-slate-500 tracking-widest uppercase">Studio</span>
          </div>
        </div>
        
        <nav className="flex items-center gap-4">
          {user ? (
            <Link
              href="/dashboard"
              className="px-5 py-2.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-200 hover:text-white hover:bg-slate-850 hover:border-slate-700 transition duration-200 flex items-center gap-2 text-sm font-medium"
            >
              Go to Dashboard
              <ArrowRight className="w-4 h-4 text-emerald-400" />
            </Link>
          ) : (
            <>
              <Link
                href="/login"
                className="text-slate-400 hover:text-white text-sm font-medium transition"
              >
                Sign In
              </Link>
              <Link
                href="/register"
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 text-sm font-semibold shadow-lg shadow-emerald-500/10 transition duration-200"
              >
                Get Started
              </Link>
            </>
          )}
        </nav>
      </header>

      {/* Hero Section */}
      <main className="flex-1 flex flex-col items-center justify-center max-w-7xl mx-auto px-6 py-16 text-center z-10">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold mb-6 tracking-wide uppercase animate-pulse">
          <Zap className="w-3.5 h-3.5" /> WebSockets Powered Collaboration
        </div>
        
        <h1 className="text-5xl md:text-7xl font-extrabold text-white tracking-tight leading-tight max-w-4xl">
          Collaborate on Documents <br />
          <span className="bg-gradient-to-r from-emerald-400 via-teal-400 to-blue-400 bg-clip-text text-transparent">
            in Absolute Real-Time
          </span>
        </h1>
        
        <p className="text-slate-400 text-lg md:text-xl mt-6 max-w-2xl leading-relaxed">
          Create, edit, and share rich-text documents. Track user cursors in real-time, restore previous versions, and assign specific editor/viewer permissions.
        </p>

        <div className="mt-10 flex flex-wrap gap-4 justify-center">
          {user ? (
            <Link
              href="/dashboard"
              className="px-8 py-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold shadow-xl shadow-emerald-500/20 transition duration-200 flex items-center gap-2 text-base"
            >
              Enter Workspace
              <ArrowRight className="w-5 h-5 text-slate-950" />
            </Link>
          ) : (
            <>
              <Link
                href="/register"
                className="px-8 py-4 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold shadow-xl shadow-emerald-500/20 transition duration-200 flex items-center gap-2 text-base"
              >
                Start Collaborating
                <ArrowRight className="w-5 h-5 text-slate-950" />
              </Link>
              <Link
                href="/login"
                className="px-8 py-4 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-800 hover:border-slate-700 text-white font-semibold transition duration-200 text-base"
              >
                Sign In
              </Link>
            </>
          )}
        </div>

        {/* Feature Cards Grid */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-24 w-full">
          <div className="p-8 rounded-2xl bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 hover:border-slate-700 transition duration-300 text-left group">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 mb-6 group-hover:bg-emerald-500 group-hover:text-slate-950 transition duration-300">
              <Users className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Live Cursors & Presence</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              See who is viewing and typing. Floating cursor badges track remote users' selections inside the editor pixel-perfectly.
            </p>
          </div>

          <div className="p-8 rounded-2xl bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 hover:border-slate-700 transition duration-300 text-left group">
            <div className="w-12 h-12 rounded-xl bg-teal-500/10 border border-teal-500/20 flex items-center justify-center text-teal-400 mb-6 group-hover:bg-teal-500 group-hover:text-slate-950 transition duration-300">
              <GitMerge className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Conflict-Free Syncing</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Powered by Quill Deltas and WebSockets, simultaneous keystrokes are merged smoothly without displacement or document locking.
            </p>
          </div>

          <div className="p-8 rounded-2xl bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 hover:border-slate-700 transition duration-300 text-left group">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 mb-6 group-hover:bg-blue-500 group-hover:text-slate-950 transition duration-300">
              <FileText className="w-6 h-6" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">Full Version History</h3>
            <p className="text-slate-400 text-sm leading-relaxed">
              Browse previous snapshots, see who made changes, and restore the document to any previous point in history in one click.
            </p>
          </div>
        </section>

        {/* Access Rights and Security */}
        <section className="mt-20 w-full flex flex-col md:flex-row items-center gap-8 p-8 rounded-2xl bg-gradient-to-r from-slate-900 to-slate-950 border border-slate-800 text-left">
          <div className="w-14 h-14 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400 shrink-0">
            <Shield className="w-7 h-7" />
          </div>
          <div>
            <h4 className="text-lg font-bold text-white">Role-Based Access Control</h4>
            <p className="text-slate-400 text-sm mt-1 leading-relaxed">
              Protect your data by setting sharing permissions. Add collaborators as **Editors** (can type and restore) or **Viewers** (can only read and track presence).
            </p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="w-full py-8 text-center text-xs text-slate-600 z-10 border-t border-slate-900 mt-auto">
        &copy; {new Date().getFullYear()} Real-Time Collaboration. Engineered with Next.js, WebSockets, and MongoDB.
      </footer>
    </div>
  );
}
