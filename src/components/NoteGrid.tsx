import React, { useState, useRef } from 'react';
import { useNoteStore } from '../store';
import { 
  Grid, List as ListIcon, Search, Calendar, Tag, Plus, 
  Trash2, FileText, Image, Volume2, ShieldCheck, Video, Menu,
  Archive, Network, Folder, ArrowLeft
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface NoteGridProps {
  onOpenDrawer: () => void;
}

export default function NoteGrid({ onOpenDrawer }: NoteGridProps) {
  const { 
    notes, settings, activeNoteId, activeFolderId, activeTag, 
    viewMode, searchQuery, setActiveNoteId, setViewMode, setSearchQuery, 
    addNote, folders, updateNote, deleteNote, setHighlightedNodeId, setActiveTab
  } = useNoteStore();

  const [longPressedNote, setLongPressedNote] = useState<string | null>(null);
  const [showMoveMenu, setShowMoveMenu] = useState(false);
  const [draggingNoteId, setDraggingNoteId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const dragInProgress = useRef(false);

  const handleCreateNote = () => {
    const targetFolder = activeFolderId === 'all' ? 'work' : (activeFolderId || 'all');
    const newId = addNote(targetFolder);
    setActiveNoteId(newId);
  };

  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  // Filter notes based on folder, tag, and search query
  const filteredNotes = notes.filter((note) => {
    if (activeFolderId === 'archive') {
      return note.isArchived;
    }
    
    if (note.isArchived && activeFolderId !== 'archive') return false;

    let folderMatch = true;
    if (activeFolderId && activeFolderId !== 'all') {
      const isDirectFolder = note.folderId === activeFolderId;
      const isAutoRouteTag = note.tags.includes(activeFolderId);
      folderMatch = isDirectFolder || isAutoRouteTag;
    }

    const tagMatch = !activeTag || note.tags.includes(activeTag);

    const terms = searchQuery.toLowerCase();
    const searchMatch = !searchQuery || 
                        note.title.toLowerCase().includes(terms) || 
                        note.content.toLowerCase().includes(terms);

    return folderMatch && tagMatch && searchMatch;
  }).sort((a, b) => sortOrder === 'desc' ? b.updatedAt - a.updatedAt : a.updatedAt - b.updatedAt);

  return (
    <div className={`w-full h-full flex flex-col transition ${
      settings.theme === 'dark' 
        ? 'bg-neutral-950 text-neutral-100' 
        : 'bg-neutral-50 text-neutral-900'
    }`}>
      
      {/* SEARCH AND NAVIGATION SUB-BAR HEADER */}
      <div className={`p-4 border-b flex flex-col space-y-3 shrink-0 ${
        settings.theme === 'dark' ? 'border-neutral-900/60' : 'bg-white border-neutral-205'
      }`}>
        {/* Top line with menu drawer trigger and searching */}
        <div className="flex items-center space-x-2.5">
          {/* Menu Drawer Button (to select folders) */}
          <button
            onClick={onOpenDrawer}
            id="notegrid-menu-drawer-btn"
            className={`p-2 rounded-xl transition cursor-pointer active:scale-95 ${
              settings.theme === 'dark'
                ? 'bg-neutral-900 border border-neutral-800 text-neutral-300 hover:text-white'
                : 'bg-neutral-100 border border-neutral-200 text-neutral-700 hover:bg-neutral-150'
            }`}
            title="Notebook folders list"
          >
            <Menu className="w-4 h-4" />
          </button>

          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-500" />
            <input
              id="notegrid-search-input"
              type="text"
              placeholder="Search secure database keys..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className={`w-full pl-8 pr-3 py-2 rounded-xl text-xs focus:outline-none transition ${
                settings.theme === 'dark'
                  ? 'bg-neutral-900 border border-neutral-800 text-neutral-200 focus:border-neutral-700'
                  : 'bg-neutral-100 border border-neutral-200 text-neutral-800 focus:border-neutral-300'
              }`}
            />
          </div>
        </div>

        {/* Chronological list toggler & fresh draft Composer */}
        <div className="flex items-center justify-between">
          <div className="flex items-center space-x-1 p-1 rounded-xl bg-neutral-900/10 dark:bg-neutral-900/30 border border-neutral-850 dark:border-neutral-900">
            <button
              onClick={() => setSortOrder(sortOrder === 'desc' ? 'asc' : 'desc')}
              className="p-1.5 rounded-lg transition cursor-pointer text-neutral-500 hover:text-neutral-300"
              title={sortOrder === 'desc' ? 'Sort: Newest First' : 'Sort: Oldest First'}
            >
              <Calendar className="w-3.5 h-3.5" />
            </button>
            <div className="w-[1px] h-4 bg-neutral-300 dark:bg-neutral-800 mx-0.5" />
            <button
              onClick={() => setViewMode('gallery')}
              id="notegrid-toggle-gallery-btn"
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === 'gallery' 
                  ? 'bg-blue-600 text-white' 
                  : 'text-neutral-500 hover:text-neutral-300'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              id="notegrid-toggle-list-btn"
              className={`p-1.5 rounded-lg transition cursor-pointer ${
                viewMode === 'list' 
                  ? 'bg-blue-600 text-white' 
                  : 'text-neutral-500 hover:text-neutral-400'
              }`}
            >
              <ListIcon className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={handleCreateNote}
            id="notegrid-new-note-btn"
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs bg-blue-600 hover:bg-blue-505 text-white font-semibold transition active:scale-95 shadow-md shadow-blue-600/10 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Composer</span>
          </button>
        </div>
      </div>

      {/* ACTIVE FOLDER HEADING AND COUNTER */}
      <div className="px-4 py-2 shrink-0 flex items-center justify-between text-[11px] text-neutral-500 font-mono">
        <span>
          {filteredNotes.length} logs
        </span>
      </div>

      {/* FEED SCROLL VIEW */}
      <div className="flex-1 overflow-y-auto p-4 space-y-3 no-scrollbar pb-20">
        {filteredNotes.length === 0 ? (
          <div className="h-4/5 flex flex-col items-center justify-center text-center p-6 text-neutral-500 space-y-2">
            <FileText className="w-10 h-10 opacity-30 animate-pulse text-blue-400" />
            <h3 className="text-xs font-semibold text-neutral-300">No notes discovered</h3>
            <p className="text-[10px] text-neutral-550 max-w-xs leading-normal">
              There are no notes inside this capsule. Tap "+ Composer" above to seed.
            </p>
          </div>
        ) : (
          <div className={viewMode === 'gallery' ? 'grid grid-cols-1 gap-3' : 'space-y-2'}>
            {filteredNotes.map((note) => {
              const isSelected = activeNoteId === note.id;
              const formattedDate = new Date(note.updatedAt).toLocaleDateString(undefined, {
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
              });

              const previewText = note.isEncrypted 
                ? "•- -••• -•-•   -••- •- •-•-••  [Encrypted Morse Locked]" 
                : note.content;

              return (
                <div key={note.id} className="relative rounded-2xl overflow-hidden shadow-xs group">
                  <div className={`absolute inset-0 flex justify-between items-center px-6 bg-neutral-100 dark:bg-neutral-900 z-0 transition-opacity duration-300 ${draggingNoteId === note.id ? 'opacity-100' : 'opacity-0'}`}>
                    <div className="text-emerald-500 font-bold flex flex-col items-center"><Archive className="w-5 h-5 mb-1"/>Archive</div>
                    <div className="text-red-500 font-bold flex flex-col items-center"><Trash2 className="w-5 h-5 mb-1"/>Delete</div>
                  </div>
                  <motion.div
                    drag="x"
                    dragConstraints={{ left: 0, right: 0 }}
                    onDragStart={() => { dragInProgress.current = true; setDraggingNoteId(note.id); }}
                    onDragEnd={(e, info) => {
                      setTimeout(() => { dragInProgress.current = false; setDraggingNoteId(null); }, 100);
                      const DRAG_THRESHOLD = 80;
                      if (info.offset.x > DRAG_THRESHOLD) {
                        if (confirm('Permanently delete note?')) {
                          deleteNote(note.id);
                        }
                      } else if (info.offset.x < -DRAG_THRESHOLD) {
                        updateNote(note.id, { isArchived: !note.isArchived });
                      }
                    }}
                    onPointerDown={() => {
                      if (dragInProgress.current) return;
                      timerRef.current = window.setTimeout(() => {
                        setLongPressedNote(note.id);
                        setShowMoveMenu(false);
                        if (window.navigator && window.navigator.vibrate) {
                          window.navigator.vibrate(50);
                        }
                      }, 600);
                    }}
                    onPointerUp={() => { if (timerRef.current) clearTimeout(timerRef.current); }}
                    onPointerCancel={() => { if (timerRef.current) clearTimeout(timerRef.current); }}
                    onClick={() => {
                      if (!dragInProgress.current && longPressedNote !== note.id) {
                         setActiveNoteId(note.id);
                      }
                    }}
                    id={`note-card-${note.id}`}
                    className={`p-4 rounded-2xl border cursor-pointer select-none relative z-10 w-full ${
                      isSelected
                        ? (settings.theme === 'dark' 
                            ? 'bg-neutral-900 border-blue-600 shadow-xl' 
                            : 'bg-white border-blue-500 shadow-md')
                        : (settings.theme === 'dark'
                            ? 'bg-neutral-900/90 border-neutral-800'
                            : 'bg-white border-neutral-200')
                    }`}
                  >
                    {/* Notes Header Attributes */}
                    <div className="flex items-start justify-between mb-1.5 gap-2">
                      <h3 className="font-display font-bold text-base truncate flex-1 text-neutral-800 dark:text-neutral-100">
                        {note.title || 'Untitled note'}
                      </h3>
                      
                      <div className="flex items-center space-x-1 shrink-0">
                        {note.isEncrypted && (
                          <span className="p-0.5 rounded bg-emerald-500/10 text-emerald-400" title="Morse encryption active">
                            <ShieldCheck className="w-3 h-3" />
                          </span>
                        )}
                        {note.isBackedUp && (
                          <span className="text-[9px] font-mono text-neutral-500">
                            ☁️
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Body Preview snippet */}
                    {viewMode === 'gallery' && (
                      <p className="text-[11px] text-neutral-500 leading-relaxed line-clamp-2 mb-2">
                        {previewText || <span className="italic opacity-50">Empty blueprint draft</span>}
                      </p>
                    )}

                    {/* Attachment badges inside widget */}
                    {viewMode === 'gallery' && note.attachments && note.attachments.length > 0 && (
                      <div className="flex flex-wrap gap-1 mb-2">
                        {note.attachments.map((a) => (
                          <div key={a.id} className="inline-flex items-center gap-1 bg-neutral-950 border border-neutral-850 px-2 py-0.5 rounded text-[8px] font-mono text-neutral-400">
                            {a.type === 'image' && <Image className="w-2.5 h-2.5 text-blue-400" />}
                            {a.type === 'audio' && <Volume2 className="w-2.5 h-2.5 text-amber-500" />}
                            {a.type === 'video' && <Video className="w-2.5 h-2.5 text-red-500" />}
                            <span className="truncate max-w-[50px]">{a.name}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Note Timeline & folder metrics */}
                    <div className="flex items-center justify-between text-[9px] text-neutral-600 font-mono mt-2 pt-2 border-t border-neutral-900/10">
                      <div className="flex items-center space-x-1">
                        <Calendar className="w-2.5 h-2.5 opacity-60" />
                        <span>{formattedDate}</span>
                      </div>

                      {note.tags && note.tags.length > 0 && (
                        <div className="flex items-center gap-1 max-w-[130px] overflow-hidden truncate">
                          <Tag className="w-2.5 h-2.5 opacity-60 shrink-0" />
                          <span className="truncate uppercase text-[8px] text-blue-400 font-semibold bg-blue-500/10 px-1 py-0.5 rounded">
                            {note.tags[0]}
                          </span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <AnimatePresence>
        {longPressedNote && (
          <motion.div 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4"
            onClick={() => { setLongPressedNote(null); setShowMoveMenu(false); }}
          >
            <motion.div 
              initial={{ scale: 0.95 }} 
              animate={{ scale: 1 }} 
              exit={{ scale: 0.95 }}
              className={`w-full max-w-sm rounded-2xl border shadow-2xl p-2 ${
                settings.theme === 'dark' ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-200'
              }`}
              onClick={e => e.stopPropagation()}
            >
              {!showMoveMenu ? (
                <div className="flex flex-col">
                  <div className={`p-3 border-b font-semibold text-sm ${settings.theme === 'dark' ? 'border-neutral-800 text-neutral-100' : 'border-neutral-100 text-neutral-800'}`}>Note Options</div>
                  <div className="mt-1">
                    <button onClick={() => setShowMoveMenu(true)} className="w-full flex py-3 px-4 items-center gap-3 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition rounded-xl text-sm">
                      <Folder className="w-4 h-4 text-blue-500" /> 
                      <span className="text-neutral-700 dark:text-neutral-200">Move to Label/Folder</span>
                    </button>
                    <button onClick={() => {
                      setHighlightedNodeId(longPressedNote);
                      setActiveTab('graph');
                      setLongPressedNote(null);
                    }} className="w-full flex py-3 px-4 items-center gap-3 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition rounded-xl text-sm">
                      <Network className="w-4 h-4 text-emerald-500" /> 
                      <span className="text-neutral-700 dark:text-neutral-200">Show in Graph</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col">
                  <div className={`flex items-center px-4 py-3 border-b gap-2 ${settings.theme === 'dark' ? 'border-neutral-800 text-neutral-100' : 'border-neutral-100 text-neutral-800'}`}>
                    <button onClick={() => setShowMoveMenu(false)} className="p-1 hover:bg-neutral-100 dark:hover:bg-neutral-800 rounded text-neutral-500">
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <span className="font-semibold text-sm">Select Destination Label</span>
                  </div>
                  <div className="max-h-48 overflow-y-auto p-1 mt-1">
                    {folders.filter(f => f.id !== 'all' && f.id !== 'archive').map((folder) => (
                      <button
                        key={folder.id}
                        onClick={() => {
                          updateNote(longPressedNote, { folderId: folder.id });
                          setLongPressedNote(null);
                          setShowMoveMenu(false);
                        }}
                        className="w-full flex py-2.5 px-4 items-center gap-3 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition rounded-xl text-sm"
                      >
                        <Folder className="w-4 h-4 text-neutral-400" /> 
                        <span className="text-neutral-700 dark:text-neutral-200">{folder.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
