'use client';

import React, { useEffect, useRef, useState } from 'react';
import Pusher from 'pusher-js';
import Quill from 'quill';
import 'quill/dist/quill.snow.css';
import { Loader2 } from 'lucide-react';

export default function CollaborativeEditor({ 
  documentId, 
  user, 
  token,
  role, 
  initialContent, 
  initialTitle,
  onActiveUsersChange,
  onTitleChange,
  backendUrl,
  editorRef
}) {
  const containerRef = useRef(null);
  const quillRef = useRef(null);
  const pusherRef = useRef(null);
  const channelRef = useRef(null);
  const saveTimeoutRef = useRef(null);
  
  const [remoteCursors, setRemoteCursors] = useState({});
  const [editorReady, setEditorReady] = useState(false);
  const [isPolling, setIsPolling] = useState(false);

  const PUSHER_KEY = process.env.NEXT_PUBLIC_PUSHER_KEY || 'some_pusher_key_xyz';
  const PUSHER_CLUSTER = process.env.NEXT_PUBLIC_PUSHER_CLUSTER || 'ap2';

  // 1. Decide between Websockets (Pusher) and Polling Fallback
  useEffect(() => {
    if (!documentId || !user || !token) return;

    // Check if Pusher keys are placeholders
    const isPusherPlaceholder = PUSHER_KEY === 'some_pusher_key_xyz' || PUSHER_KEY === '';

    if (isPusherPlaceholder) {
      console.log('Pusher keys are placeholders. Activating Local HTTP Polling Fallback...');
      setIsPolling(true);
      return;
    }

    // Connect to Pusher
    try {
      const pusher = new Pusher(PUSHER_KEY, {
        cluster: PUSHER_CLUSTER,
        authEndpoint: '/api/pusher/auth',
        auth: {
          headers: {
            Authorization: `Bearer ${token}`
          }
        }
      });
      
      pusherRef.current = pusher;

      // Handle connection failure
      pusher.connection.bind('state_change', (states) => {
        if (states.current === 'failed') {
          console.warn('Pusher connection failed. Falling back to HTTP Polling...');
          setIsPolling(true);
        }
      });

      const channelName = `presence-document-${documentId}`;
      const channel = pusher.subscribe(channelName);
      channelRef.current = channel;

      const updatePresenceList = () => {
        const members = [];
        channel.members.each((member) => {
          members.push({
            socketId: member.id,
            id: member.id,
            name: member.info.name,
            avatarUrl: member.info.avatarUrl,
            color: member.info.color,
            status: member.id === user._id ? 'viewing' : (member.status || 'viewing')
          });
        });
        if (onActiveUsersChange) {
          onActiveUsersChange(members);
        }
      };

      // Presence Channel handlers
      channel.bind('pusher:subscription_succeeded', updatePresenceList);
      channel.bind('pusher:member_added', updatePresenceList);
      channel.bind('pusher:member_removed', (member) => {
        updatePresenceList();
        setRemoteCursors(prev => {
          const updated = { ...prev };
          delete updated[member.id];
          return updated;
        });
      });

      // Real-Time Document Updates Listener
      channel.bind('client-document-update', ({ userId, delta, content, title }) => {
        if (userId === user._id) return;

        if (quillRef.current) {
          if (delta) {
            quillRef.current.updateContents(delta, 'silent');
          } else if (content !== undefined) {
            const selection = quillRef.current.getSelection();
            quillRef.current.root.innerHTML = content;
            if (selection) {
              quillRef.current.setSelection(selection);
            }
          }
        }

        if (title !== undefined && onTitleChange) {
          onTitleChange(title);
        }
      });

      // Real-Time User Typing Status Listener
      channel.bind('client-user-status', ({ userId, status }) => {
        if (userId === user._id) return;
        if (onActiveUsersChange) {
          const members = [];
          channel.members.each((member) => {
            members.push({
              socketId: member.id,
              id: member.id,
              name: member.info.name,
              avatarUrl: member.info.avatarUrl,
              color: member.info.color,
              status: member.id === userId ? status : (member.id === user._id ? 'viewing' : (member.status || 'viewing'))
            });
          });
          onActiveUsersChange(members);
        }
      });

      // Real-Time Remote Cursors Listener
      channel.bind('client-cursor-move', ({ userId, userName, userColor, range }) => {
        if (userId === user._id || !quillRef.current) return;

        if (!range) {
          setRemoteCursors(prev => {
            const updated = { ...prev };
            delete updated[userId];
            return updated;
          });
          return;
        }

        try {
          const bounds = quillRef.current.getBounds(range.index);
          if (bounds) {
            setRemoteCursors(prev => ({
              ...prev,
              [userId]: {
                userName,
                userColor,
                style: {
                  left: `${bounds.left}px`,
                  top: `${bounds.top}px`,
                  height: `${bounds.height}px`
                }
              }
            }));
          }
        } catch (err) {
          console.error('Error calculating remote cursor bounds:', err);
        }
      });

      // Real-Time Document Restored Listener
      channel.bind('document-restore', ({ content, title, version, updatedByName }) => {
        if (quillRef.current) {
          quillRef.current.root.innerHTML = content;
        }
        if (onTitleChange) {
          onTitleChange(title);
        }
        alert(`Document restored to Version ${version} by ${updatedByName}`);
      });

    } catch (e) {
      console.warn('Pusher initialization error. Falling back to HTTP Polling:', e);
      setIsPolling(true);
    }

    return () => {
      if (channelRef.current) {
        pusherRef.current.unsubscribe(`presence-document-${documentId}`);
        pusherRef.current.disconnect();
      }
    };
  }, [documentId, user, token]);

  // 2. HTTP Polling Fallback Loop (Triggered if isPolling is active)
  useEffect(() => {
    if (!isPolling || !documentId || !user || !token) return;

    let pollingInterval;
    let localTyping = false;
    let typingTimeout;

    // Monitor local typing to lock updates during edits
    const handleTextChange = () => {
      localTyping = true;
      clearTimeout(typingTimeout);
      typingTimeout = setTimeout(() => {
        localTyping = false;
      }, 2000);
    };

    if (quillRef.current) {
      quillRef.current.on('text-change', handleTextChange);
    }

    const pollSync = async () => {
      try {
        const range = quillRef.current ? quillRef.current.getSelection() : null;
        
        const payload = {
          userName: user.name,
          userColor: user.color,
          status: localTyping ? 'editing' : 'viewing',
          range: range ? { index: range.index, length: range.length } : null,
          guestUserId: user.isGuest ? user._id : undefined
        };

        // If we are actively editing, include our content updates
        if (localTyping && quillRef.current) {
          payload.content = quillRef.current.root.innerHTML;
        }
        if (initialTitle) {
          payload.title = initialTitle;
        }

        const res = await fetch(`/api/documents/${documentId}/sync`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify(payload)
        });

        if (res.ok) {
          const data = await res.json();
          
          // A. Update Active Users indicator panel
          if (onActiveUsersChange && data.activeUsers) {
            onActiveUsersChange(data.activeUsers.map(u => ({
              socketId: u.id,
              id: u.id,
              name: u.name,
              avatarUrl: u.avatarUrl,
              color: u.color,
              status: u.status
            })));
          }

          // B. Compute and render remote cursor coordinates
          const cursors = {};
          if (data.activeUsers) {
            data.activeUsers.forEach(u => {
              if (u.id === user._id || !u.range || !quillRef.current) return;
              try {
                const bounds = quillRef.current.getBounds(u.range.index);
                if (bounds) {
                  cursors[u.id] = {
                    userName: u.name,
                    userColor: u.color,
                    style: {
                      left: `${bounds.left}px`,
                      top: `${bounds.top}px`,
                      height: `${bounds.height}px`
                    }
                  };
                }
              } catch (e) {}
            });
          }
          setRemoteCursors(cursors);

          // C. Update editor canvas if remote user modified and we are not typing
          if (quillRef.current && !localTyping && data.content !== undefined && data.content !== quillRef.current.root.innerHTML) {
            const currentSelection = quillRef.current.getSelection();
            quillRef.current.root.innerHTML = data.content;
            if (currentSelection) {
              quillRef.current.setSelection(currentSelection);
            }
          }

          // D. Sync title changes
          if (data.title !== undefined && onTitleChange && data.title !== initialTitle) {
            onTitleChange(data.title);
          }
        }
      } catch (err) {
        console.error('Polling API failure:', err.message);
      }
    };

    // Run poll sync immediately, then poll every 1200ms
    pollSync();
    pollingInterval = setInterval(pollSync, 1200);

    return () => {
      clearInterval(pollingInterval);
      clearTimeout(typingTimeout);
      if (quillRef.current) {
        quillRef.current.off('text-change', handleTextChange);
      }
    };
  }, [isPolling, documentId, user, token, initialTitle]);

  // 3. Initialize Quill editor canvas
  useEffect(() => {
    if (!containerRef.current || quillRef.current) return;

    const editorContainer = document.createElement('div');
    containerRef.current.appendChild(editorContainer);

    const quill = new Quill(editorContainer, {
      theme: 'snow',
      modules: {
        toolbar: [
          [{ header: [1, 2, 3, false] }],
          ['bold', 'italic', 'underline', 'strike'],
          [{ color: [] }, { background: [] }],
          [{ list: 'ordered' }, { list: 'bullet' }],
          ['clean']
        ]
      },
      placeholder: 'Start writing your brilliant thoughts...'
    });

    quillRef.current = quill;
    if (editorRef) {
      editorRef.current = quill;
    }

    if (initialContent) {
      quill.root.innerHTML = initialContent;
    }

    quill.enable(role === 'owner' || role === 'editor');
    setEditorReady(true);

    // 4. Bind local edits to emit updates
    quill.on('text-change', (delta, oldDelta, source) => {
      if (source !== 'user') return;

      // WebSockets path
      if (!isPolling && channelRef.current) {
        try {
          channelRef.current.trigger('client-user-status', {
            userId: user._id,
            status: 'editing'
          });
          channelRef.current.trigger('client-document-update', {
            userId: user._id,
            delta,
            content: quill.root.innerHTML
          });
        } catch (e) {}
        
        triggerAutoSave(quill.root.innerHTML);
      }

      // Polling path handles document updates inside its own useEffect interval,
      // but we still trigger typing indicator debounce
      debounceTypingStatus();
    });

    // 5. Bind local cursor movements to emit updates
    quill.on('selection-change', (range, oldRange, source) => {
      if (source !== 'user') return;

      if (!isPolling && channelRef.current) {
        try {
          channelRef.current.trigger('client-cursor-move', {
            userId: user._id,
            userName: user.name,
            userColor: user.color,
            range
          });
        } catch (e) {}
      }
    });

    let statusTimeout;
    const debounceTypingStatus = () => {
      clearTimeout(statusTimeout);
      statusTimeout = setTimeout(() => {
        if (!isPolling && channelRef.current) {
          try {
            channelRef.current.trigger('client-user-status', {
              userId: user._id,
              status: 'viewing'
            });
          } catch (e) {}
        }
      }, 2000);
    };

    return () => {
      clearTimeout(statusTimeout);
    };
  }, [role, initialContent, isPolling]);

  // Debounced auto-save triggers HTTP PUT write (Only used in WebSocket mode)
  const triggerAutoSave = (htmlContent) => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }

    saveTimeoutRef.current = setTimeout(async () => {
      try {
        await fetch(`/api/documents/${documentId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`
          },
          body: JSON.stringify({
            content: htmlContent
          })
        });
      } catch (error) {
        console.error('Error auto-saving:', error.message);
      }
    }, 3000);
  };

  // Synchronize dynamic role permissions
  useEffect(() => {
    if (quillRef.current) {
      quillRef.current.enable(role === 'owner' || role === 'editor');
    }
  }, [role]);

  // Synchronize dynamic title changes from top navbar
  useEffect(() => {
    if (!isPolling && channelRef.current && initialTitle) {
      try {
        channelRef.current.trigger('client-document-update', {
          userId: user._id,
          title: initialTitle
        });
      } catch (e) {}
    }
  }, [initialTitle, isPolling]);

  return (
    <div className="flex-1 flex flex-col relative w-full h-full">
      {!editorReady && (
        <div className="absolute inset-0 bg-slate-900/80 backdrop-blur-sm z-10 flex flex-col items-center justify-center">
          <Loader2 className="w-8 h-8 text-emerald-400 animate-spin mb-2" />
          <p className="text-slate-400 text-xs">Preparing document canvas...</p>
        </div>
      )}

      {isPolling && editorReady && (
        <div className="absolute top-2 right-2 px-2.5 py-1 rounded bg-amber-500/10 border border-amber-500/20 text-[10px] text-amber-400 font-semibold z-10 animate-pulse">
          Fallback Sync Mode (Polling)
        </div>
      )}

      {/* Bounding wrapper */}
      <div className="relative flex-1 flex flex-col">
        {/* Editor canvas */}
        <div 
          ref={containerRef} 
          className="flex-1 flex flex-col quill-dark-theme"
          id="editor-container"
        />

        {/* Remote Cursors Badge Overlay */}
        {Object.entries(remoteCursors).map(([userId, cursorData]) => {
          if (!cursorData.style) return null;
          return (
            <div
              key={userId}
              className="absolute pointer-events-none transition-all duration-100 z-10"
              style={{
                left: cursorData.style.left,
                top: `calc(${cursorData.style.top} + 42px)`, // Adjust for Quill Toolbar height offset (42px)
                height: cursorData.style.height
              }}
            >
              {/* Vertical line indicator */}
              <div 
                className="w-[2.5px] h-full relative" 
                style={{ backgroundColor: cursorData.userColor }}
              >
                {/* Username Badge Flag */}
                <div 
                  className="absolute bottom-full left-0 px-2 py-0.5 rounded text-[10px] text-slate-950 font-bold whitespace-nowrap shadow-md select-none transform translate-y-[-2px]"
                  style={{ backgroundColor: cursorData.userColor }}
                >
                  {cursorData.userName}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <style jsx global>{`
        .quill-dark-theme .ql-toolbar.ql-snow {
          background-color: #0f172a;
          border-color: #1e293b;
          border-top-left-radius: 12px;
          border-top-right-radius: 12px;
        }
        .quill-dark-theme .ql-container.ql-snow {
          background-color: #0f172a / 50;
          border-color: #1e293b;
          border-bottom-left-radius: 12px;
          border-bottom-right-radius: 12px;
          font-size: 15px;
          color: #e2e8f0;
          min-height: 500px;
          flex: 1;
          display: flex;
          flex-direction: column;
        }
        .quill-dark-theme .ql-editor {
          flex: 1;
          line-height: 1.6;
          padding: 20px;
        }
        .quill-dark-theme .ql-snow .ql-stroke {
          stroke: #94a3b8;
        }
        .quill-dark-theme .ql-snow .ql-fill {
          fill: #94a3b8;
        }
        .quill-dark-theme .ql-snow .ql-picker {
          color: #94a3b8;
        }
        .quill-dark-theme .ql-snow .ql-picker-options {
          background-color: #1e293b;
          border-color: #334155;
        }
        .quill-dark-theme .ql-snow .ql-picker-item {
          color: #94a3b8;
        }
        .quill-dark-theme .ql-snow .ql-picker-item:hover {
          color: #fff;
          background-color: #334155;
        }
      `}</style>
    </div>
  );
}
