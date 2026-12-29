import React, { useState, useEffect, useRef } from 'react';
import {
  Mic,
  MicOff,
  X,
  Sparkles,
  Plus,
  Volume2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Languages,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { useToast } from '../../context/ToastContext';
import { VoiceBillingService, VoiceOrderParseResult } from '../../services/voiceBillingService';
import { audio } from '../../services/audioService';

interface VoiceBillingModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const VoiceBillingModal: React.FC<VoiceBillingModalProps> = ({ isOpen, onClose }) => {
  const { products, batches, addToCart } = useApp();
  const toast = useToast();

  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [parseResult, setParseResult] = useState<VoiceOrderParseResult | null>(null);
  const [selectedLang, setSelectedLang] = useState<'hi-IN' | 'gu-IN' | 'en-IN'>('hi-IN');
  const recognitionRef = useRef<any>(null);

  // Initialize Web Speech API
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = selectedLang;

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = (e: any) => {
        console.warn('Speech recognition error:', e);
        setIsListening(false);
      };
      recognition.onresult = (event: any) => {
        const text = event.results[0]?.[0]?.transcript;
        if (text) {
          setTranscript(text);
          handleProcessVoiceText(text);
        }
      };

      recognitionRef.current = recognition;
    }
  }, [selectedLang]);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      toast.warning('Browser speech recognition not available. Type your voice phrase below.');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
    } else {
      try {
        recognitionRef.current.lang = selectedLang;
        recognitionRef.current.start();
      } catch (e) {
        console.warn('Speech recognition start failed:', e);
      }
    }
  };

  const handleProcessVoiceText = (text: string) => {
    if (!text.trim()) return;
    const result = VoiceBillingService.parseVoiceOrder(text, products);
    setParseResult(result);
  };

  const handleRingUpItems = () => {
    if (!parseResult || parseResult.items.length === 0) return;

    let addedCount = 0;
    parseResult.items.forEach((item) => {
      if (item.matchedProduct) {
        const nearestBatch = batches
          .filter((b) => b.productId === item.matchedProduct!.id && b.quantity > 0 && b.status !== 'expired')
          .sort((a, b) => new Date(a.expiryDate).getTime() - new Date(b.expiryDate).getTime())[0];

        addToCart(item.matchedProduct, item.quantity, nearestBatch);
        addedCount += item.quantity;
      }
    });

    audio.playBeep();
    toast.success(`Rung up ${addedCount} items directly to cart!`);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '520px' }}>
        {/* Header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '16px 20px',
            borderBottom: '1.5px solid var(--ink)',
            background: 'var(--paper)',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Languages size={18} color="var(--ink)" />
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 900, textTransform: 'uppercase' }}>
              Trilingual Voice Billing (SaathPOS Engine)
            </h3>
          </div>
          <button onClick={onClose} className="btn btn-secondary btn-sm" style={{ padding: '6px' }}>
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '16px' }}>
          {/* Language Selector */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--ink)' }}>Speech Language:</span>
            <div style={{ display: 'flex', gap: '6px' }}>
              {[
                { code: 'hi-IN', label: 'Hindi (हिंदी)' },
                { code: 'gu-IN', label: 'Gujarati (ગુજરાતી)' },
                { code: 'en-IN', label: 'Indian English' },
              ].map((lang) => (
                <button
                  key={lang.code}
                  type="button"
                  onClick={() => setSelectedLang(lang.code as any)}
                  className={`btn btn-sm ${selectedLang === lang.code ? 'btn-primary' : 'btn-secondary'}`}
                  style={{ fontSize: '0.7rem', padding: '4px 8px', fontWeight: 800 }}
                >
                  {lang.label}
                </button>
              ))}
            </div>
          </div>

          {/* Large Mic Button */}
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '24px 16px',
              background: isListening ? '#fef2f2' : '#f8fafc',
              border: `2px solid ${isListening ? '#ef4444' : 'var(--ink)'}`,
              borderRadius: 'var(--radius-md)',
              boxShadow: 'var(--shadow-neo-xs)',
              textAlign: 'center',
            }}
          >
            <button
              type="button"
              onClick={toggleListening}
              style={{
                width: '64px',
                height: '64px',
                borderRadius: '50%',
                background: isListening ? '#ef4444' : '#fef08a',
                border: '2px solid var(--ink)',
                boxShadow: 'var(--shadow-neo-xs)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer',
                marginBottom: '12px',
                transition: 'transform 0.1s ease',
              }}
              title="Click to speak in Hindi, Gujarati or English"
            >
              {isListening ? (
                <MicOff size={28} color="#ffffff" className="animate-pulse" />
              ) : (
                <Mic size={28} color="var(--ink)" />
              )}
            </button>

            <div style={{ fontWeight: 900, fontSize: '0.9rem', color: isListening ? '#b91c1c' : 'var(--ink)' }}>
              {isListening ? 'Listening... Speak your order now' : 'Click microphone to speak'}
            </div>
            <div style={{ fontSize: '0.72rem', color: 'var(--ink-muted)', marginTop: '4px' }}>
              Try: <em>"do chai ek samosa teen biscuit"</em> or <em>"ek doodh do bread"</em>
            </div>
          </div>

          {/* Spoken Text / Manual Input */}
          <div>
            <label style={{ display: 'block', fontSize: '0.725rem', fontWeight: 800, color: 'var(--ink-secondary)', textTransform: 'uppercase', marginBottom: '4px' }}>
              Spoken Transcript or Fast Text Input:
            </label>
            <div style={{ display: 'flex', gap: '8px' }}>
              <input
                type="text"
                value={transcript}
                onChange={(e) => {
                  setTranscript(e.target.value);
                  handleProcessVoiceText(e.target.value);
                }}
                placeholder="e.g. do chai ek milk teen biscuit / ૧ દૂધ ૨ બ્રેડ"
                className="input-field"
                style={{ fontSize: '0.85rem', flex: 1 }}
              />
              {transcript && (
                <button
                  type="button"
                  onClick={() => {
                    setTranscript('');
                    setParseResult(null);
                  }}
                  className="btn btn-secondary btn-sm"
                >
                  Clear
                </button>
              )}
            </div>
          </div>

          {/* Parsed Line Items Preview */}
          {parseResult && parseResult.items.length > 0 && (
            <div
              style={{
                padding: '12px 14px',
                background: '#ecfdf5',
                border: '1.5px solid #059669',
                borderRadius: 'var(--radius-sm)',
              }}
            >
              <div style={{ fontSize: '0.725rem', fontWeight: 800, color: '#047857', textTransform: 'uppercase', marginBottom: '8px' }}>
                Parsed Items Ready to Ring Up:
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                {parseResult.items.map((item, idx) => (
                  <div
                    key={idx}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      background: 'var(--paper-elevated)',
                      padding: '8px 10px',
                      border: '1px solid #10b981',
                      borderRadius: '4px',
                    }}
                  >
                    <div>
                      <span style={{ fontWeight: 900, color: '#047857', marginRight: '6px' }}>
                        {item.quantity}x
                      </span>
                      <span style={{ fontWeight: 700, fontSize: '0.825rem' }}>
                        {item.matchedProduct?.name}
                      </span>
                    </div>
                    <span className="font-mono" style={{ fontWeight: 900, fontSize: '0.85rem' }}>
                      ₹{((item.matchedProduct?.sellingPrice || 0) * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              {parseResult.unmatchedWords.length > 0 && (
                <div style={{ marginTop: '8px', fontSize: '0.7rem', color: '#b91c1c' }}>
                  Unmatched: {parseResult.unmatchedWords.join(', ')}
                </div>
              )}

              <button
                type="button"
                onClick={handleRingUpItems}
                className="btn btn-primary"
                style={{
                  width: '100%',
                  marginTop: '12px',
                  fontWeight: 900,
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '6px',
                }}
              >
                <Plus size={16} />
                <span>Ring Up {parseResult.items.length} Items to Cart</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

