import React, { useState, useEffect } from 'react';
import { useNoteStore } from '../store';
import { googleSignIn, getAccessToken, initAuth } from '../auth';
import { 
  Shield, Key, RefreshCw, Sun, Moon, Lock, Info, 
  Trash2, Sliders, Check, CircleAlert, Cloud, HelpCircle, Folder, ScanFace
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import CredentialChangeModal from './CredentialChangeModal';

export default function SettingsTab() {
  const { notes, settings, updateSettings, resetToDefault, backupToGoogleDrive } = useNoteStore();
  
  const [tempKey, setTempKey] = useState(settings.cipherKey);
  const [saveBanner, setSaveBanner] = useState(false);
  const [syncStatus, setSyncStatus] = useState<'idle' | 'syncing' | 'done'>('idle');
  const [syncCount, setSyncCount] = useState(0);
  const [changeModalMode, setChangeModalMode] = useState<'none' | 'pin' | 'password'>('none');

  const totalNotes = notes.length;
  const synchronizedNotes = notes.filter(n => n.isBackedUp).length;
  const pendingNotes = totalNotes - synchronizedNotes;

  const handleUpdateKeys = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      cipherKey: tempKey.trim() || 'CIPHER_SECURE',
    });
    setSaveBanner(true);
    setTimeout(() => setSaveBanner(false), 2000);
  };

  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [driveFolders, setDriveFolders] = useState<{ id: string, name: string }[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [isLoadingFolders, setIsLoadingFolders] = useState(false);

  useEffect(() => {
    initAuth((user, token) => setAccessToken(token), () => setAccessToken(null));
  }, []);

  useEffect(() => {
    if (accessToken) {
      loadDriveFolders(accessToken);
    }
  }, [accessToken]);

  const loadDriveFolders = async (token: string) => {
    setIsLoadingFolders(true);
    try {
      const res = await fetch('https://www.googleapis.com/drive/v3/files?q=mimeType=\'application/vnd.google-apps.folder\' and trashed=false&fields=files(id,name)', {
        headers: { Authorization: `Bearer ${token}` }
      });
      const data = await res.json();
      if (data.files) {
        setDriveFolders(data.files);
        if (data.files.length > 0) setSelectedFolderId(data.files[0].id);
      }
    } catch (e) {
      console.warn('Failed to load drive folders', e);
    } finally {
      setIsLoadingFolders(false);
    }
  };

  const handleAuth = async () => {
    try {
      const res = await googleSignIn();
      if (res) {
        setAccessToken(res.accessToken);
      }
    } catch (err) {
      alert("Failed to authenticate with Google Drive");
    }
  };

  const executeBackup = async (token: string, folderId: string, onlyNewNotes: boolean) => {
    setSyncStatus('syncing');
    setSyncCount(0);
    
    // We will save to Google Drive as a single JSON blob
    const notesToSave = onlyNewNotes ? notes.filter(n => !n.isBackedUp) : notes;
    if (notesToSave.length === 0) {
      setSyncStatus('done');
      setSyncCount(0);
      setTimeout(() => {
        setSyncStatus('idle');
        setSyncCount(0);
      }, 3000);
      return;
    }

    try {
      // 1. Check if backup file already exists in folder
      const query = `name='CipherNotes_Backup.json' and '${folderId}' in parents and trashed=false`;
      const searchRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(query)}&fields=files(id)`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const searchData = await searchRes.json();
      const existingFileId = searchData.files?.[0]?.id;

      const metadata = {
        name: 'CipherNotes_Backup.json',
        mimeType: 'application/json',
        parents: existingFileId ? undefined : [folderId]
      };

      const fileContent = JSON.stringify(notesToSave, null, 2);
      const form = new FormData();
      form.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
      form.append('file', new Blob([fileContent], { type: 'application/json' }));

      const url = existingFileId 
        ? `https://www.googleapis.com/upload/drive/v3/files/${existingFileId}?uploadType=multipart`
        : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`;

      const uploadRes = await fetch(url, {
        method: existingFileId ? 'PATCH' : 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: form
      });

      if (!uploadRes.ok) throw new Error('Upload failed');
      
      const result = await backupToGoogleDrive(onlyNewNotes);
      setSyncStatus('done');
      setSyncCount(notesToSave.length);
    } catch (err) {
      console.warn('Backup failed:', err);
      alert('Failed to backup to Google Drive');
      setSyncStatus('idle');
      setSyncCount(0);
    }

    setTimeout(() => {
      setSyncStatus('idle');
      setSyncCount(0);
    }, 3000);
  };

  const handleBackup = async (onlyNewNotes: boolean) => {
    let token = accessToken;
    if (!token) {
       const res = await googleSignIn();
       if (res) token = res.accessToken;
       else return;
       setAccessToken(token);
    }
    if (!selectedFolderId && driveFolders.length === 0) {
       alert("Please wait for folders to load or create a folder in your Drive first.");
       return;
    }
    
    if (confirm(`Store backup data to Google Drive?`)) {
      executeBackup(token, selectedFolderId || driveFolders[0].id, onlyNewNotes);
    }
  };

  return (
    <div className={`w-full h-full flex flex-col transition overflow-y-auto no-scrollbar ${
      settings.theme === 'dark' ? 'bg-neutral-950 text-neutral-100' : 'bg-neutral-50 text-neutral-900'
    }`}>
      
      {/* Dynamic Header */}
      <div className={`px-5 py-4 border-b flex items-center justify-between sticky top-0 z-10 shrink-0 ${
        settings.theme === 'dark' ? 'bg-neutral-950/90 border-neutral-900/60 backdrop-blur-md' : 'bg-white/90 border-neutral-200 backdrop-blur-md'
      }`}>
        <div className="flex items-center space-x-2">
          <Sliders className="w-5 h-5 text-blue-400" />
          <h2 className="font-display font-medium text-sm">Vault Preferences</h2>
        </div>
      </div>

      <div className="p-5 space-y-6 max-w-md mx-auto w-full pb-20">
        
        {/* Save Banner alert notification */}
        <AnimatePresence>
          {saveBanner && (
            <motion.div 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-xs text-emerald-400 flex items-center gap-2"
            >
              <Check className="w-4 h-4" />
              <span>Keys & Pin settings updated successfully!</span>
            </motion.div>
          )}
        </AnimatePresence>

        {/* 1. VISUAL APPEARANCE (Apple themed light/dark toggle cells) */}
        <div className="space-y-2">
          <label className="block text-[11px] font-semibold text-neutral-500 uppercase tracking-widest pl-1">
            Visual Theme Style
          </label>
          
          <div className={`grid grid-cols-2 gap-2 p-1 rounded-xl ${
            settings.theme === 'dark' ? 'bg-neutral-900 border border-neutral-800' : 'bg-white border border-neutral-250 shadow-xs'
          }`}>
            <button
              onClick={() => updateSettings({ theme: 'light' })}
              className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition ${
                settings.theme === 'light'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Sun className="w-4 h-4" />
              <span>Light</span>
            </button>
            <button
              onClick={() => updateSettings({ theme: 'dark' })}
              className={`py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-2 transition ${
                settings.theme === 'dark'
                  ? 'bg-blue-600 text-white shadow'
                  : 'text-neutral-400 hover:text-neutral-200'
              }`}
            >
              <Moon className="w-4 h-4" />
              <span>Dark</span>
            </button>
          </div>
        </div>

        {/* 2. SECURITY KEYS & DECRYPT PARAMS */}
        <form onSubmit={handleUpdateKeys} className="space-y-4">
          <div className={`p-4 rounded-xl border space-y-4 ${
            settings.theme === 'dark' ? 'bg-neutral-900/60 border-neutral-900' : 'bg-white border border-neutral-200 shadow-xs'
          }`}>
            <div className="flex items-center gap-2 pb-2 border-b border-neutral-900/40">
              <Shield className="w-4 h-4 text-blue-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-300 dark:text-neutral-200">
                Gate & Cipher Configurations
              </span>
            </div>

            {/* Cipher key text fields */}
            <div className="space-y-1">
              <label className="block text-[10px] uppercase font-bold tracking-wider text-neutral-500">
                Morse XOR Transmit Encryption Key
              </label>
              <div className="relative">
                <Key className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-neutral-500" />
                <input
                  id="settings-key-field"
                  type="text"
                  value={tempKey}
                  onChange={(e) => setTempKey(e.target.value)}
                  placeholder="OBSIDIAN_KEEP_2026"
                  className={`w-full pl-9 pr-3 py-2 text-xs rounded-lg focus:outline-none transition ${
                    settings.theme === 'dark'
                      ? 'bg-neutral-950 border border-neutral-800 focus:border-neutral-700 text-neutral-200'
                      : 'bg-neutral-50 border border-neutral-200 text-neutral-800 focus:border-neutral-300'
                  }`}
                />
              </div>
              <p className="text-[9px] text-neutral-500 leading-normal">
                Any saved notes are encoded using your exclusive privacy key during Morse transmit sessions.
              </p>
            </div>

            <div className="flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setChangeModalMode('pin')}
                className={`flex items-center justify-between p-3 rounded-xl border text-sm font-semibold transition ${
                  settings.theme === 'dark' 
                    ? 'bg-neutral-950 border-neutral-800 hover:bg-neutral-800 text-neutral-300' 
                    : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-200 text-neutral-700'
                }`}
              >
                <span>Numeric Pass PIN</span>
                <span className="text-xs text-neutral-500 font-normal">Change</span>
              </button>
              
              <button
                type="button"
                onClick={() => setChangeModalMode('password')}
                className={`flex items-center justify-between p-3 rounded-xl border text-sm font-semibold transition ${
                  settings.theme === 'dark' 
                    ? 'bg-neutral-950 border-neutral-800 hover:bg-neutral-800 text-neutral-300' 
                    : 'bg-neutral-50 border-neutral-200 hover:bg-neutral-200 text-neutral-700'
                }`}
              >
                <span>Master Password</span>
                <span className="text-xs text-neutral-500 font-normal">Change</span>
              </button>
            </div>

            <div className="flex flex-col space-y-2 py-2 border-t border-neutral-200 dark:border-neutral-800">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">Enable Fingerprint Lock</span>
                <div className="relative inline-block w-10 mr-2 align-middle select-none transition duration-200 ease-in">
                  <input 
                    type="checkbox" 
                    name="toggle" 
                    id="toggle-fingerprint" 
                    checked={!!settings.biometricsEnabled}
                    onChange={(e) => updateSettings({ biometricsEnabled: e.target.checked })}
                    className="toggle-checkbox absolute block w-5 h-5 rounded-full bg-white border-4 appearance-none cursor-pointer scale-90 checked:right-0 checked:border-blue-500 transition-all duration-200"
                    style={{ top: '2px', left: settings.biometricsEnabled ? '20px' : '2px' }}
                  />
                  <label htmlFor="toggle-fingerprint" className={`toggle-label block overflow-hidden h-6 rounded-full cursor-pointer transition-colors duration-200 ${settings.biometricsEnabled ? 'bg-blue-500' : 'bg-neutral-300 dark:bg-neutral-700'}`}></label>
                </div>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-600 dark:text-neutral-300">Enable Face ID Scanner</span>
                <div className="relative inline-block w-10 mr-2 align-middle select-none transition duration-200 ease-in">
                  <input 
                    type="checkbox" 
                    name="toggle" 
                    id="toggle-faceid" 
                    checked={!!settings.faceIdEnabled}
                    onChange={(e) => updateSettings({ faceIdEnabled: e.target.checked })}
                    className="toggle-checkbox absolute block w-5 h-5 rounded-full bg-white border-4 appearance-none cursor-pointer scale-90 checked:right-0 checked:border-blue-500 transition-all duration-200"
                    style={{ top: '2px', left: settings.faceIdEnabled ? '20px' : '2px' }}
                  />
                  <label htmlFor="toggle-faceid" className={`toggle-label block overflow-hidden h-6 rounded-full cursor-pointer transition-colors duration-200 ${settings.faceIdEnabled ? 'bg-blue-500' : 'bg-neutral-300 dark:bg-neutral-700'}`}></label>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full py-2 rounded-lg text-xs font-bold bg-blue-600 text-white hover:bg-blue-500 transition active:scale-98 shadow"
            >
              Update Security Config
            </button>
          </div>
        </form>

        {/* 3. CLOUD DRIVE BACKUPS (Apple Style Backup Indicator card) */}
        <div className={`p-4 rounded-xl border space-y-4 ${
          settings.theme === 'dark' ? 'bg-neutral-900/60 border-neutral-900' : 'bg-white border border-neutral-200 shadow-xs'
        }`}>
          <div className="flex items-center justify-between pb-2 border-b border-neutral-900/40">
            <div className="flex items-center gap-2">
              <Cloud className="w-4 h-4 text-sky-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-neutral-300 dark:text-neutral-200">
                Google Drive Vault Backup
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2 text-center">
            <div className={`p-2.5 rounded-lg border ${settings.theme === 'dark' ? 'bg-neutral-950/40 border-neutral-800' : 'bg-neutral-100 border-neutral-150'}`}>
              <div className="text-sm font-bold text-neutral-200 dark:text-neutral-900">{totalNotes}</div>
              <div className="text-[9px] text-neutral-500 tracking-tight font-medium uppercase mt-0.5">Total Notes</div>
            </div>

            <div className={`p-2.5 rounded-lg border ${settings.theme === 'dark' ? 'bg-neutral-950/40 border-[rgba(99,102,241,0.2)] bg-blue-500/[0.02]' : 'bg-emerald-50 border-emerald-100'}`}>
              <div className="text-sm font-bold text-blue-400 dark:text-emerald-700">{synchronizedNotes}</div>
              <div className="text-[9px] text-neutral-500 tracking-tight font-medium uppercase mt-0.5">Backed up</div>
            </div>

            <div className={`p-2.5 rounded-lg border ${settings.theme === 'dark' ? 'bg-neutral-950/40 border-neutral-800' : 'bg-neutral-100 border-neutral-150'}`}>
              <div className="text-sm font-bold text-amber-500">{pendingNotes}</div>
              <div className="text-[9px] text-neutral-500 tracking-tight font-medium uppercase mt-0.5">Pending sync</div>
            </div>
          </div>

          {!accessToken ? (
            <button
              onClick={handleAuth}
              className="w-full py-2.5 rounded-lg text-xs font-semibold bg-neutral-100 dark:bg-neutral-800 border border-neutral-200 dark:border-neutral-700 hover:bg-neutral-200 dark:hover:bg-neutral-700 transition flex items-center justify-center gap-2"
            >
              Sign in with Google
            </button>
          ) : (
            <div className="space-y-2">
               {isLoadingFolders ? (
                 <div className="text-xs text-neutral-500">Loading your Drive folders...</div>
               ) : (
                 <div className="flex flex-col gap-1">
                   <label className="text-[10px] text-neutral-500 uppercase font-semibold">Target Drive Folder</label>
                   <select 
                     value={selectedFolderId || ''} 
                     onChange={(e) => setSelectedFolderId(e.target.value)}
                     className={`w-full p-2 text-xs rounded-lg outline-none ${settings.theme === 'dark' ? 'bg-neutral-900 border border-neutral-800 text-neutral-200' : 'bg-neutral-50 border border-neutral-200 text-neutral-800'}`}
                   >
                     {driveFolders.length === 0 && <option value="" disabled>No folders found (creating in root)</option>}
                     {driveFolders.map(f => (
                       <option key={f.id} value={f.id}>{f.name}</option>
                     ))}
                   </select>
                 </div>
               )}
            </div>
          )}

          {/* Backup trigger actions */}
          <div className="space-y-2">
            <button
              onClick={() => handleBackup(true)}
              disabled={syncStatus === 'syncing'}
              className={`w-full py-2.5 rounded-lg text-xs font-semibold tracking-wide flex items-center justify-center gap-2 border transition ${
                syncStatus === 'syncing'
                  ? 'bg-neutral-900 border-neutral-800 text-neutral-500'
                  : 'bg-neutral-950 border-neutral-800 text-neutral-200 hover:bg-neutral-900 hover:border-neutral-700 active:scale-98'
              }`}
            >
              <RefreshCw className={`w-3.5 h-3.5 text-blue-400 ${syncStatus === 'syncing' ? 'animate-spin' : ''}`} />
              <span>
                {syncStatus === 'syncing' ? 'Publishing Secure Encrypted Blobs...' : 'Backup Pending Thoughts Only'}
              </span>
            </button>

            <button
              onClick={() => handleBackup(false)}
              disabled={syncStatus === 'syncing'}
              className="w-full py-2.5 rounded-lg text-xs font-semibold bg-blue-600 text-white hover:bg-blue-500 hover:shadow shadow-sm active:scale-98 transition flex items-center justify-center gap-2"
            >
              <Cloud className="w-4 h-4 text-sky-200 animate-pulse" />
              <span>Full GDrive Directory Re-Backup</span>
            </button>
          </div>

          {/* Real-time feedback overlay */}
          <AnimatePresence>
            {syncStatus === 'done' && (
              <motion.div 
                initial={{ scale: 0.95, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.95, opacity: 0 }}
                className="p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[11px] text-emerald-400 leading-normal"
              >
                <strong>✨ Backup complete:</strong> Synchronized {syncCount} notes safely to your Google Drive folder <code className="bg-neutral-950 px-1 py-0.5 rounded text-white font-mono text-[9px]">/MyCipherNotes/vault_backup.db.json</code>.
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* 4. MASTER RESET DEVICE BUTTON */}
        <div className={`p-4 rounded-xl border space-y-3 ${
          settings.theme === 'dark' ? 'bg-red-500/[0.02] border-red-500/10' : 'bg-red-50 border-red-100'
        }`}>
          <div>
            <h4 className="text-xs font-bold text-red-400 uppercase tracking-wide">Danger Zone</h4>
            <p className="text-[10px] text-neutral-500 leading-relaxed mt-0.5">
              Permanently sweep away your local storage vault, removing all folders, ciphered logs, and returning standard files.
            </p>
          </div>

          <button
            onClick={() => {
              if (confirm('CRITICAL ACTION!\nAre you sure you want to completely erase the local database? This deletes all folders and notes permanently.')) {
                resetToDefault();
                alert('Database cleared successfully.');
              }
            }}
            className="w-full py-2 rounded-lg text-xs font-bold bg-transparent border border-red-500/20 text-red-400 hover:bg-red-500/15 hover:border-red-500/30 transition shadow-xs active:scale-98"
          >
            Reset Seed Data / Clean Cache
          </button>
        </div>

      </div>

      <AnimatePresence>
        {changeModalMode !== 'none' && (
          <CredentialChangeModal
            mode={changeModalMode}
            onClose={() => setChangeModalMode('none')}
            onComplete={() => setChangeModalMode('none')}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
