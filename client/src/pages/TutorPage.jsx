import React, { useState, useEffect, useRef } from 'react';
import { 
  Mic, 
  Square, 
  Volume2, 
  VolumeX, 
  MessageSquare, 
  AudioLines, 
  Send
} from 'lucide-react';
import { Api } from '../services/api';

export default function TutorPage({ onToast }) {
  const [voiceMode, setVoiceMode] = useState(false);
  const [messages, setMessages] = useState([
    {
      role: 'assistant',
      content: 'Hi! I am your **Study Pilot AI Tutor** powered by Google Gemini. Ask me any doubt in text, or switch to **Voice Assistant Mode** to speak hands-free!'
    }
  ]);
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState(null);
  const [autoConversation, setAutoConversation] = useState(true);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [loading, setLoading] = useState(false);

  const speechRecRef = useRef(null);
  const chatBottomRef = useRef(null);

  useEffect(() => {
    // Load history
    (async () => {
      try {
        const res = await Api.request('/api/tutor/history');
        if (res.ok && res.history && res.history.length > 0) {
          setMessages(res.history);
        }
      } catch (err) {
        console.warn('Failed to load chat history:', err.message);
      }
    })();

    return () => {
      stopSpeech();
      stopListening();
    };
  }, []);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  // Voice synthesis / speech playback
  const speakText = (text, msgId = null) => {
    if (!('speechSynthesis' in window)) {
      onToast('Speech synthesis not supported in this browser.', 'warning');
      return;
    }
    window.speechSynthesis.cancel();

    // Clean markdown asterisks & hashtags so it reads cleanly
    const cleanText = text.replace(/[*#`_]/g, '');
    const utter = new SpeechSynthesisUtterance(cleanText);
    utter.rate = 1.02;
    utter.pitch = 1.0;

    utter.onstart = () => {
      setIsSpeaking(true);
      if (msgId) setSpeakingMessageId(msgId);
    };

    utter.onend = () => {
      setIsSpeaking(false);
      setSpeakingMessageId(null);
      if (voiceMode && autoConversation && !isListening) {
        setTimeout(() => startListening(), 600);
      }
    };

    utter.onerror = () => {
      setIsSpeaking(false);
      setSpeakingMessageId(null);
    };

    window.speechSynthesis.speak(utter);
  };

  const stopSpeech = () => {
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setIsSpeaking(false);
    setSpeakingMessageId(null);
  };

  // Speech Recognition
  const startListening = () => {
    stopSpeech();
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRec) {
      onToast('Speech recognition not supported in this browser. Try Chrome/Edge.', 'warning');
      return;
    }

    const rec = new SpeechRec();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = false;

    rec.onstart = () => {
      setIsListening(true);
      setLiveTranscript('');
    };

    rec.onresult = (event) => {
      let transcript = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      setLiveTranscript(transcript);

      const finalRes = event.results[event.results.length - 1];
      if (finalRes.isFinal && transcript.trim()) {
        setIsListening(false);
        sendMessage(transcript.trim(), true);
      }
    };

    rec.onerror = (e) => {
      setIsListening(false);
      if (e.error !== 'no-speech' && e.error !== 'aborted') {
        onToast(`Microphone error: ${e.error}`, 'error');
      }
    };

    rec.onend = () => {
      setIsListening(false);
    };

    try {
      rec.start();
      speechRecRef.current = rec;
    } catch (e) {
      console.warn(e);
    }
  };

  const stopListening = () => {
    if (speechRecRef.current) {
      try { speechRecRef.current.stop(); } catch {}
      speechRecRef.current = null;
    }
    setIsListening(false);
  };

  const toggleListening = () => {
    if (isListening) stopListening();
    else startListening();
  };

  const sendMessage = async (text, shouldSpeak = false) => {
    if (!text.trim()) return;

    const userMsg = { role: 'user', content: text };
    setMessages(prev => [...prev, userMsg, { role: 'assistant', content: 'Thinking...' }]);
    setLoading(true);

    try {
      const data = await Api.request('/api/tutor/chat', {
        method: 'POST',
        body: JSON.stringify({
          message: text,
          isVoiceMode: shouldSpeak || voiceMode,
          topic: 'Study Consultation'
        })
      });

      const reply = data.reply || "Let's review this step by step!";
      setMessages(prev => {
        const copy = [...prev];
        copy.pop(); // Remove thinking...
        copy.push({ role: 'assistant', content: reply, _id: data.messageId });
        return copy;
      });

      if (shouldSpeak || voiceMode) {
        speakText(reply, data.messageId);
      }
    } catch (err) {
      setMessages(prev => {
        const copy = [...prev];
        copy.pop();
        copy.push({ role: 'assistant', content: `Error: ${err.message}` });
        return copy;
      });
      onToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    const txt = inputText.trim();
    setInputText('');
    sendMessage(txt, false);
  };

  return (
    <div className="page-enter space-y-5">
      {/* Header + Voice Mode Switch */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-notion-border dark:border-notion-darkBorder pb-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-3xl">🎙️</span>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">AI Tutor</h1>
          </div>
          <p className="text-xs text-notion-muted dark:text-notion-darkMuted mt-1">
            Ask doubts, learn step-by-step, or talk hands-free with Gemini-style Voice Assistant & TTS speech!
          </p>
        </div>

        <button
          onClick={() => {
            const nextMode = !voiceMode;
            setVoiceMode(nextMode);
            if (!nextMode) {
              stopSpeech();
              stopListening();
            }
          }}
          className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors shrink-0 ${
            voiceMode
              ? 'bg-blue-600 text-white hover:bg-blue-700'
              : 'border border-notion-border dark:border-notion-darkBorder bg-notion-callout dark:bg-notion-darkCallout hover:bg-notion-hover dark:hover:bg-notion-darkHover'
          }`}
        >
          {voiceMode ? <MessageSquare className="w-4 h-4" /> : <AudioLines className="w-4 h-4" />}
          <span>{voiceMode ? 'Switch to Text Chat' : 'Open Voice Assistant'}</span>
        </button>
      </div>

      {/* GEMINI VOICE ASSISTANT ORB PANEL */}
      {voiceMode && (
        <div className="p-6 sm:p-8 rounded-2xl border border-notion-border dark:border-notion-darkBorder bg-gradient-to-b from-notion-callout/80 to-notion-bg dark:from-notion-darkCallout dark:to-notion-darkBg flex flex-col items-center text-center space-y-5 page-enter">
          {/* Animated Pulsing Orb */}
          <div className="relative flex items-center justify-center py-2">
            <button
              onClick={toggleListening}
              className={`w-28 h-28 rounded-full flex items-center justify-center text-white shadow-lg transition-transform active:scale-95 ${
                isListening
                  ? 'bg-gradient-to-tr from-blue-600 to-indigo-500 orb-listening'
                  : isSpeaking
                  ? 'bg-gradient-to-tr from-emerald-500 to-teal-500 orb-speaking'
                  : 'bg-gradient-to-tr from-slate-800 to-slate-600 dark:from-blue-600 dark:to-indigo-600'
              }`}
            >
              {isListening ? (
                <Mic className="w-10 h-10 animate-bounce" />
              ) : isSpeaking ? (
                <Volume2 className="w-10 h-10 animate-pulse" />
              ) : (
                <Mic className="w-10 h-10" />
              )}
            </button>
          </div>

          {/* Waveform bars */}
          <div className="h-8 flex items-center justify-center gap-1.5">
            {isListening || isSpeaking ? (
              <>
                <span className="w-1.5 bg-blue-500 rounded-full wave-bar" style={{ animationDelay: '0s' }}></span>
                <span className="w-1.5 bg-indigo-500 rounded-full wave-bar" style={{ animationDelay: '0.15s' }}></span>
                <span className="w-1.5 bg-blue-500 rounded-full wave-bar" style={{ animationDelay: '0.3s' }}></span>
                <span className="w-1.5 bg-emerald-500 rounded-full wave-bar" style={{ animationDelay: '0.45s' }}></span>
                <span className="w-1.5 bg-blue-500 rounded-full wave-bar" style={{ animationDelay: '0.6s' }}></span>
              </>
            ) : (
              <span className="text-xs font-medium text-notion-muted">
                Tap the orb above to speak your doubt aloud
              </span>
            )}
          </div>

          {/* Status & Live Transcript */}
          <div className="max-w-lg space-y-1">
            <div className="text-sm font-semibold">
              {isListening ? 'Listening... Speak your question' : (isSpeaking ? 'AI Tutor is speaking...' : 'Voice Assistant Ready')}
            </div>
            {liveTranscript && (
              <p className="text-xs text-blue-600 dark:text-blue-400 italic">"{liveTranscript}"</p>
            )}
          </div>

          {/* Voice Controls */}
          <div className="flex flex-wrap items-center justify-center gap-2.5">
            <button
              onClick={toggleListening}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              {isListening ? <Square className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{isListening ? 'Stop Listening' : 'Tap to Speak'}</span>
            </button>
            <button
              onClick={stopSpeech}
              className="px-3.5 py-2 rounded-lg border border-notion-border dark:border-notion-darkBorder hover:bg-notion-hover dark:hover:bg-notion-darkHover text-xs font-medium inline-flex items-center gap-1.5"
            >
              <VolumeX className="w-3.5 h-3.5" /> Stop Speaking
            </button>
            <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-notion-border dark:border-notion-darkBorder text-xs cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoConversation}
                onChange={(e) => setAutoConversation(e.target.checked)}
                className="accent-blue-600"
              />
              <span>Auto-Conversation</span>
            </label>
          </div>
        </div>
      )}

      {/* CHAT MESSAGES & TEXT INPUT WITH INDIVIDUAL TTS AUDIO BUTTON */}
      <div className={`rounded-xl border border-notion-border dark:border-notion-darkBorder bg-notion-bg dark:bg-notion-darkBg flex flex-col ${voiceMode ? 'h-[340px]' : 'h-[520px]'} overflow-hidden`}>
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {messages.map((m, idx) => (
            <div key={idx}>
              {m.role === 'user' ? (
                <div className="flex justify-end">
                  <div className="max-w-[85%] rounded-lg px-3.5 py-2.5 bg-blue-600 text-white text-xs sm:text-sm leading-relaxed">
                    {m.content}
                  </div>
                </div>
              ) : (
                <div className="flex items-start gap-2.5">
                  <div className="w-7 h-7 rounded-md bg-notion-callout dark:bg-notion-darkCallout border border-notion-border dark:border-notion-darkBorder flex items-center justify-center text-sm shrink-0">
                    🤖
                  </div>
                  <div className="max-w-[88%] rounded-lg px-4 py-3 bg-notion-callout dark:bg-notion-darkCallout border border-notion-border/70 dark:border-notion-darkBorder text-xs sm:text-sm leading-relaxed space-y-2">
                    <div className="whitespace-pre-wrap">{m.content}</div>
                    
                    {/* Speak aloud button on each tutor response */}
                    {m.content !== 'Thinking...' && (
                      <div className="pt-1.5 border-t border-notion-border/60 dark:border-notion-darkBorder flex items-center gap-2">
                        {isSpeaking && speakingMessageId === (m._id || idx) ? (
                          <button
                            onClick={stopSpeech}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300 text-[11px] font-semibold hover:opacity-90"
                          >
                            <VolumeX className="w-3.5 h-3.5 animate-pulse" />
                            <span>Stop Audio</span>
                          </button>
                        ) : (
                          <button
                            onClick={() => speakText(m.content, m._id || idx)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-notion-border dark:border-notion-darkBorder hover:bg-notion-hover dark:hover:bg-notion-darkHover text-notion-muted hover:text-notion-text dark:hover:text-white text-[11px] font-medium transition-colors"
                          >
                            <Volume2 className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
                            <span>Listen to Answer (Bol ke suno)</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          ))}
          <div ref={chatBottomRef} />
        </div>

        <form onSubmit={handleSubmit} className="p-3 border-t border-notion-border dark:border-notion-darkBorder flex items-center gap-2 bg-notion-bg dark:bg-notion-darkBg">
          <input
            type="text"
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            placeholder="Type your doubt or question..."
            disabled={loading}
            className="flex-1 rounded-md border border-notion-border dark:border-notion-darkBorder bg-notion-callout/50 dark:bg-notion-darkCallout px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40"
          />
          <button
            type="submit"
            disabled={loading}
            className="px-4 py-2 rounded-md bg-notion-text dark:bg-white text-white dark:text-notion-darkBg text-xs font-semibold hover:opacity-90 flex items-center gap-1.5"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
