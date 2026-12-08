# VELTRIX

**Intelligence Without Limits.**

VELTRIX is a full-stack, multi-model AI chat platform with a minimal black-and-white interface (with Dark and Light theme support), real-time SSE streaming across seven AI providers, connection diagnostics, and multi-file & image intelligence.

---

## Features

- **7 AI Provider Integrations** (modular backend adapters using official SDKs, provider-wise model selection, one model active per turn):
  - **Google Gemini** (`@google/genai`) — `gemini-2.5-flash`, `gemini-2.5-pro`, `gemini-2.0-flash`
  - **OpenAI GPT** (`openai`) — `gpt-4o`, `gpt-4o-mini`, `gpt-4.1`, `gpt-4.1-mini`, `o4-mini`, `o3-mini`
  - **Anthropic Claude** (`@anthropic-ai/sdk`) — `claude-sonnet-4-5-20250929`, `claude-3-7-sonnet-latest`, `claude-3-5-haiku-latest`, `claude-opus-4-1-20250805`
  - **DeepSeek** (`openai` SDK) — `deepseek-chat`, `deepseek-reasoner` (with collapsible reasoning trace)
  - **xAI Grok** (`openai` SDK) — `grok-3`, `grok-3-mini`, `grok-2-vision-1212`
  - **Perplexity** (`openai` SDK) — `sonar`, `sonar-pro`, `sonar-reasoning-pro` (with live search citations)
  - **Moonshot AI (Kimi)** (`openai` SDK) — `kimi-k2-0711-preview`, `moonshot-v1-8k`, `moonshot-v1-32k`, `moonshot-v1-128k`, `moonshot-v1-8k-vision-preview`
- **Provider Status & Connection Testing**: Displays live `Connected` / `Not Configured` status in the navigation bar, model selector, and Settings, with per-provider and bulk **Test Connection** checks (`POST /api/models/:providerId/test`).
- **Real-Time SSE Streaming & Controls**: Token-by-token streaming via `POST /api/chat/stream`, stop generation (`AbortController`), regenerate response, edit user messages, and copy responses or syntax-highlighted code blocks.
- **File & Image Intelligence**: Attach up to 10 files at once via file picker, image picker, folder upload, clipboard paste, or drag-and-drop (including directories). Supports **Images** (`JPG`, `PNG`, `WEBP`, `GIF`), **PDF** (`pdf-parse`), **Spreadsheets** (`CSV`, `TSV`, `XLSX`, `XLS`), **Word** (`DOCX`), and **Text/Code/Markdown/JSON** files.
- **Complete Chat Workspace**: Grouped chat history, search chats, rename conversations, pin/delete chats, projects, dark & light themes, MongoDB persistence with Local Browser Storage fallback, and Login/Signup views.

---

## Provider Setup Instructions

All API keys are kept strictly on the backend in `server/.env` and are never exposed to frontend code. Providers without a key display **Not Configured** with setup instructions and do not block the rest of the application.

1. Copy `server/.env.example` to `server/.env`:

   ```powershell
   Copy-Item server\.env.example server\.env
   ```

2. Add API keys for any providers you want to enable in `server/.env`:

| Provider | Environment Variable | Default Model (`*_MODEL`) | API Key Portal |
| :--- | :--- | :--- | :--- |
| **Google Gemini** | `GEMINI_API_KEY` | `gemini-2.5-flash` | [Google AI Studio](https://aistudio.google.com/apikey) |
| **OpenAI GPT** | `OPENAI_API_KEY` | `gpt-4o` | [OpenAI Platform](https://platform.openai.com/api-keys) |
| **Anthropic Claude** | `ANTHROPIC_API_KEY` | `claude-sonnet-4-5-20250929` | [Anthropic Console](https://console.anthropic.com/) |
| **DeepSeek** | `DEEPSEEK_API_KEY` | `deepseek-chat` | [DeepSeek Platform](https://platform.deepseek.com/) |
| **xAI Grok** | `XAI_API_KEY` | `grok-3` | [xAI Console](https://console.x.ai/) |
| **Perplexity** | `PERPLEXITY_API_KEY` | `sonar` | [Perplexity Settings](https://www.perplexity.ai/settings/api) |
| **Moonshot AI (Kimi)** | `MOONSHOT_API_KEY` | `moonshot-v1-32k` | [Moonshot Platform](https://platform.moonshot.ai/) |

3. Optional overrides in `server/.env`:
   - Set `GEMINI_MODEL`, `OPENAI_MODEL`, `ANTHROPIC_MODEL`, `DEEPSEEK_MODEL`, `XAI_MODEL`, `PERPLEXITY_MODEL`, or `MOONSHOT_MODEL` to change backend default models.
   - Set `MOONSHOT_BASE_URL` (defaults to `https://api.moonshot.ai/v1`) if using a regional Moonshot endpoint (e.g., `https://api.moonshot.cn/v1`).
   - Set `MONGODB_URI` for MongoDB chat persistence (optional; falls back to browser Local Storage automatically).

4. Restart the server after editing `server/.env`, then open **Settings** in the VELTRIX UI and click **Test** (or **Test All Connections**) to verify each provider against its live API.

---

## Local Setup & Run Commands

1. Install dependencies from the project root (`Veltrix/`):

```bash
npm run install:all
```

2. Create `server/.env` from `server/.env.example` and add your desired provider keys:

```powershell
Copy-Item server\.env.example server\.env
```

3. Start both backend (`http://localhost:5000`) and frontend (`http://localhost:5173`):

```bash
npm run dev
```

Or run them separately:

```bash
npm run dev:server
npm run dev:client
```

4. Production build and start:

```bash
npm run build
npm start
```
