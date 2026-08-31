import React, { useState, useEffect, useRef } from 'react';
import { api } from '../services/api';
import { ChatMessage } from '../types';
import { Navbar } from '../components/Navbar';
import { Sidebar } from '../components/Sidebar';
import {
  Bot,
  User,
  Send,
  Sparkles,
  Key,
  ExternalLink,
  Copy,
  Check,
  Compass,
  ArrowRight,
  BookOpen
} from 'lucide-react';

export const AICoachPage: React.FC = () => {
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
  const [profile, setProfile] = useState<any>(null);
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [geminiKeyInput, setGeminiKeyInput] = useState('');
  const [hasCustomKey, setHasCustomKey] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const quickPrompts = [
    "Recommend customized courses for my level",
    "Explain backpropagation with code",
    "Why is Machine Learning locked?",
    "Write a Python script for binary search",
    "What are transformers and self-attention?",
    "How should I prepare for technical interviews?"
  ];

  useEffect(() => {
    loadData();
    const savedKey = localStorage.getItem('gemini_api_key');
    if (savedKey) {
      setHasCustomKey(true);
      setGeminiKeyInput(savedKey);
    }
  }, []);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    if (messages.length > 0) {
      try {
        localStorage.setItem(getStorageChatKey(), JSON.stringify(messages));
      } catch (e) {}
    }
  }, [messages]);

  const loadData = async () => {
    try {
      const [history, userProfile] = await Promise.all([
        api.getChatHistory(),
        api.getProfile()
      ]);
      setProfile(userProfile);
      
      const serverMsgs = history.messages || [];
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

    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    try {
      localStorage.setItem(getStorageChatKey(), JSON.stringify(updatedMessages));
    } catch (e) {}

    setInputText('');
    setLoading(true);

    try {
      const reply = await api.sendChatMessage(text, updatedMessages);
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
    if (window.confirm('Are you sure you want to clear your AI chat history?')) {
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

  return (
    <div className="min-h-screen bg-[#f8fafc] text-slate-900 flex flex-col selection:bg-blue-600 selection:text-white">
      <Navbar user={profile} careerGoal={profile?.career_goal_title} />

      <div className="flex-1 flex max-w-7xl w-full mx-auto">
        <Sidebar />

        <main className="flex-1 p-6 lg:p-8 flex flex-col h-[calc(100vh-4rem)]">
          
          {/* Header */}
          <div className="pb-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-blue-600 shadow-sm text-white">
                <Bot className="h-6 w-6" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-xl font-black text-slate-900 tracking-tight">Pathfinder AI Learning Mentor</h1>
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                    <Sparkles className="h-3 w-3" />
                    Google Gemini 2.0 LLM
                  </span>
                </div>
                <p className="text-xs text-slate-500">
                  Target: <strong className="text-slate-800">{profile?.career_goal_title || 'Software Engineer'}</strong> • Context-grounded tutor for all technical and open questions.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleClearHistory}
                className="text-xs font-semibold text-slate-500 hover:text-red-600 px-3 py-2 rounded-xl border border-slate-200 hover:border-red-200 hover:bg-red-50 transition-all cursor-pointer shadow-2xs"
                title="Clear conversation"
              >
                Clear Chat
              </button>
              <div className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3.5 py-2 text-xs font-bold text-emerald-700 shadow-2xs">
                <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
                <span>⚡ Live AI Mentor Active</span>
              </div>
            </div>
          </div>

          {/* Messages Feed */}
          <div className="flex-1 overflow-y-auto py-6 space-y-4 pr-2">
            {messages.map((msg, i) => {
              const isAI = msg.role === 'assistant';
              const msgId = msg.id || `msg-${i}`;
              return (
                <div
                  key={msgId}
                  className={`flex gap-3.5 ${isAI ? 'items-start' : 'items-start justify-end'}`}
                >
                  {isAI && (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600 border border-blue-200 mt-0.5 shadow-2xs">
                      <Bot className="h-5 w-5" />
                    </div>
                  )}

                  <div
                    className={`max-w-[80%] rounded-2xl p-4 sm:p-5 text-xs sm:text-sm leading-relaxed relative group ${
                      isAI
                        ? 'bg-white border border-slate-200 text-slate-800 shadow-2xs'
                        : 'bg-blue-600 text-white shadow-xs font-medium'
                    }`}
                  >
                    <div className="whitespace-pre-wrap font-sans">{msg.content}</div>

                    {isAI && (
                      <button
                        onClick={() => handleCopyText(msg.content, msgId)}
                        className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 p-1.5 rounded-lg bg-slate-100 text-slate-500 hover:text-slate-900 transition-all cursor-pointer"
                        title="Copy text"
                      >
                        {copiedId === msgId ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                      </button>
                    )}
                  </div>

                  {!isAI && (
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-200 text-slate-700 mt-0.5">
                      <User className="h-5 w-5" />
                    </div>
                  )}
                </div>
              );
            })}

            {loading && (
              <div className="flex items-center gap-3 text-xs text-slate-500 bg-white border border-slate-200 p-3.5 rounded-2xl w-fit shadow-2xs">
                <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-blue-600" />
                <span>Gemini LLM is synthesizing step-by-step guidance...</span>
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>

          {/* Quick Prompts */}
          <div className="py-3 overflow-x-auto flex items-center gap-2 border-t border-slate-200 bg-white/50 px-2 rounded-xl">
            {quickPrompts.map((prompt, idx) => (
              <button
                key={idx}
                onClick={() => handleSend(prompt)}
                className="shrink-0 text-xs font-semibold text-slate-600 bg-white hover:bg-blue-50 hover:text-blue-700 border border-slate-200 px-3.5 py-1.5 rounded-full transition-all cursor-pointer shadow-2xs"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Chat Input */}
          <div className="pt-3">
            <form
              onSubmit={e => {
                e.preventDefault();
                handleSend();
              }}
              className="flex items-center gap-3"
            >
              <input
                type="text"
                value={inputText}
                onChange={e => setInputText(e.target.value)}
                placeholder="Ask any question, request customized course recommendations, or ask for code..."
                className="flex-1 rounded-2xl border border-slate-300 bg-white px-5 py-3.5 text-xs sm:text-sm text-slate-900 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-600 transition-all shadow-2xs"
              />
              <button
                type="submit"
                disabled={!inputText.trim() || loading}
                className="rounded-2xl bg-blue-600 hover:bg-blue-700 px-7 py-3.5 text-xs sm:text-sm font-bold text-white shadow-sm hover:shadow-md disabled:opacity-40 disabled:cursor-not-allowed transition-all cursor-pointer flex items-center gap-2"
              >
                <span>Send</span>
                <Send className="h-4 w-4" />
              </button>
            </form>
          </div>

        </main>
      </div>
    </div>
  );
};
