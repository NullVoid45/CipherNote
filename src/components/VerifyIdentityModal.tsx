import React, { useState, useEffect } from 'react';
import { useNoteStore } from '../store';
import { motion } from 'motion/react';
import { Shield, X, ScanFace, Fingerprint } from 'lucide-react';

export default function VerifyIdentityModal({
  onClose,
  onComplete
}: {
  onClose: () => void;
  onComplete: () => void;
}) {
  const { settings } = useNoteStore();
  const [verifyInput, setVerifyInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  
  const defaultMethod = settings.biometricsEnabled ? 'fingerprint' 
    : settings.faceIdEnabled ? 'faceid' 
    : settings.pinCode ? 'pin' 
    : 'password';

  const handleVerify = () => {
    if (verifyInput === settings.pinCode || verifyInput === settings.passwordString) {
      onComplete();
    } else {
      setErrorMsg('Incorrect PIN or Password');
    }
  };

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
        onComplete();
      }
    } catch (e) {
      console.log("Biometric unlock failed or cancelled", e);
      setErrorMsg('Biometric verification failed');
    }
  };

  useEffect(() => {
    if (defaultMethod === 'fingerprint' || defaultMethod === 'faceid') {
      setTimeout(() => {
        requestBiometrics();
      }, 500);
    }
  }, [defaultMethod]);

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0, scale: 0.95 }}
        className={`w-full max-w-sm rounded-[24px] shadow-2xl overflow-hidden ${
          settings.theme === 'dark' ? 'bg-neutral-900 text-neutral-100 border border-neutral-800' : 'bg-white text-neutral-900 border border-neutral-200'
        }`}
      >
        <div className="p-5 flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Shield className="w-5 h-5 text-blue-500" />
              <h3 className="font-bold text-sm tracking-wide">
                Verify Identity
              </h3>
            </div>
            <button onClick={onClose} className="p-1 rounded-full hover:bg-neutral-500/20 transition">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-3">
            <p className="text-xs text-neutral-500">
              Authentication required to decrypt this note.
            </p>
            <input
              type={defaultMethod === 'pin' ? "password" : "text"}
              value={verifyInput}
              onChange={(e) => {
                setVerifyInput(e.target.value);
                setErrorMsg('');
              }}
              onKeyDown={(e) => e.key === 'Enter' && handleVerify()}
              placeholder="Enter current PIN / Password"
              className={`w-full px-3 py-2 text-sm rounded-lg focus:outline-none transition ${
                settings.theme === 'dark'
                  ? 'bg-neutral-950 border border-neutral-800 focus:border-neutral-700'
                  : 'bg-neutral-100 border border-neutral-200 focus:border-neutral-300'
              }`}
              autoFocus
            />
            {errorMsg && <p className="text-xs text-red-500">{errorMsg}</p>}
            <button
              onClick={handleVerify}
              className="w-full py-2.5 rounded-lg text-sm font-semibold bg-blue-600 hover:bg-blue-500 text-white transition active:scale-95 flex justify-center items-center gap-2"
            >
              Verify
            </button>
            {(settings.biometricsEnabled || settings.faceIdEnabled) && (
              <button
                onClick={requestBiometrics}
                className={`w-full py-2.5 rounded-lg text-sm font-semibold border transition active:scale-95 flex justify-center items-center gap-2 ${
                  settings.theme === 'dark' ? 'border-neutral-700 bg-neutral-800 hover:bg-neutral-700 text-neutral-300' : 'border-neutral-300 bg-neutral-100 hover:bg-neutral-200 text-neutral-700'
                }`}
              >
                {settings.faceIdEnabled ? <ScanFace className="w-4 h-4" /> : <Fingerprint className="w-4 h-4" />}
                Use Biometrics
              </button>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
