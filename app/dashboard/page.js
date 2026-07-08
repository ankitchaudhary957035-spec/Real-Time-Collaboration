'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { 
  Plus, FileText, Trash2, LogOut, Bell, Check, 
  Loader2, User as UserIcon, Shield, ExternalLink, RefreshCw, Users 
} from 'lucide-react';

export default function Dashboard() {
  const { user, token, loading, logout, notifications, markNotificationsAsRead, backendUrl } = useAuth();
  const [documents, setDocuments] = useState([]);
  const [fetchingDocs, setFetchingDocs] = useState(true);
  const [creatingDoc, setCreatingDoc] = useState(false);
  const [showNotifications, setShowNotifications] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');
  
  const router = useRouter();

  // Redirect if not logged in
  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [user, loading, router]);

  // Fetch documents list
  const fetchDocuments = async () => {
    if (!token) return;
    setFetchingDocs(true);
    setErrorMessage('');
    try {
      const response = await fetch(`${backendUrl}/api/documents`, {
        headers: {
          Authorization: `Bearer ${token}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setDocuments(data);
      } else {
        const errorData = await response.json();
        setErrorMessage(errorData.message || 'Failed to fetch documents');
      }
    } catch (err) {
      console.error(err);
      setErrorMessage('Could not connect to database server.');
    } finally {
      setFetchingDocs(false);
    }
  };

  useEffect(() => {
    if (token) {
      fetchDocuments();
    }
  }, [token]);

  // Create new document (optionally with pre-defined templates)
  const handleCreateDocument = async (templateType = 'blank') => {
    if (!token || creatingDoc) return;
    setCreatingDoc(true);

    let title = 'Untitled Collaboration Document';
    let content = '';

    if (templateType === 'proposal') {
      title = '🚀 Project Proposal - ReadyNest App';
      content = `<h1>🚀 Project Proposal</h1><h2>1. Objective</h2><p>Describe the high-level objective and core value proposition of this project.</p><h2>2. Scope & Key Features</h2><p>Detail the planned modules, scope limitations, and developer timelines.</p><h2>3. Resource Plan</h2><p>List expected budget, developer resources, and target milestones.</p>`;
    } else if (templateType === 'meeting') {
      title = `📅 Meeting Minutes - ${new Date().toLocaleDateString()}`;
      content = `<h1>📅 Meeting Minutes</h1><p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p><p><strong>Attendees:</strong> Participant A, Participant B</p><h2>1. Agenda Summary</h2><ul><li>Review weekly sprint velocity.</li><li>Resolve database blocking queries.</li></ul><h2>2. Action Items</h2><ul><li>[ ] Optimize mongoose indexes - @Ankit</li><li>[ ] Deploy live build to Vercel - @Team</li></ul>`;
    } else if (templateType === 'specs') {
      title = '💻 Software Requirements Specification';
      content = `<h1>💻 Software Requirements Specification</h1><h2>1. Functional Requirements</h2><p>List details on how components must interact and display alerts.</p><h2>2. Non-Functional Requirements</h2><p>Include scaling specs, security models, and latency metrics.</p><h2>3. System Design</h2><p>Architecture diagrams and database models description.</p>`;
    }

    try {
      const response = await fetch(`${backendUrl}/api/documents`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ title, content })
      });

      if (response.ok) {
        const newDoc = await response.json();
        router.push(`/documents/${newDoc._id}`);
      } else {
        alert('Failed to create new document');
      }
    } catch (err) {
      console.error(err);
      alert('Error creating document');
    } finally {
      setCreatingDoc(false);
    }
  };

  // Delete document
  const handleDeleteDocument = async (e, docId) => {
    e.stopPropagation(); // Stop navigation to doc edit
    if (!confirm('Are you sure you want to delete this document permanently? This cannot be undone.')) {
      return;
    }

    try {
      const response = await fetch(`${backendUrl}/api/documents/${docId}`, {
        method: 'DELETE',
        headers: {
          Authorization: `Bearer ${token}`
        }
      });

      if (response.ok) {
        setDocuments(prev => prev.filter(doc => doc._id !== docId));
      } else {
        const data = await response.json();
        alert(data.message || 'Failed to delete document');
      }
    } catch (err) {
      console.error(err);
      alert('Error deleting document');
    }
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  if (loading || !user) {
    return (
      <div className="flex-1 flex items-center justify-center min-h-screen bg-slate-950">
        <Loader2 className="w-10 h-10 text-emerald-400 animate-spin" />
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-slate-950">
      {/* Top Navbar */}
      <header className="w-full bg-slate-900 border-b border-slate-800 px-6 py-4 sticky top-0 z-20 shadow-md">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          
          {/* Logo */}
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 rounded-lg bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center shadow-md">
              <span className="font-bold text-slate-950 text-lg">RC</span>
            </div>
            <div>
              <span className="font-bold text-lg text-white tracking-tight">REAL-TIME <span className="text-emerald-400">COLLAB</span></span>
              <span className="text-[10px] block text-slate-500 tracking-wider uppercase font-medium leading-none">Studio</span>
            </div>
          </div>

          {/* Right items: Notifications & User profile */}
          <div className="flex items-center gap-4">
            
            {/* Notifications Dropdown Toggle */}
            <div className="relative">
              <button 
                onClick={() => {
                  setShowNotifications(!showNotifications);
                  if (!showNotifications && unreadCount > 0) {
                    markNotificationsAsRead();
                  }
                }}
                className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-750 hover:bg-slate-700/50 hover:border-slate-700 text-slate-300 hover:text-white transition flex items-center justify-center relative cursor-pointer"
              >
                <Bell className="w-5 h-5" />
                {unreadCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center border-2 border-slate-900">
                    {unreadCount}
                  </span>
                )}
              </button>

              {showNotifications && (
                <div className="absolute right-0 mt-3 w-80 rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-4 z-30 animate-in fade-in slide-in-from-top-2 duration-150">
                  <div className="flex justify-between items-center pb-2 border-b border-slate-850">
                    <span className="font-bold text-sm text-white">Notifications</span>
                    {unreadCount > 0 && (
                      <span className="text-xs text-emerald-400 font-medium">Marked all read</span>
                    )}
                  </div>
                  
                  <div className="max-h-60 overflow-y-auto mt-2 space-y-2 divider-y divider-slate-850">
                    {notifications.length === 0 ? (
                      <p className="text-slate-500 text-xs text-center py-6">No notifications yet</p>
                    ) : (
                      notifications.map(notif => (
                        <div key={notif._id} className="p-2.5 rounded-lg hover:bg-slate-850/50 transition text-left">
                          <p className="text-xs text-slate-300 leading-normal">
                            <span className="font-semibold text-white">{notif.senderName}</span>{' '}
                            {notif.message}{' '}
                            <span className="text-emerald-400 italic">"{notif.documentTitle}"</span>
                          </p>
                          <span className="text-[10px] text-slate-500 mt-1 block">
                            {new Date(notif.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Dropdown / Logout */}
            <div className="flex items-center gap-3 border-l border-slate-800 pl-4">
              <img 
                src={user.avatarUrl} 
                alt={user.name} 
                className="w-9 h-9 rounded-full border border-slate-700 bg-slate-800"
              />
              <div className="hidden md:block text-left">
                <span className="font-semibold text-sm block text-white leading-tight">{user.name}</span>
                <span className="text-xs text-slate-500 leading-none">{user.email}</span>
              </div>
              <button 
                onClick={logout}
                className="w-10 h-10 rounded-xl bg-slate-800 border border-slate-750 hover:bg-rose-500/10 hover:border-rose-500/20 text-slate-400 hover:text-rose-400 transition flex items-center justify-center cursor-pointer"
                title="Logout"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Main Workspace Dashboard Content */}
      <main className="flex-1 max-w-7xl mx-auto w-full px-6 py-10">
        
        {/* Banner header section */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 pb-8 border-b border-slate-900">
          <div>
            <h1 className="text-3xl font-extrabold text-white tracking-tight">Collaboration Studio</h1>
            <p className="text-slate-400 text-sm mt-1">Manage documents, view sharing access, and create real-time workshops.</p>
          </div>
          
          <div className="flex items-center gap-3 shrink-0">
            <button 
              onClick={fetchDocuments}
              className="px-4 py-3 rounded-xl bg-slate-900 hover:bg-slate-850 border border-slate-800 text-slate-300 hover:text-white transition flex items-center gap-2 text-sm font-semibold cursor-pointer"
              title="Refresh lists"
            >
              <RefreshCw className={`w-4 h-4 ${fetchingDocs ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <button 
              onClick={handleCreateDocument}
              disabled={creatingDoc}
              className="px-5 py-3 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:from-emerald-400 hover:to-teal-400 text-slate-950 font-bold shadow-lg shadow-emerald-500/10 transition duration-200 flex items-center gap-2 text-sm disabled:opacity-50 cursor-pointer"
            >
              {creatingDoc ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-slate-950" />
                  Creating...
                </>
              ) : (
                <>
                  <Plus className="w-5 h-5 text-slate-950 stroke-[3]" />
                  Create Document
                </>
              )}
            </button>
          </div>
        </div>

        {/* Document Templates Section */}
        <section className="mt-8 pb-8 border-b border-slate-900">
          <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-4">Start a new document from a template</span>
          
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            
            {/* Blank Template */}
            <button
              onClick={() => handleCreateDocument('blank')}
              disabled={creatingDoc}
              className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 hover:border-emerald-500/50 hover:bg-slate-900 transition flex flex-col items-start text-left group cursor-pointer w-full shadow-md"
            >
              <div className="w-9 h-9 rounded-lg bg-slate-800 text-slate-400 flex items-center justify-center mb-3 group-hover:bg-emerald-500/10 group-hover:text-emerald-400 transition">
                <FileText className="w-5 h-5" />
              </div>
              <span className="font-bold text-sm text-white block">Blank Document</span>
              <span className="text-[10px] text-slate-500 mt-1 block">Start writing on a blank canvas.</span>
            </button>

            {/* Project Proposal */}
            <button
              onClick={() => handleCreateDocument('proposal')}
              disabled={creatingDoc}
              className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 hover:border-emerald-500/50 hover:bg-slate-900 transition flex flex-col items-start text-left group cursor-pointer w-full shadow-md"
            >
              <div className="w-9 h-9 rounded-lg bg-slate-800 text-slate-400 flex items-center justify-center mb-3 group-hover:bg-emerald-500/10 group-hover:text-emerald-400 transition">
                <Plus className="w-5 h-5" />
              </div>
              <span className="font-bold text-sm text-white block">Project Proposal</span>
              <span className="text-[10px] text-slate-500 mt-1 block">Define objectives, scope, and timeline.</span>
            </button>

            {/* Meeting Minutes */}
            <button
              onClick={() => handleCreateDocument('meeting')}
              disabled={creatingDoc}
              className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 hover:border-emerald-500/50 hover:bg-slate-900 transition flex flex-col items-start text-left group cursor-pointer w-full shadow-md"
            >
              <div className="w-9 h-9 rounded-lg bg-slate-800 text-slate-400 flex items-center justify-center mb-3 group-hover:bg-emerald-500/10 group-hover:text-emerald-400 transition">
                <Users className="w-5 h-5" />
              </div>
              <span className="font-bold text-sm text-white block">Meeting Minutes</span>
              <span className="text-[10px] text-slate-500 mt-1 block">Capture sprint summaries and action items.</span>
            </button>

            {/* Software Specifications */}
            <button
              onClick={() => handleCreateDocument('specs')}
              disabled={creatingDoc}
              className="p-4 rounded-xl bg-slate-900/40 border border-slate-800 hover:border-emerald-500/50 hover:bg-slate-900 transition flex flex-col items-start text-left group cursor-pointer w-full shadow-md"
            >
              <div className="w-9 h-9 rounded-lg bg-slate-800 text-slate-400 flex items-center justify-center mb-3 group-hover:bg-emerald-500/10 group-hover:text-emerald-400 transition">
                <Shield className="w-5 h-5" />
              </div>
              <span className="font-bold text-sm text-white block">Software Specs</span>
              <span className="text-[10px] text-slate-500 mt-1 block">Specify features, API routes, and criteria.</span>
            </button>

          </div>
        </section>

        {/* Database connectivity error alerting */}
        {errorMessage && (
          <div className="mt-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-sm font-medium flex items-center justify-between">
            <span>{errorMessage}</span>
            <button 
              onClick={fetchDocuments}
              className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 text-rose-300 text-xs font-semibold transition"
            >
              Retry
            </button>
          </div>
        )}

        {/* Document Cards Listing */}
        <section className="mt-8">
          {fetchingDocs ? (
            <div className="flex flex-col items-center justify-center py-20">
              <Loader2 className="w-10 h-10 text-emerald-400 animate-spin mb-4" />
              <p className="text-slate-400 text-sm">Loading your collaborative documents...</p>
            </div>
          ) : documents.length === 0 ? (
            <div className="p-12 text-center rounded-2xl border border-dashed border-slate-800 bg-slate-900/10 max-w-lg mx-auto mt-10">
              <div className="w-14 h-14 rounded-xl bg-slate-900 border border-slate-800 text-slate-500 flex items-center justify-center mx-auto mb-4">
                <FileText className="w-7 h-7" />
              </div>
              <h3 className="text-lg font-bold text-white mb-1">No documents found</h3>
              <p className="text-slate-500 text-sm mb-6 leading-relaxed">
                You haven't created any documents or had any shared with you yet. Start by creating your first document!
              </p>
              <button 
                onClick={handleCreateDocument}
                disabled={creatingDoc}
                className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-sm font-bold shadow-md transition cursor-pointer"
              >
                Create New Document
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {documents.map(doc => {
                const isOwner = doc.myRole === 'owner';
                return (
                  <div
                    key={doc._id}
                    onClick={() => router.push(`/documents/${doc._id}`)}
                    className="p-6 rounded-2xl bg-slate-900/50 backdrop-blur-xl border border-slate-800/80 hover:border-slate-700 hover:bg-slate-900 transition duration-300 flex flex-col justify-between text-left relative group cursor-pointer shadow-lg hover:shadow-2xl"
                  >
                    <div>
                      {/* Document Meta Tag (Roles) */}
                      <div className="flex items-center justify-between mb-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold tracking-wider uppercase ${
                          doc.myRole === 'owner' 
                            ? 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400' 
                            : doc.myRole === 'editor'
                            ? 'bg-blue-500/10 border border-blue-500/20 text-blue-400'
                            : 'bg-amber-500/10 border border-amber-500/20 text-amber-400'
                        }`}>
                          {doc.myRole}
                        </span>
                        
                        <ExternalLink className="w-4 h-4 text-slate-650 group-hover:text-emerald-400 transition" />
                      </div>

                      {/* Title */}
                      <h3 className="font-bold text-lg text-white mb-2 leading-snug line-clamp-2 pr-4 group-hover:text-emerald-300 transition">
                        {doc.title || 'Untitled Document'}
                      </h3>
                      
                      {/* Sub-details (owner) */}
                      <div className="flex items-center gap-2 mt-4">
                        <img 
                          src={doc.owner.avatarUrl} 
                          alt={doc.owner.name} 
                          className="w-5 h-5 rounded-full border border-slate-750"
                        />
                        <span className="text-xs text-slate-400">
                          Owned by <span className="text-slate-300 font-semibold">{isOwner ? 'me' : doc.owner.name}</span>
                        </span>
                      </div>
                    </div>

                    <div className="mt-6 pt-4 border-t border-slate-850 flex items-center justify-between">
                      {/* Timestamp */}
                      <span className="text-[10px] text-slate-500">
                        Modified {new Date(doc.updatedAt).toLocaleDateString()}
                      </span>

                      {/* Actions: Owner can delete */}
                      {isOwner && (
                        <button
                          onClick={(e) => handleDeleteDocument(e, doc._id)}
                          className="w-8 h-8 rounded-lg bg-slate-950/20 border border-slate-850 hover:bg-rose-500/10 hover:border-rose-500/20 text-slate-500 hover:text-rose-400 transition flex items-center justify-center cursor-pointer"
                          title="Delete document"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Footer */}
      <footer className="py-8 text-center text-xs text-slate-600 border-t border-slate-900 mt-auto">
        &copy; {new Date().getFullYear()} ReadyNest Collab. All workspaces are secured.
      </footer>
    </div>
  );
}
