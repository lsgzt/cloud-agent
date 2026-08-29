import { createOpenAI } from '@ai-sdk/openai';

const apiKey = process.env.OPENROUTER_API_KEY;
const model = process.env.OPENROUTER_MODEL || 'z-ai/glm-5.2:free';

if (!apiKey) {
  console.warn('OPENROUTER_API_KEY is not set. Agent will not function.');
}

export const openrouter = createOpenAI({
  baseURL: 'https://openrouter.ai/api/v1',
  apiKey: apiKey || 'dummy-key',
  headers: {
    'HTTP-Referer': process.env.OPENROUTER_HTTP_REFERER || 'https://cloud-ai-coder.vercel.app',
    'X-Title': process.env.OPENROUTER_APP_TITLE || 'Cloud AI Coder',
  },
});

export function getModel() {
  return openrouter(model);
}

export function getModelName(): string {
  return model;
}
