import React, { useState } from 'react';
import { useNoteStore } from '../store';
import { 
  Plus, Trash2, Inbox, Briefcase, Lightbulb, User, 
  Folder, FolderOpen, X, FileText, ChevronRight, Archive
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const { 
    notes, folders, settings, activeFolderId, 
    addFolder, deleteFolder, setActiveFolderId, renameFolder
  } = useNoteStore();

  const [newFolderName, setNewFolderName] = useState('');
  const [showAddFolder, setShowAddFolder] = useState(false);
  const [longPressedFolderId, setLongPressedFolderId] = useState<string | null>(null);
  const [renameFolderId, setRenameFolderId] = useState<string | null>(null);
  const [editFolderName, setEditFolderName] = useState('');
  const timerRef = React.useRef<number | null>(null);

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (newFolderName.trim()) {
      addFolder(newFolderName.trim());
      setNewFolderName('');
      setShowAddFolder(false);
    }
  };

  const getFolderIcon = (iconName?: string) => {
    switch (iconName) {
      case 'Briefcase': return <Briefcase className="w-4 h-4 text-neutral-400" />;
      case 'Lightbulb': return <Lightbulb className="w-4 h-4 text-neutral-400" />;
      case 'User': return <User className="w-4 h-4 text-neutral-400" />;
      case 'Archive': return <Archive className="w-4 h-4 text-neutral-400" />;
      case 'Inbox':
      default: return <Folder className="w-4 h-4 text-neutral-400" />;
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop Blur Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs transition"
          />

          {/* Slide-out Drawer Panel */}
          <motion.div
            initial={{ x: '-100%' }}
            animate={{ x: 0 }}
            exit={{ x: '-100%' }}
            transition={{ type: 'spring', damping: 25, stiffness: 220 }}
            className={`fixed top-0 bottom-0 left-0 w-72 z-50 flex flex-col shadow-2xl transition border-r ${
              settings.theme === 'dark' 
                ? 'bg-neutral-950 border-neutral-900 text-neutral-200' 
                : 'bg-white border-neutral-250 text-neutral-800'
            }`}
          >
            {/* Drawer Header */}
            <div className={`p-4 flex items-center justify-between border-b ${
              settings.theme === 'dark' ? 'border-neutral-900' : 'border-neutral-200'
            }`}>
              <div className="flex items-center space-x-2.5">
                <span className="p-1.5 rounded-xl bg-blue-600 text-white flex items-center justify-center">
                  <FolderOpen className="w-4 h-4" />
                </span>
                <span className="font-display font-semibold text-lg tracking-tight text-neutral-900 dark:text-neutral-100">
                  Cipher Notes
                </span>
              </div>
              
              <button
                onClick={onClose}
                className={`p-1.5 rounded-lg border transition ${
                  settings.theme === 'dark'
                    ? 'bg-neutral-900 border-neutral-800 text-neutral-400 hover:text-white'
                    : 'bg-neutral-100 border-neutral-250 text-neutral-500 hover:text-neutral-800'
                }`}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Folder Selection list container */}
            <div className="flex-1 overflow-y-auto px-4 py-5 space-y-4 no-scrollbar">
              <div className="flex items-center justify-between px-2 mb-1">
                <span className="text-[10px] font-bold tracking-wider text-neutral-500 uppercase">
                  ACTIVE FOLDERS
                </span>
                
                <button
                  onClick={() => setShowAddFolder(!showAddFolder)}
                  className="text-neutral-400 hover:text-blue-400 transition"
                  title="Create a folder"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              {/* Form to insert quick folder name */}
              {showAddFolder && (
                <form onSubmit={handleCreateFolder} className="px-1 flex items-center gap-1.5 mb-2">
                  <input
                    id="drawer-folder-input"
                    autoFocus
                    required
                    type="text"
                    placeholder="New Folder..."
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    className={`flex-1 text-xs px-2.5 py-1.5 rounded-lg focus:outline-none transition ${
                      settings.theme === 'dark' 
                        ? 'bg-neutral-900 border border-neutral-800 text-neutral-200' 
                        : 'bg-neutral-100 border border-neutral-250 text-neutral-800'
                    }`}
                  />
                  <button 
                    type="submit" 
                    className="p-1.5 rounded-lg bg-blue-600 text-white hover:bg-blue-500 transition"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </form>
              )}

              {/* Folders iteration list */}
              <div className="space-y-1 relative">
                {folders.map((folder) => {
                  const isActive = activeFolderId === folder.id;
                  const isRenaming = renameFolderId === folder.id;
                  
                  // Count matches: either note.folderId is mapped, or note has a tag matching the folder ID!
                  let count = 0;
                  if (folder.id === 'all') {
                    count = notes.filter(n => !n.isArchived).length;
                  } else if (folder.id === 'archive') {
                    count = notes.filter(n => n.isArchived).length;
                  } else {
                    count = notes.filter(n => !n.isArchived && (n.folderId === folder.id || n.tags.includes(folder.id))).length;
                  }

                  return (
                    <div 
                      key={folder.id}
                      onPointerDown={() => {
                        if (['all', 'archive'].includes(folder.id)) return;
                        timerRef.current = window.setTimeout(() => setLongPressedFolderId(folder.id), 600);
                      }}
                      onPointerUp={() => { if (timerRef.current) clearTimeout(timerRef.current); }}
                      onPointerCancel={() => { if (timerRef.current) clearTimeout(timerRef.current); }}
                      onClick={() => {
                        if (longPressedFolderId || isRenaming) return;
                        setActiveFolderId(folder.id);
                        onClose(); // Automatically close drawer on selection
                      }}
                      id={`drawer-folder-item-${folder.id}`}
                      className={`group flex items-center justify-between px-3 py-2.5 rounded-xl cursor-pointer transition text-xs font-semibold relative ${
                        isActive 
                          ? (settings.theme === 'dark' ? 'bg-blue-900/30 text-blue-400' : 'bg-blue-50 text-blue-600')
                          : (settings.theme === 'dark' ? 'hover:bg-neutral-900/40 text-neutral-400 hover:text-neutral-200' : 'hover:bg-neutral-100 text-neutral-600')
                      }`}
                    >
                      <div className="flex items-center space-x-2.5 flex-1 min-w-0 pr-2">
                        {folder.id === 'all' ? <FileText className="w-4 h-4 text-blue-400 shrink-0" /> : getFolderIcon(folder.icon)}
                        {isRenaming ? (
                           <input
                             autoFocus
                             value={editFolderName}
                             onChange={e => setEditFolderName(e.target.value)}
                             onBlur={() => {
                               if (editFolderName.trim()) {
                                 renameFolder(folder.id, editFolderName.trim());
                               }
                               setRenameFolderId(null);
                             }}
                             onKeyDown={e => {
                               if (e.key === 'Enter') e.currentTarget.blur();
                             }}
                             className="bg-transparent border-b border-blue-500 w-full outline-none text-neutral-900 dark:text-neutral-100"
                           />
                        ) : (
                           <span className="truncate">{folder.name}</span>
                        )}
                      </div>
                      
                      <div className="flex items-center space-x-2 shrink-0">
                        <span className={`text-[10px] px-1.5 py-0.5 rounded-full ${
                          isActive 
                            ? 'bg-blue-500/20 text-blue-400' 
                            : 'bg-neutral-800/10 text-neutral-500'
                        }`}>
                          {count}
                        </span>
                      </div>

                      <AnimatePresence>
                        {longPressedFolderId === folder.id && (
                          <React.Fragment key={`menu-${folder.id}`}>
                            <div 
                              className="fixed inset-0 z-40" 
                              onClick={(e) => {
                                e.stopPropagation();
                                setLongPressedFolderId(null);
                              }} 
                            />
                            <motion.div 
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              exit={{ opacity: 0, scale: 0.95 }}
                              className={`absolute right-8 top-8 z-50 w-32 rounded-xl shadow-xl border overflow-hidden ${
                                settings.theme === 'dark' ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-200'
                              }`}
                            >
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditFolderName(folder.name);
                                setRenameFolderId(folder.id);
                                setLongPressedFolderId(null);
                              }}
                              className="w-full text-left px-4 py-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                            >
                              Rename
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                deleteFolder(folder.id);
                                setLongPressedFolderId(null);
                                if (activeFolderId === folder.id) {
                                  setActiveFolderId('all');
                                }
                              }}
                              className="w-full text-left px-4 py-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-500/10 transition pointer-events-auto"
                            >
                              Delete
                            </button>
                          </motion.div>
                          </React.Fragment>
                        )}
                      </AnimatePresence>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Drawer Footer Information */}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
