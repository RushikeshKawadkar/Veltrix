import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Download,
  Image as ImageIcon,
  Loader2,
  MessageSquare,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { fetchImageProviders, generateImageRemote } from '../services/api';
import { loadGeneratedImages, saveGeneratedImages } from '../services/storage';

export function ImagesView({ conversations, onOpenChat }) {
  const [imageProviders, setImageProviders] = useState([]);
  const [selectedProvider, setSelectedProvider] = useState('openai');
  const [size, setSize] = useState('1024x1024');
  const [prompt, setPrompt] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);
  const [error, setError] = useState('');
  const [generatedImages, setGeneratedImages] = useState(() => loadGeneratedImages());

  useEffect(() => {
    fetchImageProviders()
      .then((data) => {
        const list = Array.isArray(data?.providers) ? data.providers : [];
        setImageProviders(list);
        const firstConfigured = list.find((p) => p.configured);
        if (firstConfigured) setSelectedProvider(firstConfigured.id);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    saveGeneratedImages(generatedImages);
  }, [generatedImages]);

  const chatImages = useMemo(() => {
    const items = [];
    for (const conv of conversations) {
      for (const msg of conv.messages || []) {
        const atts = Array.isArray(msg.attachments) ? msg.attachments : [];
        for (const att of atts) {
          if (att.kind === 'image' && att.dataUrl) {
            items.push({
              id: `${msg.id}-${att.id || att.name}`,
              dataUrl: att.dataUrl,
              name: att.name || 'Uploaded image',
              chatId: conv.id,
              chatTitle: conv.title,
              createdAt: msg.createdAt,
              source: 'chat',
            });
          }
        }
        if (msg.image?.dataUrl) {
          items.push({
            id: `${msg.id}-legacy`,
            dataUrl: msg.image.dataUrl,
            name: msg.image.name || 'Uploaded image',
            chatId: conv.id,
            chatTitle: conv.title,
            createdAt: msg.createdAt,
            source: 'chat',
          });
        }
      }
    }
    return items;
  }, [conversations]);

  const activeProviderObj = imageProviders.find((p) => p.id === selectedProvider);

  async function handleGenerate(e) {
    e.preventDefault();
    if (!prompt.trim() || isGenerating) return;
    setError('');
    setIsGenerating(true);
    try {
      const res = await generateImageRemote({
        provider: selectedProvider,
        prompt: prompt.trim(),
        size,
      });
      if (res?.image) {
        setGeneratedImages((prev) => [res.image, ...prev]);
        setPrompt('');
      }
    } catch (err) {
      setError(err.message || 'Image generation failed.');
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <main className="flex-1 overflow-y-auto bg-[var(--veltrix-bg)] px-4 py-6 sm:px-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <div>
          <h1 className="font-heading text-2xl font-semibold text-[var(--veltrix-text)]">
            Images
          </h1>
          <p className="mt-1 text-xs text-[var(--veltrix-text-secondary)]">
            Generate images with supported AI providers and browse visual assets from your workspace.
          </p>
        </div>

        {/* Image Generation Studio */}
        <section className="rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Sparkles className="h-4 w-4 text-[var(--veltrix-text)]" />
              <h2 className="font-heading text-sm font-semibold text-[var(--veltrix-text)]">
                Image Generation
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedProvider}
                onChange={(e) => setSelectedProvider(e.target.value)}
                className="rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-1.5 text-xs text-[var(--veltrix-text)] focus:outline-none"
                aria-label="Image generation provider"
              >
                {(imageProviders.length > 0
                  ? imageProviders
                  : [
                      { id: 'openai', name: 'OpenAI', model: 'dall-e-3', configured: false },
                      { id: 'gemini', name: 'Google Gemini', model: 'imagen-3.0-generate-002', configured: false },
                      { id: 'grok', name: 'xAI Grok', model: 'grok-2-image', configured: false },
                    ]
                ).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.model}) {p.configured ? '· Ready' : '· Missing Key'}
                  </option>
                ))}
              </select>

              <select
                value={size}
                onChange={(e) => setSize(e.target.value)}
                className="rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-1.5 text-xs text-[var(--veltrix-text)] focus:outline-none"
                aria-label="Image size"
              >
                <option value="1024x1024">1:1 (1024×1024)</option>
                <option value="1792x1024">16:9 (1792×1024)</option>
                <option value="1024x1792">9:16 (1024×1792)</option>
              </select>
            </div>
          </div>

          {activeProviderObj && !activeProviderObj.configured && (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] p-3 text-xs text-[var(--veltrix-text-secondary)]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--veltrix-text)]" />
              <span>
                {activeProviderObj.name} image generation requires{' '}
                <code className="font-mono text-[var(--veltrix-text)]">{activeProviderObj.envKey}</code> in{' '}
                <code className="font-mono text-[var(--veltrix-text)]">server/.env</code>.
              </span>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] p-3 text-xs text-[var(--veltrix-text)]">
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleGenerate} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe the image you want VELTRIX to generate…"
              className="flex-1 rounded-xl border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-3.5 py-2.5 text-sm text-[var(--veltrix-text)] placeholder-[var(--veltrix-text-secondary)] focus:border-[var(--veltrix-border-strong)] focus:outline-none"
            />
            <button
              type="submit"
              disabled={!prompt.trim() || isGenerating}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--veltrix-btn-bg)] px-5 py-2.5 text-xs font-medium text-[var(--veltrix-btn-text)] transition-colors hover:bg-[var(--veltrix-btn-hover)] cursor-pointer disabled:opacity-50"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>Generating…</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Generate</span>
                </>
              )}
            </button>
          </form>
        </section>

        {/* Generated Images */}
        {generatedImages.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-heading text-xs font-semibold uppercase tracking-wider text-[var(--veltrix-text-secondary)]">
              Generated Images ({generatedImages.length})
            </h2>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {generatedImages.map((img) => (
                <div
                  key={img.id}
                  className="overflow-hidden rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)]"
                >
                  <div className="aspect-square bg-[var(--veltrix-bg)]">
                    <img
                      src={img.dataUrl}
                      alt={img.prompt}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="p-3 space-y-2">
                    <p className="line-clamp-2 text-xs text-[var(--veltrix-text)]">{img.prompt}</p>
                    <div className="flex items-center justify-between text-[11px] text-[var(--veltrix-text-secondary)]">
                      <span>{img.providerLabel} · {img.model}</span>
                      <div className="flex items-center gap-1">
                        <a
                          href={img.dataUrl}
                          download={`veltrix-${img.id.slice(0, 8)}.png`}
                          className="rounded p-1 hover:bg-[var(--veltrix-border)] hover:text-[var(--veltrix-text)]"
                          title="Download image"
                        >
                          <Download className="h-3.5 w-3.5" />
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            setGeneratedImages((prev) => prev.filter((item) => item.id !== img.id))
                          }
                          className="rounded p-1 hover:bg-[var(--veltrix-border)] hover:text-[var(--veltrix-text)] cursor-pointer"
                          title="Remove from gallery"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Uploaded Images from Conversations */}
        <section className="space-y-3">
          <h2 className="font-heading text-xs font-semibold uppercase tracking-wider text-[var(--veltrix-text-secondary)]">
            Conversation Images ({chatImages.length})
          </h2>

          {chatImages.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[var(--veltrix-border)] bg-[var(--veltrix-card)]/40 p-10 text-center">
              <ImageIcon className="mx-auto h-6 w-6 text-[var(--veltrix-text-secondary)]" />
              <p className="mt-2 text-xs text-[var(--veltrix-text-secondary)]">
                Images generated here or uploaded in conversations will appear in your gallery.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {chatImages.map((item) => (
                <div
                  key={item.id}
                  className="overflow-hidden rounded-2xl border border-[var(--veltrix-border)] bg-[var(--veltrix-card)]"
                >
                  <div className="aspect-square bg-[var(--veltrix-bg)]">
                    <img
                      src={item.dataUrl}
                      alt={item.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                  <div className="flex items-center justify-between gap-2 p-3">
                    <div className="min-w-0">
                      <div className="truncate text-xs font-medium text-[var(--veltrix-text)]">
                        {item.name}
                      </div>
                      <div className="truncate text-[11px] text-[var(--veltrix-text-secondary)]">
                        {item.chatTitle}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onOpenChat(item.chatId)}
                      className="inline-flex items-center gap-1 rounded-lg border border-[var(--veltrix-border)] bg-[var(--veltrix-bg)] px-2.5 py-1 text-[11px] text-[var(--veltrix-text)] hover:border-[var(--veltrix-border-strong)] cursor-pointer shrink-0"
                    >
                      <MessageSquare className="h-3 w-3" />
                      <span>Open</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
