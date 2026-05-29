import React, { useState } from 'react';
import { useNoteStore } from '../store';
import { motion, AnimatePresence } from 'motion/react';
import { Shield, X, Check } from 'lucide-react';

export default function CredentialChangeModal({
  mode,
  onClose,
  onComplete
}: {
  mode: 'pin' | 'password';
  onClose: () => void;
  onComplete: () => void;
}) {
  const { settings, updateSettings } = useNoteStore();
  const [step, setStep] = useState<'verify' | 'new'>('verify');
  const [verifyInput, setVerifyInput] = useState('');
  const [newInput, setNewInput] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const handleVerify = () => {
    if (verifyInput === settings.pinCode || verifyInput === settings.passwordString) {
      setStep('new');
      setErrorMsg('');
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
        setStep('new');
        setErrorMsg('');
      }
    } catch (e) {
      console.log("Biometric unlock failed or cancelled", e);
    }
  };

  const handleSave = () => {
    if (mode === 'pin') {
      if (!/^\d{4}$/.test(newInput)) {
        setErrorMsg('PIN must be 4 digits');
        return;
      }
      updateSettings({ pinCode: newInput });
    } else {
      if (newInput.length < 1) {
        setErrorMsg('Password cannot be empty');
        return;
      }
      updateSettings({ passwordString: newInput });
    }
    onComplete();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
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
            <h3 className="font-bold text-sm tracking-wide">
              {step === 'verify' ? 'Verify Identity' : `Change ${mode === 'pin' ? 'PIN' : 'Password'}`}
            </h3>
            <button onClick={onClose} className="p-1 rounded-full hover:bg-neutral-500/20 transition">
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="space-y-3">
            {step === 'verify' ? (
              <>
                <p className="text-xs text-neutral-500">
                  Please enter your current PIN or Master Password to continue.
                </p>
                <input
                  type={mode === 'pin' ? "password" : "text"}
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
                  <Shield className="w-4 h-4" /> Verify
                </button>
                {(settings.biometricsEnabled || settings.faceIdEnabled) && (
                  <button
                    onClick={requestBiometrics}
                    className={`w-full py-2.5 rounded-lg text-sm font-semibold border transition active:scale-95 ${
                      settings.theme === 'dark' ? 'border-neutral-700 bg-neutral-800 hover:bg-neutral-700 text-neutral-300' : 'border-neutral-300 bg-neutral-100 hover:bg-neutral-200 text-neutral-700'
                    }`}
                  >
                    Use Biometrics
                  </button>
                )}
              </>
            ) : (
              <>
                <p className="text-xs text-neutral-500">
                  Enter your new {mode === 'pin' ? '4-digit PIN' : 'Master Password'}.
                </p>
                <input
                  type="text"
                  maxLength={mode === 'pin' ? 4 : undefined}
                  value={newInput}
                  onChange={(e) => {
                    setNewInput(mode === 'pin' ? e.target.value.replace(/\D/g, '') : e.target.value);
                    setErrorMsg('');
                  }}
                  onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                  placeholder={`New ${mode === 'pin' ? 'PIN' : 'Password'}`}
                  className={`w-full px-3 py-2 text-sm rounded-lg focus:outline-none transition ${
                    settings.theme === 'dark'
                      ? 'bg-neutral-950 border border-neutral-800 focus:border-neutral-700'
                      : 'bg-neutral-100 border border-neutral-200 focus:border-neutral-300'
                  }`}
                  autoFocus
                />
                {errorMsg && <p className="text-xs text-red-500">{errorMsg}</p>}
                <button
                  onClick={handleSave}
                  className="w-full py-2.5 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-500 text-white transition active:scale-95 flex justify-center items-center gap-2"
                >
                  <Check className="w-4 h-4" /> Save
                </button>
              </>
            )}
          </div>
        </div>
      </motion.div>
    </div>
  );
}
