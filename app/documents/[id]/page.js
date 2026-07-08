'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useParams, useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { useAuth } from '@/context/AuthContext';
import { 
  ArrowLeft, Users, History, Share2, Download, ShieldAlert,
  Loader2, Save, X, UserCheck, Shield, Check, Eye
} from 'lucide-react';

// Dynamically import editor with SSR disabled
const CollaborativeEditor = dynamic(
  () => import('@/components/CollaborativeEditor'),
  { ssr: false }
);

export default function DocumentPage() {
  const { id } = useParams();
  const router = useRouter();
  const { user, token, loading, backendUrl } = useAuth();

  // Document states
  const [docDetails, setDocDetails] = useState(null);
  const [title, setTitle] = useState('');
  const [activeUsers, setActiveUsers] = useState([]);
  const [history, setHistory] = useState([]);
  const [fetchingDoc, setFetchingDoc] = useState(true);
  const [savingTitle, setSavingTitle] = useState(false);

  // Modal / Sidebar panels states
  const [showShareModal, setShowShareModal] = useState(false);
  const [showHistorySidebar, setShowHistorySidebar] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(false);

  // Sharing states
  const [shareEmail, setShareEmail] = useState('');
  const [shareRole, setShareRole] = useState('editor');
  const [shareSuccess, setShareSuccess] = useState('');
  const [shareError, setShareError] = useState('');
  const [sharingSubmitting, setSharingSubmitting] = useState(false);

  // Version preview modal states
  const [previewVersion, setPreviewVersion] = useState(null);

  const editorInstanceRef = useRef(null);

  // Setup user profile (handles both logged-in users and guest invite links)
  const [currentUser, setCurrentUser] = useState(null);
  const [currentToken, setCurrentToken] = useState(null);

  useEffect(() => {
    if (loading) return;
    
    if (user) {
      setCurrentUser(user);
      setCurrentToken(token);
    } else {
      // Create or reuse guest profile so anyone with the link can participate
      let guestData = null;
      if (typeof window !== 'undefined') {
        const stored = sessionStorage.getItem(`guest_user_${id}`);
        if (stored) {
          guestData = JSON.parse(stored);
        } else {
          const guestId = 'guest_' + Math.random().toString(36).substring(2, 9);
          const randAnimal = ['Panda', 'Koala', 'Fox', 'Rabbit', 'Beaver', 'Otter', 'Dolphin', 'Tiger', 'Owl', 'Cheetah'][Math.floor(Math.random() * 10)];
          const randColor = ['#F87171', '#FB923C', '#FBBF24', '#34D399', '#60A5FA', '#818CF8', '#A78BFA', '#10B981', '#EC4899'][Math.floor(Math.random() * 9)];
          guestData = {
            user: {
              _id: guestId,
              name: `Anonymous ${randAnimal}`,
              color: randColor,
              isGuest: true
            },
            token: `guest_token_${guestId}`
          };
          sessionStorage.setItem(`guest_user_${id}`, JSON.stringify(guestData));
        }
      }
      if (guestData) {
        setCurrentUser(guestData.user);
        setCurrentToken(guestData.token);
      }
    }
  }, [user, loading, token, id]);

  // Fetch document details
  const fetchDocumentDetails = async () => {
    if (!currentToken || !id) return;
    setFetchingDoc(true);
    try {
      const response = await fetch(`${backendUrl}/api/documents/${id}`, {
        headers: {
          Authorization: `Bearer ${currentToken}`
        }
      });

      if (response.ok) {
        const data = await response.json();
        setDocDetails(data);
        setTitle(data.title);
      } else {
        const err = await response.json();
        alert(err.message || 'Error loading document');
        router.push('/dashboard');
      }
    } catch (error) {
      console.error(error);
      alert('Failed to connect to database server.');
      router.push('/dashboard');
    } finally {
      setFetchingDoc(false);
    }
  };

  useEffect(() => {
    if (currentToken && id) {
      fetchDocumentDetails();
    }
  }, [currentToken, id]);

  // Fetch version history
  const fetchVersionHistory = async () => {
    if (!currentToken || !id) return;
    setHistoryLoading(true);
    try {
      const response = await fetch(`${backendUrl}/api/documents/${id}/history`, {
        headers: {
          Authorization: `Bearer ${currentToken}`
        }
      });
      if (response.ok) {
        const data = await response.json();
        setHistory(data);
      }
    } catch (err) {
      console.error('Error fetching version history:', err);
    } finally {
      setHistoryLoading(false);
    }
  };

  useEffect(() => {
    if (showHistorySidebar) {
      fetchVersionHistory();
    }
  }, [showHistorySidebar]);

  // Handle document title updates
  const handleTitleBlur = async () => {
    if (!title.trim() || title === docDetails?.title) return;
    
    // Viewers cannot change titles
    if (docDetails?.myRole === 'viewer') {
      setTitle(docDetails.title);
      return;
    }

    setSavingTitle(true);
    try {
      const response = await fetch(`${backendUrl}/api/documents/${id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${currentToken}`
        },
        body: JSON.stringify({ title })
      });

      if (response.ok) {
        const updated = await response.json();
        setDocDetails(prev => ({ ...prev, title: updated.title }));
      }
    } catch (error) {
      console.error('Error saving title:', error);
    } finally {
      setSavingTitle(false);
    }
  };

  // Document sharing handler
  const handleShareSubmit = async (e) => {
    e.preventDefault();
    if (!shareEmail) return;

    setShareSuccess('');
    setShareError('');
    setSharingSubmitting(true);

    try {
      const response = await fetch(`${backendUrl}/api/documents/${id}/share`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ email: shareEmail, role: shareRole })
      });

      const data = await response.json();

      if (response.ok) {
        setShareSuccess(data.message);
        setShareEmail('');
        // Update collaborators in current view
        setDocDetails(data.document);
      } else {
        setShareError(data.message || 'Sharing failed');
      }
    } catch (err) {
      console.error(err);
      setShareError('Failed to share document.');
    } finally {
      setSharingSubmitting(false);
    }
  };

  // Restore history version
  const handleRestoreVersion = async (versionNumber) => {
    if (!confirm(`Are you sure you want to restore the document to version ${versionNumber}?`)) {
      return;
    }

    try {
      const response = await fetch(`${backendUrl}/api/documents/${id}/restore`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ version: versionNumber })
      });

      if (response.ok) {
        alert(`Document restored to version ${versionNumber}!`);
        setPreviewVersion(null);
        setShowHistorySidebar(false);
        // Reload page details to sync the restored content
        fetchDocumentDetails();
      } else {
        const err = await response.json();
        alert(err.message || 'Restore failed');
      }
    } catch (error) {
      console.error(error);
      alert('Error restoring document');
    }
  };

  // Exporters
  const exportHTML = () => {
    if (!editorInstanceRef.current) return;
    const html = editorInstanceRef.current.root.innerHTML;
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/\s+/g, '_') || 'document'}.html`;
    a.click();
  };

  const exportMarkdown = () => {
    if (!editorInstanceRef.current) return;
    const html = editorInstanceRef.current.root.innerHTML;
    
    // Basic HTML to Markdown parsing
    let markdown = html
      .replace(/<h1>(.*?)<\/h1>/gi, '# $1\n\n')
      .replace(/<h2>(.*?)<\/h2>/gi, '## $1\n\n')
      .replace(/<h3>(.*?)<\/h3>/gi, '### $1\n\n')
      .replace(/<p>(.*?)<\/p>/gi, '$1\n\n')
      .replace(/<strong>(.*?)<\/strong>/gi, '**$1**')
      .replace(/<em>(.*?)<\/em>/gi, '*$1*')
      .replace(/<li>(.*?)<\/li>/gi, '- $1\n')
      .replace(/<ul>/gi, '')
      .replace(/<\/ul>/gi, '\n')
      .replace(/<ol>/gi, '')
      .replace(/<\/ol>/gi, '\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, ''); // strip remaining tags

    const blob = new Blob([markdown], { type: 'text/markdown' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${title.replace(/\s+/g, '_') || 'document'}.md`;
    a.click();
  };

  const exportPDF = () => {
    if (!editorInstanceRef.current) return;
    const html = editorInstanceRef.current.root.innerHTML;
    const printWindow = window.open('', '_blank');
    if (!printWindow) {
      alert('Popup blocked! Please allow popups for this site to export PDF.');
      return;
    }
    
    printWindow.document.write(`
      <html>
        <head>
          <title>${title}</title>
          <style>
            body { font-family: system-ui, -apple-system, sans-serif; padding: 40px; color: #1e293b; line-height: 1.6; }
            h1 { font-size: 32px; border-bottom: 2px solid #e2e8f0; padding-bottom: 12px; margin-bottom: 24px; }
            h2 { font-size: 24px; margin-top: 32px; }
            h3 { font-size: 20px; }
            p { font-size: 16px; margin-bottom: 16px; }
            ul, ol { padding-left: 20px; margin-bottom: 16px; }
            li { margin-bottom: 8px; }
          </style>
        </head>
        <body>
          <h1>${title}</h1>
          <div>${html}</div>
          <script>
            setTimeout(function() {
              window.print();
              window.close();
            }, 500);
          </script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  if (loading || fetchingDoc || !docDetails || !currentUser) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-screen bg-slate-950">
        <Loader2 className="w-10 h-10 text-emerald-400 animate-spin mb-4" />
        <p className="text-slate-400 text-sm">Opening secure collaboration channel...</p>
      </div>
    );
  }

  const isOwner = docDetails.myRole === 'owner';
  const canEdit = docDetails.myRole === 'owner' || docDetails.myRole === 'editor';

  return (
    <div className="flex-1 flex flex-col min-h-screen bg-slate-950 relative overflow-hidden">
      
      {/* Document Navbar */}
      <header className="w-full bg-slate-900 border-b border-slate-800 px-6 py-3 flex flex-col md:flex-row justify-between items-center gap-4 z-10 shadow-md">
        
        {/* Back and Title input */}
        <div className="flex items-center gap-4 w-full md:w-auto">
          <button 
            onClick={() => router.push('/dashboard')}
            className="w-10 h-10 rounded-xl bg-slate-850 hover:bg-slate-800 border border-slate-750 text-slate-400 hover:text-white transition flex items-center justify-center cursor-pointer"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          
          <div className="flex-1 md:flex-initial">
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                onBlur={handleTitleBlur}
                disabled={!canEdit}
                className={`bg-transparent text-xl font-bold text-white border-b border-transparent focus:border-emerald-500 outline-none transition py-0.5 w-full md:w-80 ${
                  !canEdit ? 'cursor-not-allowed opacity-90' : ''
                }`}
                placeholder="Untitled Document"
              />
              {savingTitle && <Loader2 className="w-4 h-4 animate-spin text-slate-500" />}
            </div>
            
            {/* Owner Details / Viewer tag */}
            <span className="text-[10px] text-slate-500 block mt-0.5 leading-none">
              Role: <span className="text-emerald-400 capitalize">{docDetails.myRole}</span>
              {!canEdit && <span className="text-amber-400 ml-1.5 italic">(Read-Only)</span>}
            </span>
          </div>
        </div>

        {/* Presence avatars & Actions */}
        <div className="flex items-center gap-4 w-full md:w-auto justify-end">
          
          {/* Active avatars list */}
          <div className="flex items-center gap-1.5 border-r border-slate-800 pr-4">
            <span className="text-[11px] text-slate-500 hidden lg:inline mr-1">Active:</span>
            <div className="flex -space-x-2 overflow-hidden">
              {activeUsers.map(u => (
                <div 
                  key={u.socketId}
                  className={`relative inline-block border-2 rounded-full transition-all duration-300 ${
                    u.status === 'editing' ? 'border-emerald-500 animate-pulse' : 'border-slate-850'
                  }`}
                  title={`${u.name} (${u.status})`}
                >
                  <img
                    src={u.avatarUrl}
                    alt={u.name}
                    className="w-7 h-7 rounded-full bg-slate-800"
                  />
                  {u.status === 'editing' && (
                    <span className="absolute bottom-0 right-0 block h-2 w-2 rounded-full bg-emerald-400 ring-1 ring-slate-900" />
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            
            {/* Version History Toggle */}
            <button
              onClick={() => setShowHistorySidebar(!showHistorySidebar)}
              className={`w-10 h-10 rounded-xl border flex items-center justify-center transition cursor-pointer ${
                showHistorySidebar 
                  ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-400' 
                  : 'bg-slate-850 border-slate-750 text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
              title="Version History"
            >
              <History className="w-5 h-5" />
            </button>

            {/* Export Dropdown options */}
            <div className="relative group">
              <button 
                className="w-10 h-10 rounded-xl bg-slate-850 border border-slate-750 text-slate-300 hover:text-white hover:bg-slate-800 transition flex items-center justify-center cursor-pointer"
                title="Export Document"
              >
                <Download className="w-5 h-5" />
              </button>
              
              <div className="absolute right-0 mt-2 w-44 rounded-xl bg-slate-900 border border-slate-800 shadow-2xl p-1.5 opacity-0 pointer-events-none group-hover:opacity-100 group-hover:pointer-events-auto transition duration-150 z-20">
                <button 
                  onClick={exportPDF} 
                  className="w-full text-left px-3.5 py-2.5 rounded-lg hover:bg-slate-850 text-xs text-slate-300 hover:text-white transition flex items-center gap-2"
                >
                  Export as PDF
                </button>
                <button 
                  onClick={exportMarkdown} 
                  className="w-full text-left px-3.5 py-2.5 rounded-lg hover:bg-slate-850 text-xs text-slate-300 hover:text-white transition flex items-center gap-2"
                >
                  Export as Markdown
                </button>
                <button 
                  onClick={exportHTML} 
                  className="w-full text-left px-3.5 py-2.5 rounded-lg hover:bg-slate-850 text-xs text-slate-300 hover:text-white transition flex items-center gap-2"
                >
                  Export as HTML
                </button>
              </div>
            </div>

            {/* Share Document button */}
            <button
              onClick={() => setShowShareModal(true)}
              className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow-md shadow-emerald-500/10 hover:shadow-emerald-500/20 active:scale-[0.99] transition text-sm flex items-center gap-2 cursor-pointer"
            >
              <Share2 className="w-4 h-4 text-slate-950" />
              Share Link
            </button>
          </div>
        </div>
      </header>

      {/* Main Canvas Workspace */}
      <div className="flex-1 flex flex-col md:flex-row max-w-7xl mx-auto w-full px-6 py-6 gap-6 relative overflow-hidden">
        
        {/* Editor wrapper */}
        <main className="flex-1 flex flex-col bg-slate-900/40 backdrop-blur-xl border border-slate-900 rounded-2xl p-4 overflow-y-auto">
          {!canEdit && (
            <div className="mb-4 p-3 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-400 text-xs flex items-center gap-2 font-medium">
              <Eye className="w-4 h-4 shrink-0" />
              <span>You are viewing this document in read-only mode. Edits cannot be saved.</span>
            </div>
          )}
          
          <CollaborativeEditor
            documentId={id}
            user={currentUser}
            token={currentToken}
            role={docDetails.myRole}
            initialContent={docDetails.content}
            initialTitle={title}
            onActiveUsersChange={setActiveUsers}
            onTitleChange={setTitle}
            backendUrl={backendUrl}
            editorRef={editorInstanceRef}
          />
        </main>

        {/* 1. Version History Sidebar */}
        {showHistorySidebar && (
          <aside className="w-full md:w-80 rounded-2xl bg-slate-900 border border-slate-800 p-5 flex flex-col justify-between shrink-0 h-[600px] md:h-auto animate-in slide-in-from-right duration-250">
            <div>
              <div className="flex justify-between items-center pb-3 border-b border-slate-800">
                <span className="font-bold text-base text-white flex items-center gap-2">
                  <History className="w-5 h-5 text-emerald-400" />
                  Version History
                </span>
                <button 
                  onClick={() => setShowHistorySidebar(false)}
                  className="text-slate-550 hover:text-white transition"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Versions list */}
              <div className="mt-4 overflow-y-auto max-h-[480px] space-y-3 pr-1">
                {historyLoading ? (
                  <div className="flex flex-col items-center justify-center py-10">
                    <Loader2 className="w-8 h-8 text-emerald-400 animate-spin mb-2" />
                    <p className="text-slate-550 text-xs">Loading snapshots...</p>
                  </div>
                ) : history.length === 0 ? (
                  <p className="text-slate-500 text-xs py-4 text-center">No version checkpoints saved yet.</p>
                ) : (
                  history.map((ver, index) => (
                    <div 
                      key={ver._id || ver.version || index}
                      className="p-3 rounded-xl bg-slate-950/40 border border-slate-850 hover:border-slate-700 transition text-left flex flex-col justify-between"
                    >
                      <div className="flex justify-between items-start">
                        <span className="text-xs font-extrabold text-emerald-400">Version {ver.version}</span>
                        <span className="text-[10px] text-slate-550">
                          {new Date(ver.updatedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                      
                      <p className="text-xs text-slate-300 font-semibold mt-1.5 truncate">
                        {ver.title}
                      </p>

                      <div className="flex justify-between items-center mt-3 pt-2 border-t border-slate-950">
                        <span className="text-[10px] text-slate-500">
                          By: {ver.updatedByName}
                        </span>
                        
                        {/* Preview and restore trigger */}
                        <button
                          onClick={() => setPreviewVersion(ver)}
                          className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-750 text-[10px] font-semibold text-slate-300 hover:text-white transition flex items-center gap-1 cursor-pointer"
                        >
                          Preview
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
            
            <p className="text-[10px] text-slate-500 text-center leading-normal">
              Snapshots are captured automatically when multiple users edit or after substantial text modifications.
            </p>
          </aside>
        )}
      </div>

      {/* 2. Version Preview Modal */}
      {previewVersion && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-30 flex items-center justify-center px-4">
          <div className="w-full max-w-2xl rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6 flex flex-col max-h-[85vh]">
            <div className="flex justify-between items-center pb-3 border-b border-slate-800">
              <div>
                <h3 className="font-bold text-lg text-white">Previewing Version {previewVersion.version}</h3>
                <p className="text-xs text-slate-400 mt-0.5">Title: {previewVersion.title} | Saved by {previewVersion.updatedByName}</p>
              </div>
              <button 
                onClick={() => setPreviewVersion(null)}
                className="text-slate-400 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Content Preview */}
            <div className="flex-1 overflow-y-auto my-6 p-4 rounded-xl bg-slate-950/60 border border-slate-850 text-slate-300 text-sm max-h-[50vh]">
              <div 
                dangerouslySetInnerHTML={{ __html: previewVersion.content || '<p class="italic text-slate-500">Empty document</p>' }} 
                className="quill-dark-theme-preview"
              />
            </div>

            <div className="flex justify-end items-center gap-3">
              <button
                onClick={() => setPreviewVersion(null)}
                className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-750 border border-slate-750 text-slate-350 hover:text-white text-sm font-semibold transition"
              >
                Close Preview
              </button>
              {canEdit && (
                <button
                  onClick={() => handleRestoreVersion(previewVersion.version)}
                  className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold shadow-md shadow-emerald-500/10 text-sm transition"
                >
                  Restore this Version
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 3. Share Document Modal */}
      {showShareModal && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-30 flex items-center justify-center px-4">
          <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-800 shadow-2xl p-6">
            <div className="flex justify-between items-center pb-3 border-b border-slate-800">
              <span className="font-bold text-base text-white flex items-center gap-2">
                <Share2 className="w-4 h-4 text-emerald-400" />
                Share Document
              </span>
              <button 
                onClick={() => {
                  setShowShareModal(false);
                  setShareSuccess('');
                  setShareError('');
                }}
                className="text-slate-400 hover:text-white transition"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {shareSuccess && (
              <div className="mt-4 p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 text-xs font-semibold flex items-center gap-2">
                <Check className="w-4 h-4 shrink-0" />
                <span>{shareSuccess}</span>
              </div>
            )}

            {shareError && (
              <div className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-rose-400 text-xs font-semibold">
                {shareError}
              </div>
            )}

            <div className="mt-4 space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Collaboration Share Link</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={typeof window !== 'undefined' ? `${window.location.origin}/documents/${id}` : ''}
                    readOnly
                    className="flex-1 px-4 py-3 rounded-xl bg-slate-950/50 border border-slate-800 text-slate-350 transition outline-none text-xs font-mono select-all"
                    id="share-link-input"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const linkInput = document.getElementById('share-link-input');
                      if (linkInput) {
                        linkInput.select();
                        navigator.clipboard.writeText(linkInput.value);
                        setShareSuccess('Invite link copied to clipboard!');
                        setTimeout(() => setShareSuccess(''), 3000);
                      }
                    }}
                    className="px-4 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-bold hover:from-emerald-400 hover:to-teal-400 active:scale-[0.98] transition duration-150 text-xs shadow-md shadow-emerald-500/10 cursor-pointer"
                  >
                    Copy Link
                  </button>
                </div>
                <p className="text-[10px] text-slate-500 mt-2">
                  ℹ️ Anyone with this link can view and edit this document in real-time, even guest users who do not have an account!
                </p>
              </div>
            </div>

            {/* List of current collaborators */}
            <div className="mt-6 border-t border-slate-800 pt-4 text-left">
              <span className="text-xs font-bold text-slate-400 block mb-3">Shared with:</span>
              
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {/* Owner */}
                <div className="flex justify-between items-center p-2 rounded-lg bg-slate-950/30">
                  <div className="flex items-center gap-2">
                    <img src={docDetails.owner.avatarUrl} className="w-5 h-5 rounded-full" />
                    <div className="leading-tight">
                      <span className="text-xs font-semibold text-white block">{docDetails.owner.name}</span>
                      <span className="text-[10px] text-slate-500">{docDetails.owner.email}</span>
                    </div>
                  </div>
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wide">Owner</span>
                </div>

                {/* Collaborators */}
                {docDetails.collaborators.length === 0 ? (
                  <p className="text-[10px] text-slate-500 italic py-2">No other collaborators added yet.</p>
                ) : (
                  docDetails.collaborators.map((collab, index) => (
                    <div key={collab._id || (collab.user && (collab.user._id || collab.user)) || index} className="flex justify-between items-center p-2 rounded-lg bg-slate-950/30">
                      <div className="flex items-center gap-2">
                        <img src={collab.user.avatarUrl} className="w-5 h-5 rounded-full" />
                        <div className="leading-tight">
                          <span className="text-xs font-semibold text-white block">{collab.user.name}</span>
                          <span className="text-[10px] text-slate-500">{collab.user.email}</span>
                        </div>
                      </div>
                      <span className="text-[10px] font-bold text-blue-400 capitalize tracking-wide">{collab.role}</span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}
      
      {/* Styles for Preview Document HTML content */}
      <style jsx global>{`
        .quill-dark-theme-preview h1 {
          font-size: 24px;
          border-bottom: 1px solid #1e293b;
          padding-bottom: 8px;
          margin-bottom: 16px;
          color: #fff;
          font-weight: 700;
        }
        .quill-dark-theme-preview h2 {
          font-size: 20px;
          margin-top: 20px;
          color: #fff;
          font-weight: 600;
        }
        .quill-dark-theme-preview p {
          margin-bottom: 12px;
          line-height: 1.6;
        }
        .quill-dark-theme-preview ul, .quill-dark-theme-preview ol {
          padding-left: 20px;
          margin-bottom: 12px;
        }
        .quill-dark-theme-preview li {
          margin-bottom: 4px;
        }
      `}</style>
    </div>
  );
}
