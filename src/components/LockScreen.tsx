import React, { useState, useEffect } from 'react';
import { useNoteStore } from '../store';
import { 
  Lock, Unlock, Key, ShieldCheck, Cpu, 
  ScanFace, Fingerprint, Eye, EyeOff, Check, X, Info
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';

export default function LockScreen() {
  const { settings, unlockApp, updateSettings } = useNoteStore();
  const [pinEntry, setPinEntry] = useState('');
  const [passwordEntry, setPasswordEntry] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; isError: boolean } | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [tempAuthMethod, setTempAuthMethod] = useState<'pin' | 'password' | 'faceid' | 'fingerprint'>('pin');

  useEffect(() => {
    let defaultMethod: 'pin' | 'password' | 'faceid' | 'fingerprint' = 'pin';
    if (settings.biometricsEnabled) {
      defaultMethod = 'fingerprint';
    } else if (settings.faceIdEnabled) {
      defaultMethod = 'faceid';
    }
    setTempAuthMethod(defaultMethod);
    
    if (defaultMethod === 'fingerprint' || defaultMethod === 'faceid') {
      setTimeout(() => {
        requestBiometrics();
      }, 500);
    }
  }, [settings.biometricsEnabled, settings.faceIdEnabled]);

  const videoRef = React.useRef<HTMLVideoElement>(null);
  
  useEffect(() => {
    let stream: MediaStream | null = null;
    if (tempAuthMethod === 'faceid') {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user' } })
          .then(s => {
            stream = s;
            if (videoRef.current) {
              videoRef.current.srcObject = s;
            }
          })
          .catch(e => {
            console.warn('Camera access denied:', e);
            setStatusMsg({ text: 'Camera access denied. Please allow camera permissions.', isError: true });
          });
      } else {
        setStatusMsg({ text: 'Camera API not available in this browser.', isError: true });
      }
    }
    return () => {
      if (stream) {
        stream.getTracks().forEach(t => t.stop());
      }
    };
  }, [tempAuthMethod]);

  const requestBiometrics = async () => {
    try {
      const assertion = await navigator.credentials.get({
        publicKey: {
          challenge: new Uint8Array([1, 2, 3, 4]),
          rpId: window.location.hostname,
          userVerification: "required"
        }
      });
      if (assertion) {
        triggerSuccess();
      }
    } catch (e) {
      console.log("Biometric unlock failed or cancelled", e);
    }
  };

  const verifyPIN = (pin: string) => {
    if (pin === settings.pinCode) {
      triggerSuccess();
    } else {
      setPinEntry('');
      setStatusMsg({ text: 'Incorrect PIN.', isError: true });
    }
  };

  const handlePinInput = (num: string) => {
    if (pinEntry.length >= 4) return;
    const newPin = pinEntry + num;
    setPinEntry(newPin);
    setStatusMsg(null);
    if (newPin.length === 4) {
      setTimeout(() => verifyPIN(newPin), 300);
    }
  };

  const handlePinDelete = () => {
    setPinEntry(pinEntry.slice(0, -1));
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordEntry === settings.passwordString) {
      triggerSuccess();
    } else {
      setStatusMsg({ text: 'Incorrect Password.', isError: true });
    }
  };

  const triggerSuccess = () => {
    setStatusMsg({ text: 'Access Authorized. Loading thinkspace...', isError: false });
    setTimeout(() => {
      unlockApp();
    }, 700);
  };

  const authMethods: Array<'pin' | 'password' | 'faceid' | 'fingerprint'> = ['pin', 'password', 'faceid', 'fingerprint'];

  const handleSwipe = (direction: number) => {
    const currentIndex = authMethods.indexOf(tempAuthMethod);
    let newIndex = currentIndex + direction;
    if (newIndex < 0) newIndex = authMethods.length - 1;
    if (newIndex >= authMethods.length) newIndex = 0;
    
    const newMethod = authMethods[newIndex];
    setTempAuthMethod(newMethod);
    setPinEntry('');
    setPasswordEntry('');
    setStatusMsg(null);
    updateSettings({ authMethod: newMethod });
  };

  return (
    <motion.div 
      className={`absolute inset-0 z-45 flex flex-col items-center justify-center p-6 ${
        settings.theme === 'dark' 
          ? 'bg-[#0A0A0A] text-neutral-100' 
          : 'bg-[#FAFAFA] text-neutral-900'
      }`}
      drag="x"
      dragConstraints={{ left: 0, right: 0 }}
      dragElastic={0.2}
      onDragEnd={(e, { offset, velocity }) => {
        const swipe = offset.x;
        if (swipe < -50) {
          handleSwipe(1); // Swipe left goes to next
        } else if (swipe > 50) {
          handleSwipe(-1); // Swipe right goes to prev
        }
      }}
    >
      {/* Subtle ambient blur */}
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 -left-1/4 w-96 h-96 rounded-full bg-blue-500/5 blur-[120px]" />
        <div className="absolute bottom-1/4 -right-1/4 w-96 h-96 rounded-full bg-emerald-500/5 blur-[120px]" />
      </div>

      <div className="w-full max-w-sm flex flex-col items-center space-y-12 z-10">
        
        {/* Minimal Header */}
        <div className="flex flex-col items-center text-center space-y-3">
          <motion.div 
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            className={`w-12 h-12 flex items-center justify-center rounded-2xl ${
              settings.theme === 'dark' ? 'bg-neutral-900/50' : 'bg-white shadow-sm'
            }`}
          >
            {isScanning ? (
              <motion.div
                animate={{ scale: [1, 1.1, 1], opacity: [0.7, 1, 0.7] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              >
                {tempAuthMethod === 'faceid' ? (
                  <ScanFace className="w-6 h-6 text-neutral-400" />
                ) : (
                  <Fingerprint className="w-6 h-6 text-neutral-400" />
                )}
              </motion.div>
            ) : (
              <Lock className="w-5 h-5 text-neutral-400" />
            )}
          </motion.div>
          <div>
            <h1 className="text-xl font-medium tracking-tight">
              Vault Locked
            </h1>
            <p className="text-neutral-500 text-xs mt-1">
              Swipe horizontally to change method
            </p>
          </div>
        </div>

        {/* Verification Inputs Container */}
        <div className="w-full relative min-h-[300px] flex flex-col justify-center items-center">
          <AnimatePresence mode="popLayout" initial={false}>
            {/* PIN PAD MODE */}
            {tempAuthMethod === 'pin' && (
              <motion.div 
                key="pin-method"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="flex flex-col items-center space-y-6"
              >
                {/* 4 Pin circle indicators */}
                <div className="flex space-x-3">
                  {[0, 1, 2, 3].map((idx) => (
                    <div 
                      key={idx}
                      className={`w-4 h-4 rounded-full transition-all duration-300 ${
                        pinEntry.length > idx 
                          ? 'bg-neutral-100 border border-neutral-100 scale-110 shadow-[0_0_8px_rgba(255,255,255,0.4)]' 
                          : 'border border-neutral-500 bg-transparent'
                      }`}
                    />
                  ))}
                </div>

                {/* 10 keypad layout */}
                <div className="grid grid-cols-3 gap-y-6 gap-x-6 w-full max-w-[280px] justify-items-center mx-auto">
                  {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
                    <button
                      key={num}
                      onClick={() => handlePinInput(num)}
                      id={`pin-btn-${num}`}
                      className={`w-16 h-16 rounded-full flex items-center justify-center text-xl font-medium transition active:scale-95 ${
                        settings.theme === 'dark'
                          ? 'bg-neutral-950/80 hover:bg-neutral-800'
                          : 'bg-white hover:bg-neutral-200 border border-neutral-200/80 shadow-xs'
                      }`}
                    >
                      {num}
                    </button>
                  ))}
                  <button
                    onClick={() => {
                      setPinEntry('');
                      setStatusMsg(null);
                    }}
                    id="pin-btn-clear"
                    className="w-16 h-16 font-medium text-sm text-neutral-500 flex items-center justify-center hover:text-red-400 transition"
                  >
                    Clear
                  </button>
                  <button
                    onClick={() => handlePinInput('0')}
                    id="pin-btn-0"
                    className={`w-16 h-16 rounded-full flex items-center justify-center text-xl font-medium transition active:scale-95 ${
                      settings.theme === 'dark'
                        ? 'bg-neutral-950/80 hover:bg-neutral-800'
                        : 'bg-white hover:bg-neutral-200 border border-neutral-200/80 shadow-xs'
                    }`}
                  >
                    0
                  </button>
                  <button
                    onClick={handlePinDelete}
                    id="pin-btn-del"
                    className="w-16 h-16 font-medium text-sm text-neutral-500 flex items-center justify-center hover:text-neutral-200 transition"
                  >
                    Del
                  </button>
                </div>
              </motion.div>
            )}

            {/* PASSWORD MODE */}
            {tempAuthMethod === 'password' && (
              <motion.form 
                key="pwd-method"
                onSubmit={handlePasswordSubmit}
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="flex flex-col space-y-4"
              >
                <div className="relative">
                  <input
                    id="password-input"
                    type={showPassword ? 'text' : 'password'}
                    placeholder="Enter system password"
                    value={passwordEntry}
                    onChange={(e) => setPasswordEntry(e.target.value)}
                    className={`w-full px-4 py-3 rounded-xl focus:outline-none transition ${
                      settings.theme === 'dark'
                        ? 'bg-neutral-950 border border-neutral-800 focus:border-neutral-500'
                        : 'bg-white border border-neutral-200 focus:border-neutral-400'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-500 hover:text-neutral-300"
                  >
                    {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  </button>
                </div>
                <button
                  type="submit"
                  id="pwd-submit-btn"
                  className="w-full py-3 rounded-xl bg-neutral-100 text-neutral-950 font-medium tracking-wide text-sm hover:bg-white active:scale-98 transition"
                >
                  Verify Key
                </button>
              </motion.form>
            )}

            {/* FACE ID MODE */}
            {tempAuthMethod === 'faceid' && (
              <motion.div 
                key="face-method"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="flex flex-col items-center justify-center space-y-6"
              >
                <div className="relative w-32 h-32 flex items-center justify-center">
                  <span className="absolute inset-0 rounded-full border border-dashed border-blue-400/40 animate-[spin_10s_linear_infinite]" />
                  <span className="absolute -inset-1 rounded-full border border-blue-500/10 animate-[pulse_2s_infinite]" />
                  <div className="w-24 h-24 rounded-full overflow-hidden relative border border-neutral-700 shadow-xl">
                    <video ref={videoRef} autoPlay playsInline muted className="w-full h-full object-cover scale-150 rotate-y-180 bg-neutral-900" style={{ transform: 'rotateY(180deg)' }} />
                    <button
                      onClick={requestBiometrics}
                      id="faceid-trigger-btn"
                      className={`absolute inset-0 flex items-center justify-center transition backdrop-blur-xs ${
                        isScanning 
                          ? 'bg-blue-500/40 text-white shadow-inner' 
                          : 'bg-black/50 hover:bg-black/30 text-white/80'
                      }`}
                    >
                      <ScanFace className="w-10 h-10 drop-shadow-md" />
                    </button>
                  </div>
                </div>
                <div className="text-center">
                  <p className="text-xs text-neutral-400">
                    Align face in frame to trigger Face ID
                  </p>
                </div>
              </motion.div>
            )}

            {/* FINGERPRINT MODE */}
            {tempAuthMethod === 'fingerprint' && (
              <motion.div 
                key="print-method"
                initial={{ opacity: 0, y: 15 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -15 }}
                className="flex flex-col items-center justify-center space-y-6"
              >
                <div className="relative w-32 h-32 flex items-center justify-center">
                  <span className="absolute inset-0 rounded-full border border-dashed border-emerald-400/40 animate-[spin_8s_linear_infinite]" />
                  <span className="absolute -inset-1.5 rounded-full border border-emerald-500/10 animate-[pulse_2.5s_infinite]" />
                  <button
                    onClick={requestBiometrics}
                    id="fingerprint-trigger-btn"
                    className={`w-24 h-24 rounded-full flex items-center justify-center transition ${
                      isScanning 
                        ? 'bg-emerald-500/20 text-emerald-400 scale-95 shadow-inner' 
                        : 'bg-neutral-950/80 hover:bg-neutral-800 text-neutral-300 border border-neutral-800 hover:border-neutral-700 shadow-md'
                    }`}
                  >
                    <Fingerprint className="w-12 h-12" />
                  </button>
                </div>
                <div className="text-center">
                  <p className="text-xs text-neutral-400">
                    Press and hold sensor to read fingerprint
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Status Messages */}
        <div className="h-6 text-center">
          {statusMsg && (
            <motion.p 
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className={`text-xs font-medium ${statusMsg.isError ? 'text-red-400' : 'text-emerald-400'}`}
            >
              {statusMsg.text}
            </motion.p>
          )}
        </div>
      </div>
    </motion.div>
  );
}
