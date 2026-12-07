# VELTRIX

**Intelligence Without Limits.**

VELTRIX is a full-stack, multi-model AI chat platform with a minimal black-and-white interface (with Dark and Light theme support), real-time SSE streaming across seven AI providers, and multi-file & image intelligence.

---

## Features

- **7 AI Provider Integrations** (provider-wise model selection, one model active per turn):
  - **OpenAI** — `gpt-4o`, `gpt-4o-mini`, `gpt-4.1`, `gpt-4.1-mini`, `o3-mini`
  - **Google Gemini** — `gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.0-flash`
  - **Anthropic Claude** — `claude-sonnet-4-5-20250929`, `claude-3-7-sonnet-latest`, `claude-3-5-haiku-latest`, `claude-opus-4-1-20250805`
  - **DeepSeek** — `deepseek-chat`, `deepseek-reasoner` (with collapsible reasoning trace)
  - **xAI Grok** — `grok-3`, `grok-3-mini`, `grok-2-vision-1212`
  - **Perplexity AI** — `sonar`, `sonar-pro`, `sonar-reasoning-pro`
  - **Moonshot AI (Kimi)** — `kimi-k2-0711-preview`, `moonshot-v1-8k`, `moonshot-v1-32k`, `moonshot-v1-128k`, `moonshot-v1-8k-vision-preview`
- **Real-Time SSE Streaming & Controls**: Token-by-token streaming via `POST /api/chat/stream`, stop generation (`AbortController`), regenerate response, edit user messages, and copy responses or syntax-highlighted code blocks.
- **File & Image Intelligence**: Attach up to 10 files at once via file picker, image picker, folder upload, clipboard paste, or drag-and-drop (including directories). Supports **Images** (`JPG`, `PNG`, `WEBP`, `GIF`), **PDF** (`pdf-parse`), **Spreadsheets** (`CSV`, `TSV`, `XLSX`, `XLS`), **Word** (`DOCX`), and **Text/Code/Markdown/JSON** files.
- **Complete Chat Workspace**: Grouped chat history, search chats, rename conversations, delete chats, dark & light themes, MongoDB persistence with Local Browser Storage fallback, and Login/Signup views.

---

## Local Setup & Run Commands

1. Install dependencies from the project root (`VELTRIX/`):

```bash
npm run install:all
```

2. Configure `server/.env` from `server/.env.example` and add your API keys (server-side only):

```powershell
Copy-Item server\.env.example server\.env
```

3. Start both backend (`http://localhost:5000`) and frontend (`http://localhost:5173`):

```bash
npm run dev
```

4. Production build:

```bash
npm run build
NODE_ENV=production npm start
```
