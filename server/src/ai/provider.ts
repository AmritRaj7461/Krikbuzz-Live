import { config } from '../config.js';

export interface LlmOptions {
  system: string;
  user: string;
  maxTokens?: number;
  temperature?: number;
  timeoutMs?: number;
  jsonMode?: boolean;
}

export function hasExternalLlm(): boolean {
  return Boolean(
    config.geminiApiKey || (config.openaiCompatApiKey && config.openaiCompatBaseUrl),
  );
}

/**
 * Unified lightweight LLM caller (Gemini Flash primary, OpenAI-compat fallback).
 * Returns null cleanly if no API key is configured or on timeout/error so callers
 * can fall back to their strictly grounded deterministic engines.
 */
export async function callLlm(opts: LlmOptions): Promise<string | null> {
  const timeoutMs = opts.timeoutMs ?? 4500;
  const maxTokens = opts.maxTokens ?? 180;
  const temperature = opts.temperature ?? 0.2;

  if (config.geminiApiKey) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(config.geminiModel)}:generateContent?key=${encodeURIComponent(config.geminiApiKey)}`;
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: opts.system }] },
          contents: [{ role: 'user', parts: [{ text: opts.user }] }],
          generationConfig: {
            maxOutputTokens: maxTokens,
            temperature,
            ...(config.geminiModel.startsWith('gemini-2.5')
              ? { thinkingConfig: { thinkingBudget: 0 } }
              : {}),
            ...(opts.jsonMode ? { responseMimeType: 'application/json' } : {}),
          },
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const text = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
      if (text) return text;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  if (config.openaiCompatApiKey && config.openaiCompatBaseUrl) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const endpoint = `${config.openaiCompatBaseUrl.replace(/\/$/, '')}/chat/completions`;
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${config.openaiCompatApiKey}`,
        },
        signal: controller.signal,
        body: JSON.stringify({
          model: config.openaiCompatModel || 'llama-3.1-8b-instant',
          messages: [
            { role: 'system', content: opts.system },
            { role: 'user', content: opts.user },
          ],
          max_tokens: maxTokens,
          temperature,
          ...(opts.jsonMode ? { response_format: { type: 'json_object' } } : {}),
        }),
      });
      if (!res.ok) return null;
      const data = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const text = data.choices?.[0]?.message?.content?.trim();
      if (text) return text;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  }

  return null;
}
