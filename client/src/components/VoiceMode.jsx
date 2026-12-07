import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Mic,
  MicOff,
  Square,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { VeltrixLogo } from './VeltrixLogo';

function cleanMarkdownForSpeech(text) {
  return (text || '')
    .replace(/```[\s\S]*?```/g, ' Code block omitted. ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/[#>*_~-]+/g, ' ')
    .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

export function VoiceMode({
  isOpen,
  onClose,
  selectedProvider,
  onSendVoiceTurn,
}) {
  const [status, setStatus] = useState('idle'); // idle | listening | thinking | speaking
  const [transcript, setTranscript] = useState('');
  const [assistantReply, setAssistantReply] = useState('');
  const [error, setError] = useState('');
  const [mutedSpeech, setMutedSpeech] = useState(false);

  const recognitionRef = useRef(null);
  const activeRef = useRef(false);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  const stopSpeech = useCallback(() => {
    try {
      window.speechSynthesis?.cancel();
    } catch {
      // ignore
    }
  }, []);

  const stopRecognition = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
  }, []);

  const speakText = useCallback(
    (rawText) => {
      if (mutedSpeech || typeof window === 'undefined' || !window.speechSynthesis) {
        setStatus('idle');
        return;
      }
      stopSpeech();
      const spoken = cleanMarkdownForSpeech(rawText);
      if (!spoken) {
        setStatus('idle');
        return;
      }

      const utterance = new SpeechSynthesisUtterance(spoken.slice(0, 1500));
      utterance.rate = 1.02;
      utterance.onstart = () => {
        if (activeRef.current) setStatus('speaking');
      };
      utterance.onend = () => {
        if (activeRef.current) setStatus('idle');
      };
      utterance.onerror = () => {
        if (activeRef.current) setStatus('idle');
      };
      window.speechSynthesis.speak(utterance);
    },
    [mutedSpeech, stopSpeech]
  );

  const submitSpokenPrompt = useCallback(
    async (spokenText) => {
      const cleaned = spokenText.trim();
      if (!cleaned) {
        setStatus('idle');
        return;
      }
      setStatus('thinking');
      setError('');
      try {
        const reply = await onSendVoiceTurn(cleaned);
        if (!activeRef.current) return;
        setAssistantReply(reply || '');
        if (reply) {
          speakText(reply);
        } else {
          setStatus('idle');
        }
      } catch (err) {
        if (!activeRef.current) return;
        setError(err?.message || 'Unable to reach AI provider.');
        setStatus('idle');
      }
    },
    [onSendVoiceTurn, speakText]
  );

  const startListening = useCallback(() => {
    setError('');
    stopSpeech();

    if (!SpeechRecognitionCtor) {
      setError(
        'Live voice recognition is not supported in this browser. Try Chrome, Edge, or Safari.'
      );
      setStatus('idle');
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = navigator.language || 'en-US';

      let latestFinal = '';

      recognition.onresult = (event) => {
        let interim = '';
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const text = event.results[i]?.[0]?.transcript || '';
          if (event.results[i].isFinal) {
            latestFinal += ` ${text}`;
          } else {
            interim += text;
          }
        }
        setTranscript((latestFinal + ' ' + interim).trim());
      };

      recognition.onerror = (event) => {
        if (event?.error === 'not-allowed' || event?.error === 'service-not-allowed') {
          setError('Microphone permission denied. Allow microphone access in browser settings.');
        } else if (event?.error === 'audio-capture') {
          setError('No microphone device detected.');
        } else if (event?.error !== 'aborted' && event?.error !== 'no-speech') {
          setError(`Speech recognition error: ${event?.error}`);
        }
        setStatus('idle');
      };

      recognition.onend = () => {
        recognitionRef.current = null;
        if (!activeRef.current) return;
        if (latestFinal.trim()) {
          submitSpokenPrompt(latestFinal.trim());
        } else {
          setStatus((prev) => (prev === 'listening' ? 'idle' : prev));
        }
      };

      recognitionRef.current = recognition;
      setTranscript('');
      setStatus('listening');
      recognition.start();
    } catch (err) {
      setError(err?.message || 'Failed to start voice session.');
      setStatus('idle');
    }
  }, [SpeechRecognitionCtor, stopSpeech, submitSpokenPrompt]);

  useEffect(() => {
    if (!isOpen) return;
    activeRef.current = true;
    setAssistantReply('');
    setTranscript('');
    setError('');
    startListening();

    return () => {
      activeRef.current = false;
      stopRecognition();
      stopSpeech();
      setStatus('idle');
    };
  }, [isOpen, startListening, stopRecognition, stopSpeech]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[var(--veltrix-bg)] text-[var(--veltrix-text)]"
      role="dialog"
      aria-modal="true"
      aria-label="VELTRIX Voice Conversation Mode"
    >
      {/* Top Bar */}
      <header className="flex h-14 items-center justify-between border-b border-[var(--veltrix-border)] px-4 sm:px-6">
        <div className="flex items-center gap-3">
          <VeltrixLogo variant="wordmark" size="sm" framed />
          <span className="rounded-full border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-2.5 py-0.5 text-[11px] text-[var(--veltrix-text-secondary)]">
            Voice · {selectedProvider.name} ({selectedProvider.activeModel})
          </span>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1.5 rounded-full border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-3 py-1.5 text-xs font-medium text-[var(--veltrix-text)] hover:border-[var(--veltrix-border-strong)] cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
          <span>Exit Voice</span>
        </button>
      </header>

      {/* Center Visualizer */}
      <main className="flex flex-1 flex-col items-center justify-center px-6 py-8 text-center">
        <div className="relative flex h-44 w-44 items-center justify-center">
          <div
            className={`absolute inset-0 rounded-full border border-[var(--veltrix-border)] transition-transform duration-500 ${
              status === 'listening'
                ? 'scale-110 animate-pulse border-[var(--veltrix-text)]'
                : status === 'speaking'
                ? 'scale-105 animate-ping opacity-40 border-[var(--veltrix-text)]'
                : status === 'thinking'
                ? 'animate-spin border-t-[var(--veltrix-text)]'
                : ''
            }`}
          />
          <div className="flex h-32 w-32 items-center justify-center rounded-full border border-[var(--veltrix-border-strong)] bg-[var(--veltrix-card)] shadow-2xl">
            <VeltrixLogo variant="mark" size="xl" />
          </div>
        </div>

        <div className="mt-8 space-y-2 max-w-xl">
          <div className="font-heading text-lg font-semibold text-[var(--veltrix-text)]">
            {status === 'listening'
              ? 'Listening…'
              : status === 'thinking'
              ? `Thinking with ${selectedProvider.name}…`
              : status === 'speaking'
              ? 'Speaking response…'
              : 'Tap the microphone to speak'}
          </div>

          {transcript && (
            <p className="text-sm text-[var(--veltrix-text)]">
              &ldquo;{transcript}&rdquo;
            </p>
          )}

          {assistantReply && status !== 'listening' && (
            <p className="mt-3 line-clamp-4 text-xs leading-relaxed text-[var(--veltrix-text-secondary)]">
              {cleanMarkdownForSpeech(assistantReply)}
            </p>
          )}

          {error && (
            <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] px-4 py-2.5 text-xs text-[var(--veltrix-text)]">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </div>
      </main>

      {/* Bottom Controls */}
      <footer className="flex items-center justify-center gap-4 border-t border-[var(--veltrix-border)] px-6 py-6">
        <button
          type="button"
          onClick={() => {
            setMutedSpeech((m) => {
              if (!m) stopSpeech();
              return !m;
            });
          }}
          className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)] hover:border-[var(--veltrix-border-strong)] cursor-pointer"
          title={mutedSpeech ? 'Unmute AI voice' : 'Mute AI voice'}
          aria-label={mutedSpeech ? 'Unmute AI voice' : 'Mute AI voice'}
        >
          {mutedSpeech ? <VolumeX className="h-5 w-5" /> : <Volume2 className="h-5 w-5" />}
        </button>

        {status === 'listening' ? (
          <button
            type="button"
            onClick={stopRecognition}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--veltrix-btn-bg)] text-[var(--veltrix-btn-text)] hover:bg-[var(--veltrix-btn-hover)] cursor-pointer"
            title="Stop listening"
            aria-label="Stop listening"
          >
            <Square className="h-5 w-5 fill-current" />
          </button>
        ) : status === 'speaking' ? (
          <button
            type="button"
            onClick={() => {
              stopSpeech();
              startListening();
            }}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--veltrix-btn-bg)] text-[var(--veltrix-btn-text)] hover:bg-[var(--veltrix-btn-hover)] cursor-pointer"
            title="Interrupt and speak"
            aria-label="Interrupt and speak"
          >
            <Mic className="h-5 w-5" />
          </button>
        ) : (
          <button
            type="button"
            disabled={status === 'thinking'}
            onClick={startListening}
            className="flex h-14 w-14 items-center justify-center rounded-full bg-[var(--veltrix-btn-bg)] text-[var(--veltrix-btn-text)] hover:bg-[var(--veltrix-btn-hover)] cursor-pointer disabled:opacity-50"
            title="Start speaking"
            aria-label="Start speaking"
          >
            {SpeechRecognitionCtor ? <Mic className="h-5 w-5" /> : <MicOff className="h-5 w-5" />}
          </button>
        )}

        <button
          type="button"
          onClick={onClose}
          className="flex h-12 w-12 items-center justify-center rounded-full border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)] hover:border-[var(--veltrix-border-strong)] cursor-pointer"
          title="End voice session"
          aria-label="End voice session"
        >
          <X className="h-5 w-5" />
        </button>
      </footer>
    </div>
  );
}
