import React, { useState, useEffect, useRef } from 'react';
import { Bot, Send, Mic, MicOff, X, Sparkles, Plus, ArrowRight, Percent, CornerDownLeft } from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useApp } from '../../context/AppContext';
import { CopilotService } from '../../services/copilotService';

export interface CopilotMessage {
  id: string;
  sender: 'user' | 'assistant';
  text: string;
  timestamp: string;
  action?: {
    type: 'ADD_TO_CART' | 'APPLY_DISCOUNT' | 'NAVIGATE';
    payload: Record<string, unknown>;
  };
}

interface AICopilotPanelProps {
  isOpen: boolean;
  onClose: () => void;
  onAddToCart?: (skuOrName: string, quantity: number) => void;
  onApplyDiscount?: (percent: number) => void;
  onNavigateTab?: (tab: string) => void;
}

export const AICopilotPanel: React.FC<AICopilotPanelProps> = ({
  isOpen,
  onClose,
  onAddToCart,
  onApplyDiscount,
  onNavigateTab,
}) => {
  const toast = useToast();
  const {
    products,
    cart,
    batches,
    transactions,
    reorderRecommendations,
    slowMovingItems,
    ownerProfile,
    setActiveTab,
  } = useApp();

  const [inputQuery, setInputQuery] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [messages, setMessages] = useState<CopilotMessage[]>([
    {
      id: 'welcome',
      sender: 'assistant',
      text: `Hello! I am your AI Copilot for ${ownerProfile?.shopName || 'LEDGER Store'}. Ask me about product prices, shelf stock levels, today's sales, or tell me to add items directly to your cart.`,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  // Auto-scroll to bottom of messages
  useEffect(() => {
    if (isOpen) {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      inputRef.current?.focus();
    }
  }, [messages, isOpen]);

  // Web Speech API Voice Recognition
  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.lang = 'en-IN';

      recognition.onstart = () => setIsListening(true);
      recognition.onend = () => setIsListening(false);
      recognition.onerror = (e: any) => {
        console.warn('Speech recognition error:', e);
        setIsListening(false);
      };
      recognition.onresult = (event: any) => {
        const transcript = event.results[0]?.[0]?.transcript;
        if (transcript) {
          setInputQuery(transcript);
          handleSendQuery(transcript);
        }
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) {
      toast.warning('Voice recognition is not supported in this browser.');
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      try {
        recognitionRef.current.start();
      } catch (e) {
        console.warn('Recognition start error:', e);
      }
    }
  };

  const handleSendQuery = async (queryText?: string) => {
    const query = (queryText || inputQuery).trim();
    if (!query || isLoading) return;

    const userMsg: CopilotMessage = {
      id: `msg-${Date.now()}`,
      sender: 'user',
      text: query,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputQuery('');
    setIsLoading(true);

    let handledByBackend = false;

    // 1. Attempt backend AI service with a short abort timeout (1000ms)
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 1000);

      const response = await fetch('/api/ai/copilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query }),
        signal: controller.signal,
      }).catch(() => null);

      clearTimeout(timeoutId);

      if (response && response.ok) {
        const res = await response.json().catch(() => null);
        if (res && res.success && res.data && res.data.answer) {
          handledByBackend = true;
          const aiMsg: CopilotMessage = {
            id: `ai-${Date.now()}`,
            sender: 'assistant',
            text: res.data.answer,
            timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
            action: res.data.action,
          };
          setMessages((prev) => [...prev, aiMsg]);
        }
      }
    } catch {
      // Degrade gracefully to local intelligence
    }

    // 2. Seamless local retail AI engine (instant response, offline-capable)
    if (!handledByBackend) {
      const localResult = CopilotService.processQuery(query, {
        products,
        cart,
        batches,
        recentTransactions: transactions,
        reorderRecommendations,
        slowMovingItems,
        ownerProfile,
      });

      const aiMsg: CopilotMessage = {
        id: `ai-${Date.now()}`,
        sender: 'assistant',
        text: localResult.answer,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        action: localResult.action,
      };
      setMessages((prev) => [...prev, aiMsg]);
    }

    setIsLoading(false);
  };

  const executeAction = (action: CopilotMessage['action']) => {
    if (!action) return;

    if (action.type === 'ADD_TO_CART' && onAddToCart) {
      const name = (action.payload.productName || action.payload.sku) as string;
      const qty = Number(action.payload.quantity) || 1;
      onAddToCart(name, qty);
    } else if (action.type === 'APPLY_DISCOUNT' && onApplyDiscount) {
      const pct = Number(action.payload.percent) || 5;
      onApplyDiscount(pct);
      toast.success(`Copilot applied ${pct}% discount.`);
    } else if (action.type === 'NAVIGATE') {
      const tab = String(action.payload.tab || 'inventory');
      if (onNavigateTab) {
        onNavigateTab(tab);
      } else if (setActiveTab) {
        setActiveTab(tab);
      }
      onClose();
    }
  };

  if (!isOpen) return null;

  const exampleChips = [
    'What\'s the price of Maggi 70g?',
    'How many Amul Butter left?',
    'Today\'s top sellers so far',
    'Items expiring this week',
  ];

  return (
    <div
      style={{
        position: 'fixed',
        top: 0,
        right: 0,
        bottom: 0,
        width: '420px',
        maxWidth: '95vw',
        background: 'var(--paper, #ffffff)',
        borderLeft: '2px solid var(--ink)',
        boxShadow: 'var(--shadow-neo-lg, -6px 0px 0px rgba(0,0,0,0.85))',
        zIndex: 1050,
        display: 'flex',
        flexDirection: 'column',
        animation: 'slideInRight 0.25s cubic-bezier(0.16, 1, 0.3, 1)',
      }}
    >
      {/* Header */}
      <div
        style={{
          padding: '16px 20px',
          borderBottom: '2px solid var(--ink)',
          background: 'var(--canvas, #fdfbf7)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <div
            style={{
              width: '36px',
              height: '36px',
              borderRadius: '8px',
              background: '#ec4899',
              border: '1.5px solid var(--ink)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              boxShadow: 'var(--shadow-neo-xs)',
            }}
          >
            <Bot size={20} color="#ffffff" />
          </div>
          <div>
            <div style={{ fontWeight: 900, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span>AI Cashier Copilot</span>
            </div>
            <div style={{ fontSize: '0.725rem', color: 'var(--ink-secondary)' }}>
              Press <kbd style={{ padding: '1px 4px', background: 'var(--ink)', color: '#fff', borderRadius: '3px', fontSize: '0.65rem' }}>Ctrl+K</kbd> to toggle
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn btn-secondary btn-sm"
          style={{ padding: '6px', borderRadius: '6px' }}
          aria-label="Close AI Copilot"
        >
          <X size={16} />
        </button>
      </div>

      {/* Messages Scroll Area */}
      <div
        style={{
          flex: 1,
          overflowY: 'auto',
          padding: '18px 16px',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          background: 'var(--paper, #ffffff)',
        }}
      >
        {messages.map((m) => (
          <div
            key={m.id}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: m.sender === 'user' ? 'flex-end' : 'flex-start',
            }}
          >
            <div
              style={{
                maxWidth: '85%',
                padding: '12px 14px',
                borderRadius: '10px',
                border: '1.5px solid var(--ink)',
                background: m.sender === 'user' ? '#fef08a' : 'var(--paper, #ffffff)',
                boxShadow: 'var(--shadow-neo-xs)',
                fontSize: '0.85rem',
                lineHeight: 1.45,
                color: 'var(--ink)',
              }}
            >
              {m.text}

              {/* Action Card if returned */}
              {m.action && (
                <div
                  style={{
                    marginTop: '10px',
                    padding: '10px',
                    borderRadius: '8px',
                    background: '#eff6ff',
                    border: '1.5px solid #2563eb',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '8px',
                  }}
                >
                  <div style={{ fontSize: '0.775rem', color: '#1e40af', fontWeight: 700 }}>
                    {m.action.type === 'ADD_TO_CART' && (
                      <span>Add {String(m.action.payload.quantity || 1)}x {String(m.action.payload.productName || 'Item')}</span>
                    )}
                    {m.action.type === 'APPLY_DISCOUNT' && (
                      <span>Apply {String(m.action.payload.percent)}% Discount</span>
                    )}
                    {m.action.type === 'NAVIGATE' && (
                      <span>Open {String(m.action.payload.tab).toUpperCase()} Tab</span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => executeAction(m.action)}
                    className="btn btn-primary btn-sm"
                    style={{ fontSize: '0.725rem', padding: '3px 8px', background: '#2563eb', borderColor: '#1e3a8a' }}
                  >
                    Confirm Action
                  </button>
                </div>
              )}
            </div>
            <span style={{ fontSize: '0.65rem', color: 'var(--ink-muted)', marginTop: '3px', padding: '0 4px' }}>
              {m.timestamp}
            </span>
          </div>
        ))}

        {/* Typing indicator */}
        {isLoading && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 12px', background: 'var(--paper-container)', borderRadius: '8px', border: '1.5px solid var(--ink)', width: 'fit-content' }}>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--ink-secondary)' }}>Copilot is thinking</span>
            <div style={{ display: 'flex', gap: '3px' }}>
              <span style={{ width: '4px', height: '4px', borderRadius: '50%', background: 'var(--ink)', animation: 'pulse 1s infinite 0s' }} />
              <span style={{ width: '4px', height: '4px', borderRadius: '50%', background: 'var(--ink)', animation: 'pulse 1s infinite 0.2s' }} />
              <span style={{ width: '4px', height: '4px', borderRadius: '50%', background: 'var(--ink)', animation: 'pulse 1s infinite 0.4s' }} />
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Suggested Prompt Chips */}
      {messages.length <= 2 && (
        <div style={{ padding: '8px 16px', background: 'var(--canvas, #fdfbf7)', borderTop: '1px solid var(--ink)', display: 'flex', gap: '6px', overflowX: 'auto', flexWrap: 'wrap' }}>
          {exampleChips.map((chip, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => {
                setInputQuery(chip);
                handleSendQuery(chip);
              }}
              style={{
                fontSize: '0.725rem',
                padding: '4px 8px',
                borderRadius: '6px',
                background: 'var(--paper, #ffffff)',
                border: '1.5px solid var(--ink)',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                fontWeight: 600,
                boxShadow: 'var(--shadow-neo-xs)',
              }}
            >
              {chip}
            </button>
          ))}
        </div>
      )}

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          handleSendQuery();
        }}
        style={{
          padding: '14px 16px',
          borderTop: '2px solid var(--ink)',
          background: 'var(--canvas, #fdfbf7)',
          display: 'flex',
          gap: '8px',
          alignItems: 'center',
        }}
      >
        <button
          type="button"
          onClick={toggleListening}
          aria-label={isListening ? 'Stop listening' : 'Start voice input'}
          className="btn btn-secondary"
          style={{
            padding: '10px',
            borderRadius: '8px',
            background: isListening ? '#fef2f2' : undefined,
            borderColor: isListening ? '#ef4444' : undefined,
          }}
          title={isListening ? 'Listening... click to stop' : 'Click to speak query'}
        >
          {isListening ? <MicOff size={16} color="#ef4444" /> : <Mic size={16} color="var(--ink)" />}
        </button>

        <input
          ref={inputRef}
          type="text"
          className="neo-input"
          placeholder="Ask Copilot (e.g. price, stock, add item)..."
          value={inputQuery}
          onChange={(e) => setInputQuery(e.target.value)}
          style={{
            flex: 1,
            padding: '9px 12px',
            fontSize: '0.85rem',
            background: 'var(--paper, #ffffff)',
          }}
        />

        <button
          type="submit"
          disabled={!inputQuery.trim() || isLoading}
          className="btn btn-primary"
          style={{ padding: '9px 14px', borderRadius: '8px' }}
          aria-label="Send query"
        >
          <Send size={15} />
        </button>
      </form>
    </div>
  );
};

