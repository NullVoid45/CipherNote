import React, { useState } from 'react';
import { useNoteStore } from '../store';
import { Settings, ShieldCheck, Key, RefreshCw, X, HelpCircle, Lock } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export default function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { settings, updateSettings, resetToDefault } = useNoteStore();
  const [tempKey, setTempKey] = useState(settings.cipherKey);
  const [tempPin, setTempPin] = useState(settings.pinCode);
  const [tempPwd, setTempPwd] = useState(settings.passwordString);
  const [showSavedMsg, setShowSavedMsg] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      cipherKey: tempKey.trim() || 'OBSIDIAN_KEEP_2026',
      pinCode: tempPin.trim() || '1111',
      passwordString: tempPwd.trim() || 'admin'
    });
    setShowSavedMsg(true);
    setTimeout(() => {
      setShowSavedMsg(false);
      onClose();
    }, 1000);
  };

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs">
      <div className={`w-full max-w-md rounded-2xl border p-6 space-y-6 ${
        settings.theme === 'dark' 
          ? 'bg-neutral-950 border-neutral-900 text-neutral-100' 
          : 'bg-white border-neutral-200 text-neutral-950'
      } shadow-2xl`}>
        
        {/* Title bar */}
        <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
          <div className="flex items-center space-x-2">
            <Settings className="w-5 h-5 text-blue-400" />
            <h2 className="font-display font-semibold text-sm">System & Crypto Configuration</h2>
          </div>
          <button 
            onClick={onClose}
            id="settings-close-btn"
            className="p-1 rounded bg-neutral-900/40 text-neutral-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Form settings */}
        <form onSubmit={handleSave} className="space-y-4">
          <div className="space-y-1">
            <label className="block text-[10px] uppercase tracking-wider text-neutral-500 font-medium font-mono">
              Privacy Cipher Key (Morse Target)
            </label>
            <input
              id="settings-cipher-key-input"
              type="text"
              value={tempKey}
              onChange={(e) => setTempKey(e.target.value)}
              placeholder="Enter cipher key..."
              className="w-full px-3 py-2 text-xs rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 bg-neutral-900/40 border border-neutral-800"
            />
            <p className="text-[9px] text-neutral-500 font-mono">
              Used inside the Morse Toggle to XOR encrypt note bodies before displaying Morse dashes.
            </p>
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] uppercase tracking-wider text-neutral-500 font-medium font-mono">
              Lockscreen PIN Code (4 Digits)
            </label>
            <input
              id="settings-pin-input"
              type="text"
              maxLength={4}
              pattern="\d{4}"
              value={tempPin}
              onChange={(e) => setTempPin(e.target.value.replace(/\D/g, ''))}
              placeholder="1111"
              className="w-full px-3 py-2 text-xs rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 bg-neutral-900/40 border border-neutral-800"
            />
          </div>

          <div className="space-y-1">
            <label className="block text-[10px] uppercase tracking-wider text-neutral-500 font-medium font-mono">
              Master System Password
            </label>
            <input
              id="settings-password-input"
              type="text"
              value={tempPwd}
              onChange={(e) => setTempPwd(e.target.value)}
              placeholder="admin"
              className="w-full px-3 py-2 text-xs rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500 bg-neutral-900/40 border border-neutral-800"
            />
          </div>

          {/* Action buttons */}
          <div className="flex gap-3 pt-2">
            <button
              type="submit"
              id="settings-save-submit-btn"
              className="flex-1 py-2 rounded-xl text-xs font-semibold bg-blue-600 text-white hover:bg-blue-500 transition shadow-md"
            >
              {showSavedMsg ? '✓ Settings Synced' : 'Save System Settings'}
            </button>
            <button
              type="button"
              onClick={() => {
                if(confirm("Confirm action? Resetting wiles away all custom files and restores defaults.")) {
                  resetToDefault();
                  onClose();
                }
              }}
              id="settings-reset-defaults-btn"
              className="px-4 py-2 rounded-xl text-xs bg-red-950/20 text-red-400 hover:bg-neutral-800 transition"
            >
              Reset All
            </button>
          </div>
        </form>

        <div className="p-3.5 rounded-lg bg-neutral-900/30 border border-neutral-900 leading-normal text-[10px] text-neutral-500">
          <p className="font-semibold text-neutral-300 mb-1">Local Sandbox Mode Rules:</p>
          <p>These values operate in your secure client sandbox environment. Locking is persisted locally, rendering custom data invisible to plain physical view ports.</p>
        </div>

      </div>
    </div>
  );
}
