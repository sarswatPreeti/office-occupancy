import { useCallback, useMemo, useState } from 'react';
import toast from 'react-hot-toast';
import { useAuth } from '../hooks/useAuth.js';
import { answerOfficeQuestion, getAssistantSuggestions } from '../utils/officeAssistant.js';
import { api } from '../utils/api.js';

function readDesksResponse(response) {
  return Array.isArray(response.data) ? response.data : response.data?.data?.desks || [];
}

function readAttendanceResponse(response) {
  return response.data?.data?.attendance || response.data?.attendance || [];
}

function readStatusResponse(response) {
  return response.data?.data || null;
}

function readHistoryResponse(response) {
  return response.data?.data?.attendance || [];
}

async function loadAssistantContext(user) {
  const role = user?.role || 'employee';
  const desksResponse = await api.get('/desks');
  const context = {
    desks: readDesksResponse(desksResponse),
    role,
    user,
  };

  if (role === 'admin') {
    const attendanceResponse = await api.get('/attendance/admin/all');

    return {
      ...context,
      adminAttendance: readAttendanceResponse(attendanceResponse),
    };
  }

  const [statusResponse, historyResponse] = await Promise.all([
    api.get('/attendance/my-status'),
    api.get('/attendance/my-history?limit=30'),
  ]);

  return {
    ...context,
    myHistory: readHistoryResponse(historyResponse),
    myStatus: readStatusResponse(statusResponse),
  };
}

function ChatMessage({ message }) {
  const isUser = message.sender === 'user';

  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm shadow-sm ${
          isUser
            ? 'bg-cyan-300 text-slate-950'
            : 'border border-slate-200 bg-slate-50 text-slate-700 dark:border-emerald-300/10 dark:bg-slate-900 dark:text-slate-100'
        }`}
      >
        {message.text}
      </div>
    </div>
  );
}

export default function OfficeAssistant() {
  const { user } = useAuth();
  const [isOpen, setIsOpen] = useState(false);
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const suggestions = useMemo(() => getAssistantSuggestions(user?.role), [user?.role]);
  const [messages, setMessages] = useState(() => [
    {
      id: 'welcome',
      sender: 'assistant',
      text: 'Ask me about occupied seats, free desks, today attendance, approvals, or your own attendance history.',
    },
  ]);

  const askAssistant = useCallback(
    async (nextQuestion) => {
      const trimmedQuestion = nextQuestion.trim();

      if (!trimmedQuestion || loading) {
        return;
      }

      const userMessage = {
        id: `user-${Date.now()}`,
        sender: 'user',
        text: trimmedQuestion,
      };

      setMessages((currentMessages) => [...currentMessages, userMessage]);
      setQuestion('');
      setLoading(true);

      try {
        const context = await loadAssistantContext(user);
        const answer = answerOfficeQuestion(trimmedQuestion, context);
        const assistantMessage = {
          id: `assistant-${Date.now()}`,
          sender: 'assistant',
          text: answer,
        };

        setMessages((currentMessages) => [...currentMessages, assistantMessage]);
      } catch (error) {
        const message = error.response?.data?.error || 'Unable to gather assistant data right now';

        toast.error(message);
        setMessages((currentMessages) => [
          ...currentMessages,
          {
            id: `assistant-error-${Date.now()}`,
            sender: 'assistant',
            text: 'I could not read the latest office data. Please try again in a moment.',
          },
        ]);
      } finally {
        setLoading(false);
      }
    },
    [loading, user]
  );

  const handleSubmit = async (event) => {
    event.preventDefault();
    await askAssistant(question);
  };

  const handleSuggestion = async (suggestion) => {
    await askAssistant(suggestion);
  };

  return (
    <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-3 sm:bottom-6 sm:right-6">
      {isOpen ? (
        <section className="w-[calc(100vw-2rem)] max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl shadow-slate-300/60 dark:border-emerald-300/20 dark:bg-slate-950 dark:shadow-slate-950/60">
          <header className="flex items-start justify-between gap-3 border-b border-slate-200 bg-slate-50 px-4 py-3 dark:border-emerald-300/10 dark:bg-slate-900">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-700 dark:text-emerald-300">Office AI</p>
              <h2 className="mt-1 text-base font-semibold text-slate-950 dark:text-slate-100">Attendance Assistant</h2>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              className="rounded-lg border border-slate-200 px-3 py-1 text-sm font-semibold text-slate-600 transition hover:bg-white dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              Close
            </button>
          </header>

          <div className="max-h-[24rem] space-y-3 overflow-y-auto px-4 py-4">
            {messages.map((message) => (
              <ChatMessage key={message.id} message={message} />
            ))}
            {loading ? (
              <div className="flex justify-start">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-500 dark:border-emerald-300/10 dark:bg-slate-900 dark:text-slate-300">
                  Checking live office data...
                </div>
              </div>
            ) : null}
          </div>

          <div className="border-t border-slate-200 px-4 py-3 dark:border-emerald-300/10">
            <div className="mb-3 flex gap-2 overflow-x-auto pb-1">
              {suggestions.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => handleSuggestion(suggestion)}
                  disabled={loading}
                  className="shrink-0 rounded-full border border-emerald-600/20 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60 dark:border-emerald-300/20 dark:bg-emerald-300/10 dark:text-emerald-100 dark:hover:bg-emerald-300/20"
                >
                  {suggestion}
                </button>
              ))}
            </div>

            <form className="flex gap-2" onSubmit={handleSubmit}>
              <input
                type="text"
                value={question}
                onChange={(event) => setQuestion(event.target.value)}
                placeholder="Ask about desks or attendance..."
                className="min-w-0 flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-950 outline-none transition focus:border-cyan-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <button
                type="submit"
                disabled={loading || !question.trim()}
                className="rounded-xl bg-cyan-300 px-4 py-2 text-sm font-bold text-slate-950 transition hover:bg-cyan-200 disabled:cursor-not-allowed disabled:bg-cyan-300/50"
              >
                Ask
              </button>
            </form>
          </div>
        </section>
      ) : null}

      <button
        type="button"
        onClick={() => setIsOpen((currentValue) => !currentValue)}
        className="flex h-14 items-center gap-3 rounded-2xl border border-cyan-500/30 bg-cyan-300 px-4 text-sm font-black uppercase tracking-wide text-slate-950 shadow-xl shadow-cyan-900/20 transition hover:bg-cyan-200"
      >
        <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-slate-950 text-xs text-cyan-100">AI</span>
        Ask Agent
      </button>
    </div>
  );
}
