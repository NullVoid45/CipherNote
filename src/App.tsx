import React, { useState, useEffect } from 'react';
import { useNoteStore } from './store';
import LockScreen from './components/LockScreen';
import Sidebar from './components/Sidebar';
import NoteGrid from './components/NoteGrid';
import NoteEditor from './components/NoteEditor';
import GraphCanvas from './components/GraphCanvas';
import SettingsTab from './components/SettingsTab';
import { 
  FileText, Network, Settings, Lock, Wifi, Battery, Menu, 
  Trash2, ShieldCheck, Sun, Moon, Sparkles, Folder
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function App() {
  const { settings, lockApp, activeNoteId, setActiveNoteId, activeTab, setActiveTab } = useNoteStore();
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [phoneTime, setPhoneTime] = useState('16:22');

  // Real-time mobile clock synchronizer
  useEffect(() => {
    const updateTime = () => {
      const now = new Date();
      const hrs = String(now.getHours()).padStart(2, '0');
      const mins = String(now.getMinutes()).padStart(2, '0');
      setPhoneTime(`${hrs}:${mins}`);
    };
    updateTime();
    const timer = setInterval(updateTime, 1000);
    return () => clearInterval(timer);
  }, []);

  // Theme support
  useEffect(() => {
    const root = document.documentElement;
    if (settings.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.theme]);

  return (
    <div className={`min-h-screen w-screen flex items-center justify-center p-0 md:p-6 transition-all duration-300 ${
      settings.theme === 'dark' 
        ? 'bg-neutral-900 bg-linear-to-b from-neutral-900 to-neutral-950 text-neutral-100' 
        : 'bg-neutral-100 bg-linear-to-b from-neutral-100 to-neutral-200 text-neutral-900'
    }`}>
      
      {/* 
        SMARTPHONE SIMULATOR VESSEL (Obsidian Mobile Gate layout)
        Fills matching phone screen width-limit on desktop, scales perfectly as native page on small screens.
      */}
      <div className={`w-full h-full md:max-w-[420px] md:h-[840px] md:rounded-[40px] md:border-[10px] relative overflow-hidden flex flex-col shadow-[0_25px_60px_-15px_rgba(0,0,0,0.6)] ${
        settings.theme === 'dark'
          ? 'bg-neutral-950 border-neutral-800'
          : 'bg-neutral-50 border-neutral-300 shadow-[0_20px_50px_rgba(0,0,0,0.15)]'
      }`}>
        
        {/* TOP STATUS BAR HEADER (Simulates Apple iOS system top-rail) */}
        <div className={`h-11 w-full px-6 flex items-center justify-between font-sans text-[11px] font-semibold tracking-tight z-30 shrink-0 select-none ${
          settings.theme === 'dark' ? 'bg-neutral-950 text-neutral-300' : 'bg-neutral-50 text-neutral-800'
        }`}>
          {/* Hour metrics */}
          <span className="font-mono">{phoneTime}</span>

          {/* iOS Dynamic Island notch placeholder on desktop */}
          <div className="hidden md:block absolute left-1/2 -translate-x-1/2 top-2 w-28 h-5.5 rounded-full bg-black z-40 transition-transform duration-300 hover:scale-105 shadow-inner flex items-center justify-between px-3">
            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
            <span className="text-[7px] text-neutral-400 font-mono scale-90">Cipher Active</span>
          </div>

          <div className="flex items-center space-x-1.5">
            <Wifi className="w-3.5 h-3.5" />
            <span className="text-[9px] font-mono">5G</span>
            <Battery className="w-4 h-4 text-emerald-500" />
          </div>
        </div>

        {/* COMPONENT OUTLET GRID */}
        <div className="flex-1 w-full relative overflow-hidden min-h-0 flex flex-col">
          
          <AnimatePresence mode="wait">
            {/* If Locked, mount Auth System immediately */}
            {settings.isLocked ? (
              <motion.div
                key="lock-screen-vessel"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 z-40"
              >
                <LockScreen />
              </motion.div>
            ) : (
              <motion.div
                key="main-unlocked-outlets"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="w-full h-full flex flex-col overflow-hidden relative"
              >
                
                {/* 1. NOTES TAB MAIN GRID */}
                {activeTab === 'notes' && (
                  <div className="flex-1 w-full h-full flex flex-col overflow-hidden relative">
                    {/* Notes Detail Slate Editor or Lists Feed depending on selection state */}
                    <AnimatePresence mode="wait">
                      {activeNoteId ? (
                        <motion.div
                          key="editor-vessel-outlet"
                          initial={{ x: '100%' }}
                          animate={{ x: 0 }}
                          exit={{ x: '100%' }}
                          transition={{ type: 'spring', damping: 24, stiffness: 220 }}
                          className="absolute inset-0 z-20"
                        >
                          <NoteEditor />
                        </motion.div>
                      ) : (
                        <motion.div
                          key="feed-grid-outlet"
                          initial={{ opacity: 0 }}
                          animate={{ opacity: 1 }}
                          className="w-full h-full"
                        >
                          <NoteGrid onOpenDrawer={() => setIsDrawerOpen(true)} />
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                )}

                {/* 2. FORCE LINK MAP GRAPH VIEWPORT TAB */}
                {activeTab === 'graph' && (
                  <div className="flex-1 w-full h-full overflow-hidden">
                    <GraphCanvas />
                  </div>
                )}

                {/* 3. SYSTEM SECURITY PREFERENCE TAB */}
                {activeTab === 'settings' && (
                  <div className="flex-1 w-full h-full overflow-hidden">
                    <SettingsTab />
                  </div>
                )}

                {/* BOTTOM TAB NAVIGATOR (Apple themed bottom floating capsule bar) */}
                <div className={`h-[58px] border-t w-full flex items-center justify-around px-2 py-1.5 shrink-0 z-30 select-none ${
                  settings.theme === 'dark' 
                    ? 'bg-neutral-950 border-neutral-900 text-neutral-400' 
                    : 'bg-white border-neutral-200 text-neutral-600'
                }`}>
                  {/* Notes tab item */}
                  <button
                    onClick={() => {
                      setActiveTab('notes');
                      // Dismiss active note when shifting modes initially to prevent stacked blocks
                      setActiveNoteId(null);
                    }}
                    className={`flex flex-col items-center justify-center flex-1 py-1 text-center transition cursor-pointer ${
                      activeTab === 'notes' 
                        ? 'text-blue-500 scale-102 font-bold' 
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <FileText className="w-5 h-5 mb-0.5" />
                    <span className="text-[9px] uppercase tracking-wider">Notes</span>
                  </button>

                  {/* Graph connections Map tab item */}
                  <button
                    onClick={() => setActiveTab('graph')}
                    className={`flex flex-col items-center justify-center flex-1 py-1 text-center transition cursor-pointer ${
                      activeTab === 'graph' 
                        ? 'text-blue-500 scale-102 font-bold' 
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <Network className="w-5 h-5 mb-0.5" />
                    <span className="text-[9px] uppercase tracking-wider">Graph</span>
                  </button>

                  {/* Settings preference tab item */}
                  <button
                    onClick={() => setActiveTab('settings')}
                    className={`flex flex-col items-center justify-center flex-1 py-1 text-center transition cursor-pointer ${
                      activeTab === 'settings' 
                        ? 'text-blue-500 scale-102 font-bold' 
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <Settings className="w-5 h-5 mb-0.5" />
                    <span className="text-[9px] uppercase tracking-wider">Settings</span>
                  </button>
                </div>

                {/* SLIDEOVER FILE FOLDER BOOKLETS MENU OVERLAY (The Drawer) */}
                <Sidebar 
                  isOpen={isDrawerOpen} 
                  onClose={() => setIsDrawerOpen(false)} 
                />

              </motion.div>
            )}
          </AnimatePresence>

        </div>

        {/* BOTTOM HOME INDICATOR GESTURE PILL (Apple-like screen bezel accent) */}
        <div className={`h-5 w-full flex items-end justify-center pb-2 shrink-0 select-none ${
          settings.theme === 'dark' ? 'bg-neutral-950' : 'bg-neutral-50'
        }`}>
          <div className="w-32 h-1 rounded-full bg-neutral-600/60" />
        </div>

      </div>

    </div>
  );
}
