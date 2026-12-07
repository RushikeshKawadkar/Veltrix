import { useEffect, useRef, useState } from 'react';
import { Mic, Square } from 'lucide-react';

export function VoiceInput({
  disabled = false,
  onTranscriptCommit,
  onInterimChange,
  onError,
}) {
  const [isRecording, setIsRecording] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const recognitionRef = useRef(null);
  const timerRef = useRef(null);

  const SpeechRecognitionCtor =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  function stopRecording() {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setIsRecording(false);
    setElapsedSec(0);
    onInterimChange?.('');
  }

  function startRecording() {
    onError?.('');
    if (!SpeechRecognitionCtor) {
      onError?.(
        'Voice input is not supported in this browser. Use Chrome, Edge, or Safari for speech-to-text.'
      );
      return;
    }

    try {
      const recognition = new SpeechRecognitionCtor();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = navigator.language || 'en-US';

      recognition.onresult = (event) => {
        let finalChunk = '';
        let interimChunk = '';

        for (let i = event.resultIndex; i < event.results.length; i += 1) {
          const result = event.results[i];
          const text = result?.[0]?.transcript || '';
          if (result.isFinal) {
            finalChunk += text;
          } else {
            interimChunk += text;
          }
        }

        if (finalChunk.trim()) {
          onTranscriptCommit?.(finalChunk.trim());
        }
        onInterimChange?.(interimChunk.trim());
      };

      recognition.onerror = (event) => {
        const code = event?.error;
        if (code === 'not-allowed' || code === 'service-not-allowed') {
          onError?.(
            'Microphone permission denied. Enable microphone access in browser settings to use voice input.'
          );
        } else if (code === 'audio-capture') {
          onError?.('No microphone detected on this device.');
        } else if (code === 'no-speech') {
          onError?.('No speech detected. Try speaking closer to your microphone.');
        } else if (code !== 'aborted') {
          onError?.(`Voice recognition error: ${code || 'unknown'}.`);
        }
        stopRecording();
      };

      recognition.onend = () => {
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setIsRecording(false);
        setElapsedSec(0);
        onInterimChange?.('');
      };

      recognitionRef.current = recognition;
      recognition.start();
      setIsRecording(true);
      setElapsedSec(0);
      timerRef.current = setInterval(() => {
        setElapsedSec((prev) => prev + 1);
      }, 1000);
    } catch (err) {
      onError?.(err?.message || 'Failed to start voice input.');
      stopRecording();
    }
  }

  function formatTimer(sec) {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${mins}:${String(rem).padStart(2, '0')}`;
  }

  return (
    <button
      type="button"
      onClick={isRecording ? stopRecording : startRecording}
      disabled={disabled}
      aria-pressed={isRecording}
      aria-label={isRecording ? 'Stop voice recording' : 'Start voice input'}
      title={
        isRecording
          ? 'Stop voice input'
          : SpeechRecognitionCtor
          ? 'Voice input (Speech-to-Text)'
          : 'Voice input unsupported in this browser'
      }
      className={`inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
        isRecording
          ? 'border-[var(--veltrix-text)] bg-[var(--veltrix-btn-bg)] text-[var(--veltrix-btn-text)]'
          : 'border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] text-[var(--veltrix-text-secondary)] hover:border-[var(--veltrix-border-strong)] hover:text-[var(--veltrix-text)]'
      }`}
    >
      {isRecording ? (
        <>
          <span className="h-2 w-2 rounded-full bg-current animate-pulse" />
          <Square className="h-3 w-3 fill-current" />
          <span className="font-mono text-[11px]">{formatTimer(elapsedSec)}</span>
        </>
      ) : (
        <Mic className="h-3.5 w-3.5" />
      )}
    </button>
  );
}
