import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { ChatMessage } from '../types';
import {
  X,
  Send,
  Bot,
  User,
  Sparkles,
  Key,
  CheckCircle2,
  ExternalLink,
  BookOpen,
  HelpCircle,
  Copy,
  Check
} from 'lucide-react';

interface AICoachDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  careerGoal?: string;
  readinessScore?: number;
}

export const AICoachDrawer: React.FC<AICoachDrawerProps> = ({
  isOpen,
  onClose,
  careerGoal,
  readinessScore
}) => {
  const getStorageChatKey = () => {
    try {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        const u = JSON.parse(userStr);
        if (u?.email) return `ampora_chat_${u.email.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
      }
    } catch (e) {}
    return 'ampora_chat_history_default';
  };

  const getLocalMessages = (): ChatMessage[] => {
    try {
      const stored = localStorage.getItem(getStorageChatKey());
      if (stored) return JSON.parse(stored);
    } catch (e) {}
    return [];
  };

  const [messages, setMessages] = useState<ChatMessage[]>(() => getLocalMessages());
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(false);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [hasCustomKey, setHasCustomKey] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const quickPrompts = [
    "Recommend customized courses for my level",
    "Explain backpropagation with code",
    "Why is Machine Learning locked?",
    "Write a Python script for binary search"
  ];

  useEffect(() => {
    if (isOpen) {
      loadHistory();
      const savedKey = localStorage.getItem('gemini_api_key');
      if (savedKey) {
        setHasCustomKey(true);
        setGeminiKeyInput(savedKey);
      }
    }
  }, [isOpen]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (messages.length > 0) {
      try {
        localStorage.setItem(getStorageChatKey(), JSON.stringify(messages));
      } catch (e) {}
    }
  }, [messages]);

  const loadHistory = async () => {
    try {
      const data = await api.getChatHistory();
      const serverMsgs = data.messages || [];
      const localMsgs = getLocalMessages();
      
      if (serverMsgs.length > 0) {
        setMessages(serverMsgs);
        try {
          localStorage.setItem(getStorageChatKey(), JSON.stringify(serverMsgs));
        } catch (e) {}
      } else if (localMsgs.length > 0) {
        setMessages(localMsgs);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handleSend = async (textToSend?: string) => {
    const text = textToSend || inputText;
    if (!text.trim() || loading) return;

    const userMsg: ChatMessage = {
      id: `user-msg-${Date.now()}`,
      role: 'user',
      content: text,
      timestamp: new Date().toISOString()
    };

    const updated = [...messages, userMsg];
    setMessages(updated);
    try {
      localStorage.setItem(getStorageChatKey(), JSON.stringify(updated));
    } catch (e) {}

    setInputText('');
    setLoading(true);

    try {
      const reply = await api.sendChatMessage(text, updated);
      setMessages(prev => {
        const next = [...prev, reply];
        try {
          localStorage.setItem(getStorageChatKey(), JSON.stringify(next));
        } catch (e) {}
        return next;
      });
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleClearHistory = () => {
    if (window.confirm('Clear AI mentor chat history?')) {
      setMessages([]);
      try {
        localStorage.removeItem(getStorageChatKey());
      } catch (e) {}
      fetch('/api/chat/history', {
        method: 'DELETE',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        }
      }).catch(() => {});
    }
  };

  const handleSaveGeminiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (geminiKeyInput.trim()) {
      await api.saveGeminiKey(geminiKeyInput.trim());
      setHasCustomKey(true);
      setShowKeyModal(false);
    }
  };

  const handleCopyText = (content: string, id: string) => {
    navigator.clipboard.writeText(content);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40 backdrop-blur-xs animate-in fade-in duration-200">
      <div className="w-full max-w-xl bg-white h-full shadow-2xl flex flex-col border-l border-slate-200 animate-in slide-in-from-right duration-300">
        
        {/* Top Header */}
        <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between bg-slate-50/80">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 shadow-xs text-white">
              <Bot className="h-5 w-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-slate-900">Pathfinder AI Mentor</h3>
                <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                  <Sparkles className="h-2.5 w-2.5" />
                  Gemini LLM
                </span>
              </div>
              <p className="text-xs text-slate-500">
                {careerGoal || 'Custom Path'} • {readinessScore || 0}% Readiness Match
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleClearHistory}
              className="text-[11px] font-semibold text-slate-500 hover:text-red-600 px-2.5 py-1 rounded-lg border border-slate-200 hover:border-red-200 hover:bg-red-50 transition-all cursor-pointer shadow-2xs"
              title="Clear chat"
            >
              Clear
            </button>
            <div className="px-2.5 py-1 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold flex items-center gap-1.5 shadow-2xs">
              <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
              <span>Live</span>
            </div>
            <button
              onClick={onClose}
              className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-200/60 transition-colors cursor-pointer"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Message Stream */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4 bg-slate-50/30">
          {messages.map((msg, idx) => {
            const isAI = msg.role === 'assistant';
            const msgId = msg.id || `msg-${idx}`;
            return (
              <div
                key={msgId}
                className={`flex gap-3 ${isAI ? 'items-start' : 'items-start justify-end'}`}
              >
                {isAI && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-200 mt-0.5 shadow-2xs">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                <div
                  className={`max-w-[85%] rounded-2xl p-4 text-xs sm:text-sm leading-relaxed relative group ${
                    isAI
                      ? 'bg-white border border-slate-200 text-slate-800 shadow-2xs'
                      : 'bg-blue-600 text-white shadow-xs font-medium'
                  }`}
                >
                  <div className="whitespace-pre-wrap font-sans">{msg.content}</div>

                  {isAI && (
                    <button
                      onClick={() => handleCopyText(msg.content, msgId)}
                      className="absolute top-2.5 right-2.5 opacity-0 group-hover:opacity-100 p-1.5 rounded-lg bg-slate-100 text-slate-500 hover:text-slate-900 transition-all cursor-pointer"
                      title="Copy response"
                    >
                      {copiedId === msgId ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                    </button>
                  )}
                </div>

                {!isAI && (
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700 mt-0.5">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            );
          })}

          {loading && (
            <div className="flex items-center gap-3 text-xs text-slate-500 bg-white border border-slate-200 p-3 rounded-2xl w-fit shadow-2xs">
              <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600" />
              <span>Gemini is generating response & customized recommendations...</span>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Quick Suggested Prompt Chips */}
        <div className="p-3 bg-white border-t border-slate-200 overflow-x-auto flex items-center gap-2">
          {quickPrompts.map((prompt, i) => (
            <button
              key={i}
              onClick={() => handleSend(prompt)}
              className="shrink-0 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 border border-slate-200 px-3 py-1.5 text-[11px] font-semibold text-slate-600 transition-all cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input Bar */}
        <div className="p-4 border-t border-slate-200 bg-white">
          <form
            onSubmit={e => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2"
          >
            <input
              type="text"
              value={inputText}
              onChange={e => setInputText(e.target.value)}
              placeholder="Ask anything, request custom courses, or get code..."
              className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all"
            />
            <button
              type="submit"
              disabled={!inputText.trim() || loading}
              className="rounded-xl bg-blue-600 hover:bg-blue-700 px-5 py-3 text-white font-bold transition-all shadow-xs disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center justify-center"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
