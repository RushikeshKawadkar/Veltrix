import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Load server/.env first, fallback to root .env if present
dotenv.config({ path: path.resolve(__dirname, '../.env') });
dotenv.config({ path: path.resolve(__dirname, '../../.env') });

export const env = {
  port: Number(process.env.PORT) || 5000,
  nodeEnv: process.env.NODE_ENV || 'development',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  mongoUri: process.env.MONGODB_URI?.trim() || '',
  keys: {
    gemini: process.env.GEMINI_API_KEY?.trim() || '',
    openai: process.env.OPENAI_API_KEY?.trim() || '',
    anthropic: process.env.ANTHROPIC_API_KEY?.trim() || '',
    deepseek: process.env.DEEPSEEK_API_KEY?.trim() || '',
    grok: process.env.XAI_API_KEY?.trim() || '',
    perplexity: process.env.PERPLEXITY_API_KEY?.trim() || '',
    kimi: process.env.MOONSHOT_API_KEY?.trim() || process.env.KIMI_API_KEY?.trim() || '',
  },
  models: {
    gemini: process.env.GEMINI_MODEL?.trim() || 'gemini-2.5-flash',
    openai: process.env.OPENAI_MODEL?.trim() || 'gpt-4o',
    anthropic: process.env.ANTHROPIC_MODEL?.trim() || 'claude-sonnet-4-5-20250929',
    deepseek: process.env.DEEPSEEK_MODEL?.trim() || 'deepseek-chat',
    grok: process.env.XAI_MODEL?.trim() || 'grok-3',
    perplexity: process.env.PERPLEXITY_MODEL?.trim() || 'sonar',
    kimi: process.env.MOONSHOT_MODEL?.trim() || process.env.KIMI_MODEL?.trim() || 'moonshot-v1-32k',
  },
  endpoints: {
    kimiBaseUrl:
      process.env.MOONSHOT_BASE_URL?.trim() ||
      process.env.KIMI_BASE_URL?.trim() ||
      'https://api.moonshot.ai/v1',
  },
};
