import { useEffect, useRef, useState } from 'react';
import { ArrowDown } from 'lucide-react';
import { MessageBubble } from './MessageBubble';
import { WelcomeScreen } from './WelcomeScreen';

export function ChatArea({
  messages,
  streamingMessage,
  isGenerating,
  selectedProvider,
  activeProject,
  onSelectPrompt,
  onOpenImages,
  onOpenSettings,
  onRegenerateMessage,
  onEditMessage,
}) {
  const scrollContainerRef = useRef(null);
  const bottomRef = useRef(null);
  const [showScrollButton, setShowScrollButton] = useState(false);

  const hasMessages = (messages && messages.length > 0) || Boolean(streamingMessage);

  function scrollToBottom(behavior = 'smooth') {
    bottomRef.current?.scrollIntoView({ behavior });
  }

  useEffect(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom < 180 || isGenerating) {
      bottomRef.current?.scrollIntoView({ behavior: isGenerating ? 'auto' : 'smooth' });
    }
  }, [messages, streamingMessage?.content, streamingMessage?.reasoning, isGenerating]);

  function handleScroll() {
    const el = scrollContainerRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollButton(distanceFromBottom > 240);
  }

  return (
    <main
      ref={scrollContainerRef}
      onScroll={handleScroll}
      className="relative flex flex-1 flex-col overflow-y-auto bg-[var(--veltrix-bg)]"
    >
      {!hasMessages && !isGenerating ? (
        <WelcomeScreen
          selectedProvider={selectedProvider}
          activeProject={activeProject}
          onSelectPrompt={onSelectPrompt}
          onOpenImages={onOpenImages}
          onOpenSettings={onOpenSettings}
        />
      ) : (
        <div className="flex-1 py-4">
          {messages.map((msg) => (
            <MessageBubble
              key={msg.id}
              message={msg}
              isGenerating={isGenerating}
              onRegenerate={onRegenerateMessage}
              onEditMessage={onEditMessage}
            />
          ))}

          {streamingMessage && (
            <MessageBubble
              message={streamingMessage}
              isStreaming
              isGenerating={isGenerating}
            />
          )}

          <div ref={bottomRef} />
        </div>
      )}

      {showScrollButton && hasMessages && (
        <button
          type="button"
          onClick={() => scrollToBottom('smooth')}
          className="fixed bottom-32 right-6 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] text-[var(--veltrix-text)] shadow-lg transition-colors hover:border-[var(--veltrix-border-strong)] cursor-pointer"
          title="Scroll to latest message"
          aria-label="Scroll to bottom"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
      )}
    </main>
  );
}
