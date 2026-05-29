import React, { useState, useEffect, useRef } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import rehypeRaw from 'rehype-raw';
import { useNoteStore } from '../store';
import { encryptText, decryptText, textToMorse } from '../utils/cipher';
import { 
  Trash2, ShieldAlert, Image, Music, Film, HelpCircle, 
  ShieldCheck, ArrowLeft, Plus, Tag as TagIcon, X,
  MoreVertical, Archive, Bold, Italic, Code,
  Upload, Mic, Square, Underline, CheckSquare, List, Folder
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

import VerifyIdentityModal from './VerifyIdentityModal';

export default function NoteEditor() {
  const { 
    notes, activeNoteId, updateNote, deleteNote, 
    toggleMorseCipher, setActiveNoteId,
    settings, folders, addFolder
  } = useNoteStore();

  const activeNote = notes.find((n) => n.id === activeNoteId);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [decryptedOutput, setDecryptedOutput] = useState('');
  const [showOptionsMenu, setShowOptionsMenu] = useState(false);
  const [showLabelMenu, setShowLabelMenu] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [showVerifyModal, setShowVerifyModal] = useState(false);
  
  // Tag bridging/linking
  const [linkSearchStr, setLinkSearchStr] = useState('');
  const [showLinkSuggestions, setShowLinkSuggestions] = useState(false);

  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [editingAttachmentId, setEditingAttachmentId] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (activeNote) {
      setTitle(activeNote.title);
      setContent(activeNote.content);
      if (activeNote.isEncrypted) {
        setDecryptedOutput(decryptText(activeNote.cipheredText, settings.cipherKey));
      } else {
        setDecryptedOutput('');
      }
    } else {
      setTitle('');
      setContent('');
      setDecryptedOutput('');
    }
  }, [activeNoteId, activeNote?.isEncrypted, activeNote?.content, settings.cipherKey]);

  useEffect(() => {
    let intv: number;
    if (isRecording) {
      intv = window.setInterval(() => setRecordingTime(t => t+1), 1000);
    }
    return () => clearInterval(intv);
  }, [isRecording]);

  if (!activeNote) {
    return (
      <div className={`w-full h-full flex flex-col items-center justify-center p-6 ${
        settings.theme === 'dark' ? 'bg-neutral-950 text-neutral-500' : 'bg-neutral-50 text-neutral-400'
      }`}>
        <div className="w-16 h-16 mb-4 rounded-full bg-neutral-900 border border-neutral-800 flex items-center justify-center animate-pulse">
          <svg className="w-6 h-6 text-neutral-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
          </svg>
        </div>
        <p className="font-mono text-xs max-w-xs text-center leading-relaxed">
          Select or compose a new network note to initiate editing protocols.
        </p>
      </div>
    );
  }

  const applyInlineFormatting = (text: string) => {
    const parts = text.split(/(#{1,3}\s.*?$|#\w+|\*\*.*?\*\*|_.*?_|`.*?`|<u>.*?<\/u>|\[\[.*?\]\])/gm);
    return parts.map((part, idx) => {
      if (part.match(/^#{1,3}\s/)) {
        return (
          <span key={idx} className="font-bold text-neutral-900 dark:text-white" style={{ fontSize: '1.25em', lineHeight: 'inherit' }}>
            {part}
          </span>
        );
      }
      if (part.startsWith('#') && part.length > 1) {
        return <span key={idx} className="text-blue-500 font-semibold">{part}</span>;
      }
      if (part.startsWith('[[') && part.endsWith(']]')) {
        return (
          <span key={idx} className="text-blue-600 dark:text-blue-400 font-semibold cursor-pointer hover:underline bg-blue-500/10 rounded px-0.5">
            <span className="opacity-0">[[</span>
            {part.substring(2, part.length - 2)}
            <span className="opacity-0">]]</span>
          </span>
        );
      }
      if (part.startsWith('**') && part.endsWith('**')) {
        return (
          <span key={idx} className="font-bold">
            <span className="opacity-0">**</span>{part.substring(2, part.length - 2)}<span className="opacity-0">**</span>
          </span>
        );
      }
      if (part.startsWith('_') && part.endsWith('_')) {
        return (
          <span key={idx} className="italic">
            <span className="opacity-0">_</span>{part.substring(1, part.length - 1)}<span className="opacity-0">_</span>
          </span>
        );
      }
      if (part.startsWith('`') && part.endsWith('`')) {
        return (
          <span key={idx} className="font-mono text-blue-600 dark:text-blue-400 bg-neutral-100 dark:bg-neutral-800 rounded">
            <span className="opacity-0">`</span>{part.substring(1, part.length - 1)}<span className="opacity-0">`</span>
          </span>
        );
      }
      if (part.startsWith('<u>') && part.endsWith('</u>')) {
        return (
          <span key={idx} className="underline">
            <span className="opacity-0">{"<u>"}</span>
            {part.substring(3, part.length - 4)}
            <span className="opacity-0">{"</u>"}</span>
          </span>
        );
      }
      return <span key={idx}>{part}</span>;
    });
  };

  const handleCheckboxChange = (lineIdx: number, isChecked: boolean) => {
    const lines = content.split('\n');
    lines[lineIdx] = lines[lineIdx].replace(/- \[( |x)\]/, isChecked ? '- [x]' : '- [ ]');
    const newContent = lines.join('\n');
    setContent(newContent);
    if (!activeNote.isEncrypted) {
      updateNote(activeNote.id, { content: newContent, cipheredText: encryptText(newContent, settings.cipherKey) });
    }
  };

  const renderOverlay = () => {
    const lines = content.split('\n');
    return lines.map((line, i) => {
      const checkMatch = line.match(/^(\s*)- \[( |x)\] (.*)$/);
      if (checkMatch) {
        const isChecked = checkMatch[2] === 'x';
        return (
          <div key={i} className="relative min-h-[1.5em] flex">
            <span className="opacity-0 whitespace-pre">{checkMatch[1]}- [{checkMatch[2]}] </span>
            <div 
              className="absolute pointer-events-auto cursor-pointer flex items-center justify-center top-1"
              style={{ left: `${checkMatch[1].length * 0.5}rem` }}
              onClick={() => handleCheckboxChange(i, !isChecked)}
            >
              <div className={`w-4 h-4 border rounded ${isChecked ? 'bg-blue-500 border-blue-500' : 'border-neutral-400 dark:border-neutral-600'} flex items-center justify-center transition-colors shadow-sm`}>
                 {isChecked && <CheckSquare className="w-3.5 h-3.5 text-white" />}
              </div>
            </div>
            <span className={`flex-1 ${isChecked ? 'line-through opacity-50' : 'opacity-100'}`}>
              {applyInlineFormatting(checkMatch[3])}
            </span>
          </div>
        );
      }
      
      const bulletMatch = line.match(/^(\s*)- (.*)$/);
      if (bulletMatch) {
         return (
           <div key={i} className="relative min-h-[1.5em] flex">
             <span className="opacity-0 whitespace-pre">{bulletMatch[1]}- </span>
             <span className="absolute pointer-events-none text-xl leading-none top-0 text-neutral-600 dark:text-neutral-400" style={{ left: `${bulletMatch[1].length * 0.5 + 0.15}rem` }}>•</span>
             <span className="flex-1">{applyInlineFormatting(bulletMatch[2])}</span>
           </div>
         );
      }

      return (
        <div key={i} className="min-h-[1.5em] whitespace-pre-wrap">
          {applyInlineFormatting(line)}
          {line === '' && <br/>}
        </div>
      );
    });
  };

  const extractTags = (text: string) => {
    const matches = text.match(/#(\w+)/g);
    return matches ? Array.from(new Set(matches.map(t => t.slice(1).toLowerCase()))) : [];
  };

  const handleTitleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setTitle(val);
    
    const newTags = extractTags(val + ' ' + content);
    updateNote(activeNote.id, { title: val, tags: newTags.length ? newTags : activeNote.tags });
  };

  const checkLinkTrigger = (val: string, cursorPosition: number) => {
    const textBefore = val.substring(0, cursorPosition);
    const match = textBefore.match(/\[\[([^\]\n]*)$/);
    if (match) {
      setLinkSearchStr(match[1]);
      setShowLinkSuggestions(true);
    } else {
      setShowLinkSuggestions(false);
    }
  };

  const handleSelectNoteLink = (targetTitle: string) => {
    const textarea = document.getElementById(activeNote.isEncrypted ? 'editor-mobile-textarea-decrypted' : 'editor-mobile-textarea') as HTMLTextAreaElement;
    if (!textarea) return;

    const val = activeNote.isEncrypted ? decryptedOutput : content;
    const startPos = textarea.selectionStart;
    const textBefore = val.substring(0, startPos);
    
    const match = textBefore.match(/\[\[([^\]\n]*)$/);
    if (match) {
      const matchLength = match[0].length;
      const replaceStart = startPos - matchLength;
      
      const newValue = val.substring(0, replaceStart) + `[[${targetTitle}]]` + val.substring(startPos);
      
      if (activeNote.isEncrypted) {
        setDecryptedOutput(newValue);
        const cipherText = encryptText(newValue, settings.cipherKey);
        updateNote(activeNote.id, { content: textToMorse(cipherText), cipheredText: cipherText });
      } else {
        setContent(newValue);
        updateNote(activeNote.id, { content: newValue, cipheredText: encryptText(newValue, settings.cipherKey) });
      }
      
      setTimeout(() => {
        textarea.focus();
        textarea.selectionStart = replaceStart + targetTitle.length + 4;
        textarea.selectionEnd = replaceStart + targetTitle.length + 4;
      }, 0);
    }
    
    setShowLinkSuggestions(false);
  };

  const handleContentChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setContent(val);
    
    checkLinkTrigger(val, e.target.selectionStart);
    
    if (!activeNote.isEncrypted) {
      const cipherText = encryptText(val, settings.cipherKey);
      const newTags = extractTags(title + ' ' + val);
      updateNote(activeNote.id, { 
        content: val, 
        cipheredText: cipherText,
        tags: newTags.length ? newTags : activeNote.tags
      });
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter') {
      const textarea = e.currentTarget;
      const start = textarea.selectionStart;
      const end = textarea.selectionEnd;
      if (start !== end) return;
      
      const val = textarea.value;
      const textBefore = val.substring(0, start);
      const textAfter = val.substring(start);
      const lines = textBefore.split('\n');
      const currentLine = lines[lines.length - 1];

      const checkboxMatch = currentLine.match(/^(\s*)- \[( |x)\] /);
      const bulletMatch = currentLine.match(/^(\s*)- /);

      if (checkboxMatch || bulletMatch) {
        e.preventDefault();
        const match = checkboxMatch ? checkboxMatch[0] : bulletMatch![0];
        
        if (currentLine === match.trimEnd() || currentLine === match) {
          const newBefore = textBefore.substring(0, textBefore.length - currentLine.length) + '\n';
          const newText = newBefore + textAfter;
          setContent(newText);
          setTimeout(() => {
            const ta = document.getElementById('editor-mobile-textarea') as HTMLTextAreaElement;
            if (ta) { ta.selectionStart = newBefore.length; ta.selectionEnd = newBefore.length; }
          }, 0);
          if (!activeNote.isEncrypted) {
            updateNote(activeNote.id, { content: newText, cipheredText: encryptText(newText, settings.cipherKey) });
          }
        } else {
          const insertStr = checkboxMatch ? match.replace(/\[x\]/, '[ ]') : match;
          const newBefore = textBefore + '\n' + insertStr;
          const newText = newBefore + textAfter;
          setContent(newText);
          setTimeout(() => {
            const ta = document.getElementById('editor-mobile-textarea') as HTMLTextAreaElement;
            if (ta) { ta.selectionStart = newBefore.length; ta.selectionEnd = newBefore.length; }
          }, 0);
          if (!activeNote.isEncrypted) {
            updateNote(activeNote.id, { content: newText, cipheredText: encryptText(newText, settings.cipherKey) });
          }
        }
      }
    }
  };

  const handleDecryptedTyping = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const val = e.target.value;
    setDecryptedOutput(val);
    
    checkLinkTrigger(val, e.target.selectionStart);
    
    const cipherText = encryptText(val, settings.cipherKey);
    const morseText = textToMorse(cipherText);
    const newTags = extractTags(title + ' ' + val);
    
    updateNote(activeNote.id, {
      content: morseText,
      cipheredText: cipherText,
      tags: newTags.length ? newTags : activeNote.tags
    });
  };

  const handleToggleCipher = () => {
    if (activeNote.isEncrypted) {
      setShowVerifyModal(true);
    } else {
      toggleMorseCipher(activeNote.id);
    }
  };

  const onVerificationComplete = () => {
    setShowVerifyModal(false);
    toggleMorseCipher(activeNote.id);
  };

  const applyFormat = (format: 'bold' | 'italic' | 'code' | 'underline' | 'checkbox' | 'bullet') => {
    const textarea = document.getElementById(
      activeNote.isEncrypted ? 'editor-mobile-textarea-decrypted' : 'editor-mobile-textarea'
    ) as HTMLTextAreaElement;
    
    if (!textarea) return;
    
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const val = activeNote.isEncrypted ? decryptedOutput : content;
    const selectedText = val.substring(start, end);
    let wrapped = selectedText;

    if (format === 'bold') wrapped = `**${selectedText}**`;
    if (format === 'italic') wrapped = `_${selectedText}_`;
    if (format === 'code') wrapped = `\`${selectedText}\``;
    if (format === 'underline') wrapped = `<u>${selectedText}</u>`;
    
    if (format === 'checkbox' || format === 'bullet') {
      const lines = selectedText.split('\n');
      if (format === 'checkbox') wrapped = lines.map(l => `- [ ] ${l}`).join('\n');
      if (format === 'bullet') wrapped = lines.map(l => `- ${l}`).join('\n');
    }

    const newValue = val.substring(0, start) + wrapped + val.substring(end);
    
    if (activeNote.isEncrypted) {
      setDecryptedOutput(newValue);
      const cipherText = encryptText(newValue, settings.cipherKey);
      updateNote(activeNote.id, { content: textToMorse(cipherText), cipheredText: cipherText });
    } else {
      setContent(newValue);
      updateNote(activeNote.id, { content: newValue, cipheredText: encryptText(newValue, settings.cipherKey) });
    }
    
    setShowOptionsMenu(false);
  };

  const handleArchive = () => {
    updateNote(activeNote.id, { isArchived: !activeNote.isArchived });
    setShowOptionsMenu(false);
    setActiveNoteId(null);
  };

  const handleCreateFolder = (e: React.FormEvent) => {
    e.preventDefault();
    if (newFolderName.trim()) {
      addFolder(newFolderName.trim());
      const folderId = newFolderName.trim().toLowerCase().replace(/\s+/g, '-');
      updateNote(activeNote.id, { folderId });
      setNewFolderName('');
      setShowLabelMenu(false);
    }
  };

  const handleSelectFolder = (folderId: string) => {
    updateNote(activeNote.id, { folderId });
    setShowLabelMenu(false);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = URL.createObjectURL(file);
    let type: 'image' | 'video' | 'audio' = 'image';
    if (file.type.startsWith('video')) type = 'video';
    if (file.type.startsWith('audio')) type = 'audio';

    const attachmentId = Math.random().toString(36).substring(2, 9);
    const newAttachments = [
      ...(activeNote.attachments || []),
      {
         id: attachmentId,
         type,
         url: url,
         name: file.name
      }
    ];
    updateNote(activeNote.id, { attachments: newAttachments });
    setShowOptionsMenu(false);
  };

  const toggleRecording = async () => {
    setShowOptionsMenu(false);
    if (isRecording) {
      if (mediaRecorderRef.current) {
        mediaRecorderRef.current.stop();
        mediaRecorderRef.current.stream.getTracks().forEach(t => t.stop());
      }
      setIsRecording(false);
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;
      chunksRef.current = [];

      mediaRecorder.ondataavailable = e => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };

      mediaRecorder.onstop = () => {
        const audioBlob = new Blob(chunksRef.current, { type: 'audio/webm' });
        const audioUrl = URL.createObjectURL(audioBlob);
        const attachmentId = Math.random().toString(36).substring(2, 9);
        const newAttachments = [
          ...(activeNote.attachments || []),
          {
             id: attachmentId,
             type: 'audio' as const,
             url: audioUrl,
             name: `Voice Record #${(activeNote.attachments?.length || 0) + 1}`
          }
        ];
        updateNote(activeNote.id, { attachments: newAttachments });
      };

      mediaRecorder.start();
      setIsRecording(true);
      setRecordingTime(0);
    } catch(err) {
      console.warn('Audio capture issue:', err);
      alert('Microphone access denied or unavailable check permissions.');
    }
  };

  const removeAttachment = (attachmentId: string) => {
    const filtered = activeNote.attachments.filter(a => a.id !== attachmentId);
    updateNote(activeNote.id, { attachments: filtered });
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60).toString().padStart(2, '0');
    const s = (secs % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  return (
    <div className={`w-full h-full flex flex-col transition relative ${
      settings.theme === 'dark' ? 'bg-neutral-950 text-neutral-100' : 'bg-white text-neutral-900'
    }`}>
      <input 
        type="file" 
        ref={fileInputRef} 
        onChange={handleFileUpload} 
        className="hidden" 
        accept="image/*,video/*,audio/*,application/pdf"
      />
      
      {/* MOBILE HEADER CONTROL BAR */}
      <div className={`px-4 py-3 border-b flex items-center justify-between shrink-0 ${
        settings.theme === 'dark' ? 'bg-neutral-950 border-neutral-900/60' : 'bg-neutral-50 border-neutral-200'
      }`}>
        <div className="flex items-center space-x-2">
          {/* Back Button for Stack dismissal on narrow smartphone screens */}
          <button
            onClick={() => setActiveNoteId(null)}
            id="editor-mobile-back-btn"
            className="p-1.5 rounded-full hover:bg-neutral-800/20 text-neutral-400 hover:text-neutral-100 transition mr-1"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>

          <span className="text-[10px] uppercase font-mono tracking-widest text-neutral-500 select-none hidden sm:inline">
            {activeNote.isBackedUp ? '☁️ Sync Locked' : '💾 Draft saved'}
          </span>
        </div>

        <div className="flex items-center space-x-2">
          <div className="flex items-center gap-1.5 px-2 py-1 rounded-full bg-neutral-900 border border-neutral-800 text-[9px] font-mono leading-none">
            <span className={activeNote.isEncrypted ? 'text-emerald-400 font-bold' : 'text-neutral-500'}>
              ENC
            </span>
            <button
              onClick={handleToggleCipher}
              id="editor-top-morse-toggle"
              className={`relative rounded-full w-7 h-4 transition focus:outline-none ${
                activeNote.isEncrypted ? 'bg-emerald-500' : 'bg-neutral-600'
              }`}
            >
              <div className={`absolute top-0.5 left-0.5 w-3 h-3 rounded-full bg-white shadow-xs transition ${
                activeNote.isEncrypted ? 'translate-x-3' : 'translate-x-0'
              }`} />
            </button>
          </div>

          <div className="relative">
            <button
              onClick={() => setShowOptionsMenu(!showOptionsMenu)}
              className={`p-1.5 rounded-lg transition ${
                showOptionsMenu ? 'bg-blue-500/10 text-blue-400' : 'text-neutral-400 hover:bg-neutral-800/10 hover:text-neutral-900 dark:hover:bg-neutral-800 dark:hover:text-neutral-100'
              }`}
            >
              <MoreVertical className="w-4 h-4" />
            </button>

            <AnimatePresence>
              {showOptionsMenu && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                  className={`absolute right-0 top-full mt-2 w-48 rounded-xl border shadow-xl z-50 overflow-hidden ${
                    settings.theme === 'dark' ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-200'
                  }`}
                >
                  <div className="grid grid-cols-2 gap-2 px-3 py-2 border-b border-neutral-800/20 dark:border-neutral-800">
                    <div className="flex flex-col gap-1">
                      <button onClick={() => applyFormat('bold')} className="flex items-center gap-2 p-1.5 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded text-xs transition-colors">
                        <Bold className="w-4 h-4" /> Bold
                      </button>
                      <button onClick={() => applyFormat('italic')} className="flex items-center gap-2 p-1.5 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded text-xs transition-colors">
                        <Italic className="w-4 h-4" /> Italic
                      </button>
                      <button onClick={() => applyFormat('underline')} className="flex items-center gap-2 p-1.5 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded text-xs transition-colors">
                        <Underline className="w-4 h-4" /> Underline
                      </button>
                    </div>
                    <div className="flex flex-col gap-1">
                      <button onClick={() => applyFormat('code')} className="flex items-center gap-2 p-1.5 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded text-xs transition-colors">
                        <Code className="w-4 h-4" /> Code
                      </button>
                      <button onClick={() => applyFormat('bullet')} className="flex items-center gap-2 p-1.5 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded text-xs transition-colors">
                        <List className="w-4 h-4" /> Bullet
                      </button>
                      <button onClick={() => applyFormat('checkbox')} className="flex items-center gap-2 p-1.5 hover:bg-neutral-200 dark:hover:bg-neutral-800 rounded text-xs transition-colors">
                        <CheckSquare className="w-4 h-4" /> Checkbox
                      </button>
                    </div>
                  </div>
                  <button
                    onClick={() => { setShowOptionsMenu(false); setShowLabelMenu(true); }}
                    className="w-full flex items-center px-4 py-3 text-xs gap-3 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                  >
                    <Folder className="w-4 h-4 text-blue-400" />
                    <span>Label</span>
                  </button>
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center px-4 py-3 text-xs gap-3 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                  >
                    <Upload className="w-4 h-4 text-neutral-400" />
                    <span>Upload File</span>
                  </button>
                  <button
                    onClick={toggleRecording}
                    className="w-full flex items-center px-4 py-3 text-xs gap-3 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                  >
                    <Mic className="w-4 h-4 text-red-500" />
                    <span>Record Audio</span>
                  </button>
                  <div className="h-px bg-neutral-800/20 dark:bg-neutral-800" />
                  <button
                    onClick={handleArchive}
                    className="w-full flex items-center px-4 py-3 text-xs gap-3 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition"
                  >
                    <Archive className="w-4 h-4 text-emerald-500" />
                    <span>{activeNote.isArchived ? 'Unarchive' : 'Archive'}</span>
                  </button>
                </motion.div>
              )}

              {showLabelMenu && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -10 }}
                  className={`absolute right-0 top-full mt-2 w-48 rounded-xl border shadow-xl z-50 overflow-hidden ${
                    settings.theme === 'dark' ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-200'
                  }`}
                >
                  <div className="flex items-center px-3 py-2 border-b border-neutral-800/20 dark:border-neutral-800">
                    <button onClick={() => setShowLabelMenu(false)} className="mr-2 text-neutral-500">
                      <ArrowLeft className="w-3.5 h-3.5" />
                    </button>
                    <span className="text-xs font-semibold text-neutral-500">Select Label</span>
                  </div>
                  <div className="max-h-48 overflow-y-auto">
                    {folders.filter(f => f.id !== 'all' && f.id !== 'archive').map((folder) => (
                      <button
                        key={folder.id}
                        onClick={() => handleSelectFolder(folder.id)}
                        className={`w-full flex items-center px-4 py-3 text-xs gap-3 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition ${
                          activeNote.folderId === folder.id ? 'bg-blue-500/10 text-blue-500' : ''
                        }`}
                      >
                        <Folder className={`w-4 h-4 ${activeNote.folderId === folder.id ? 'text-blue-500' : 'text-neutral-400'}`} />
                        <span className="truncate">{folder.name}</span>
                      </button>
                    ))}
                  </div>
                  <form onSubmit={handleCreateFolder} className="p-2 border-t border-neutral-800/20 dark:border-neutral-800 relative">
                    <input
                      type="text"
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder="New folder..."
                      className="w-full bg-neutral-100 dark:bg-neutral-800 text-neutral-900 dark:text-neutral-100 px-3 py-1.5 pr-8 rounded-lg text-xs outline-none"
                    />
                    <button type="submit" className="absolute right-3.5 top-3.5 text-neutral-400 hover:text-blue-500">
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </form>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <button
            onClick={() => {
              const confirmBtn = document.getElementById('delete-confirm-overlay');
              if (confirmBtn) {
                confirmBtn.style.display = 'flex';
              } else {
                // fallback
                deleteNote(activeNote.id);
                setActiveNoteId(null);
              }
            }}
            id="editor-mobile-delete-btn"
            className="p-1.5 rounded-lg text-neutral-400 hover:text-red-400 hover:bg-red-500/10 transition"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div id="delete-confirm-overlay" className="absolute inset-0 z-50 hidden items-center justify-center bg-black/50 backdrop-blur-sm">
        <div className={`p-6 rounded-2xl shadow-xl border max-w-xs w-full ${
          settings.theme === 'dark' ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-200'
        }`}>
          <h3 className="text-lg font-bold mb-2">Delete Note?</h3>
          <p className="text-sm text-neutral-500 mb-6">This action cannot be undone.</p>
          <div className="flex gap-3">
            <button 
              onClick={() => {
                const el = document.getElementById('delete-confirm-overlay');
                if (el) el.style.display = 'none';
              }} 
              className="flex-1 py-2 rounded-lg font-medium text-sm border hover:bg-neutral-50 dark:hover:bg-neutral-800 transition"
            >
              Cancel
            </button>
            <button 
              onClick={() => {
                deleteNote(activeNote.id);
                setActiveNoteId(null);
              }} 
              className="flex-1 py-2 rounded-lg font-medium text-sm bg-red-500 text-white hover:bg-red-600 transition"
            >
              Delete
            </button>
          </div>
        </div>
      </div>

      {isRecording && (
        <div className="px-4 py-3 bg-red-500/10 border-b border-red-500/20 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
            <span className="text-red-500 font-mono text-sm">{formatTime(recordingTime)}</span>
          </div>
          <button onClick={toggleRecording} className="p-1.5 rounded bg-red-500 text-white">
            <Square className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* COMPOSITION CANVAS */}
      <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 no-scrollbar">
        
        {/* Title Input */}
        <input
          id="editor-mobile-title"
          type="text"
          value={title}
          onChange={handleTitleChange}
          placeholder="Untitled Note"
          className="w-full text-2xl font-bold bg-transparent border-none outline-none focus:outline-none placeholder-neutral-600 tracking-tight"
        />

        {/* Current tags list */}
        {activeNote.tags && activeNote.tags.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {activeNote.tags.map(tag => (
              <span 
                key={tag}
                className="inline-flex items-center gap-1 pl-2 pr-1.5 py-1 rounded-full text-[10px] font-bold bg-blue-500/15 border border-blue-500/20 text-blue-400"
              >
                <span>#{tag}</span>
                <button 
                  onClick={() => { 
                    const filtered = activeNote.tags?.filter(t => t !== tag) || [];
                    updateNote(activeNote.id, { tags: filtered }); 
                  }}
                  className="hover:bg-blue-500/30 rounded-full p-0.5 ml-1 transition"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        {/* Real-time encryption indicator banner */}
        {activeNote.isEncrypted && (
          <motion.div 
            initial={{ opacity: 0, scale: 0.98 }}
            animate={{ opacity: 1, scale: 1 }}
            className="flex items-center gap-2 p-2.5 rounded-xl bg-emerald-500/5 border border-emerald-500/20 text-[10px] text-emerald-400 font-mono leading-relaxed"
          >
            <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
            <div>
              <strong>CIPHER SHIELD ON:</strong> Input outputs Morse dots & dashes strictly.
            </div>
          </motion.div>
        )}

        {/* Distraction-free Markdown Canvas content */}
        <div className="relative flex flex-col min-h-[350px]">
          {/* Link Suggestions Popup */}
          {showLinkSuggestions && (
            <div className={`absolute z-10 top-0 left-0 mt-8 w-64 max-h-48 overflow-y-auto rounded-xl border shadow-xl ${
              settings.theme === 'dark' ? 'bg-neutral-900 border-neutral-800' : 'bg-white border-neutral-200'
            }`}>
              {notes
                .filter(n => n.id !== activeNote.id && n.title.toLowerCase().includes(linkSearchStr.toLowerCase()))
                .map(n => (
                  <button
                    key={n.id}
                    onClick={() => handleSelectNoteLink(n.title)}
                    className={`w-full text-left px-4 py-2 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition ${
                       settings.theme === 'dark' ? 'text-neutral-200' : 'text-neutral-800'
                    }`}
                  >
                    <div className="font-semibold text-sm truncate">{n.title}</div>
                  </button>
                ))
                .concat(
                   notes.filter(n => n.id !== activeNote.id && n.title.toLowerCase().includes(linkSearchStr.toLowerCase())).length === 0 
                   ? [<div key="none" className="p-3 text-xs text-neutral-500">No matching notes found...</div>] as any : []
                )
              }
            </div>
          )}

          {activeNote.isEncrypted ? (
            <>
              {/* Fake text representation (Morse Code) */}
              <div 
                className="absolute inset-0 w-full h-full pointer-events-none break-words whitespace-pre-wrap font-mono text-emerald-400 tracking-widest text-sm leading-relaxed"
              >
                {activeNote.content}
                <span className="animate-pulse opacity-50">_</span>
              </div>
              <textarea
                id="editor-mobile-textarea-decrypted"
                value={decryptedOutput}
                onChange={handleDecryptedTyping}
                onClick={(e: React.MouseEvent<HTMLTextAreaElement>) => checkLinkTrigger(decryptedOutput, e.currentTarget.selectionStart)}
                onKeyUp={(e: React.KeyboardEvent<HTMLTextAreaElement>) => checkLinkTrigger(decryptedOutput, e.currentTarget.selectionStart)}
                placeholder="Type your secret message..."
                className="w-full flex-1 min-h-[350px] resize-none bg-transparent border-none outline-none focus:outline-none text-sm leading-relaxed text-transparent caret-emerald-500 tracking-widest"
              />
            </>
          ) : (
            <>
              <div className="absolute inset-0 w-full h-full pointer-events-none break-words whitespace-pre-wrap text-sm leading-relaxed font-sans text-neutral-800 dark:text-neutral-200">
                {renderOverlay()}
              </div>
              <textarea
                id="editor-mobile-textarea"
                value={content}
                onKeyDown={handleKeyDown}
                onChange={handleContentChange}
                onClick={(e: React.MouseEvent<HTMLTextAreaElement>) => checkLinkTrigger(content, e.currentTarget.selectionStart)}
                onKeyUp={(e: React.KeyboardEvent<HTMLTextAreaElement>) => checkLinkTrigger(content, e.currentTarget.selectionStart)}
                placeholder="Start typing. Assign #work tags to auto create folders..."
                className="w-full flex-1 min-h-[350px] resize-none bg-transparent border-none outline-none focus:outline-none text-sm leading-relaxed font-sans text-transparent caret-blue-500"
              />
            </>
          )}
        </div>

        {/* Embedded Attachments inside composition space */}
        {activeNote.attachments && activeNote.attachments.length > 0 && (
          <div className="space-y-3 pt-4 border-t border-neutral-950/20">
            <div className="flex items-center justify-between">
              <span className="text-[10px] font-mono uppercase text-neutral-500">Embedded Assets ({activeNote.attachments.length})</span>
            </div>

            <div className="grid grid-cols-1 gap-3">
              {activeNote.attachments.map(a => (
                <div key={a.id} className={`p-2 rounded-xl border relative flex flex-col justify-between overflow-hidden shadow-xs ${
                  settings.theme === 'dark' ? 'bg-neutral-900 border-neutral-800' : 'bg-neutral-50 border-neutral-200'
                }`}>
                  <button
                    onClick={() => removeAttachment(a.id)}
                    className="absolute top-1.5 right-1.5 z-10 p-1 rounded-full bg-red-600 text-white opacity-90 transition"
                  >
                    <Trash2 className="w-2.5 h-2.5" />
                  </button>

                  <div className="flex items-center gap-2 mb-2 pr-6">
                    {a.type === 'image' ? <Image className="w-4 h-4 text-blue-400" /> :
                     a.type === 'audio' ? <Music className="w-4 h-4 text-amber-500" /> :
                     <Film className="w-4 h-4 text-red-500" />}
                    {editingAttachmentId === a.id ? (
                      <input 
                        autoFocus
                        defaultValue={a.name}
                        onBlur={(e) => {
                          const newAtts = activeNote.attachments.map(att => att.id === a.id ? { ...att, name: e.target.value || att.name } : att);
                          updateNote(activeNote.id, { attachments: newAtts });
                          setEditingAttachmentId(null);
                        }}
                        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                        className="text-xs font-semibold bg-transparent border-b border-blue-500 outline-none w-full"
                      />
                    ) : (
                      <span 
                        onPointerDown={() => {
                          timerRef.current = window.setTimeout(() => setEditingAttachmentId(a.id), 600);
                        }}
                        onPointerUp={() => { if (timerRef.current) clearTimeout(timerRef.current); }}
                        onPointerCancel={() => { if (timerRef.current) clearTimeout(timerRef.current); }}
                        className="text-xs font-semibold truncate cursor-pointer select-none"
                      >{a.name}</span>
                    )}
                  </div>

                  {/* Previews based on type */}
                  {a.type === 'image' && (
                    <img src={a.url} alt={a.name} className="w-full h-32 object-cover rounded-md" />
                  )}
                  {a.type === 'audio' && (
                    <audio controls src={a.url} className="w-full h-8 mt-1 scale-95 origin-left" />
                  )}
                  {a.type === 'video' && (
                    <video controls src={a.url} className="w-full h-32 object-cover rounded-md bg-black" />
                  )}

                  <span className="text-[8px] text-neutral-500 truncate mt-1">
                    {a.url}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <AnimatePresence>
        {showVerifyModal && (
          <VerifyIdentityModal 
            onClose={() => setShowVerifyModal(false)}
            onComplete={onVerificationComplete}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
