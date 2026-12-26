import { callLlm } from './provider.js';

export interface ModerationVerdict {
  allowed: boolean;
  reason: string;
  source: 'local-filter' | 'ai-moderation' | 'clean';
}

const ABUSIVE_PATTERNS: Array<{ re: RegExp; reason: string }> = [
  { re: /\b(idiot|moron|stupid|dumbass|loser|scumbag|trash|pathetic|clown)\b/i, reason: 'Insulting or abusive language' },
  { re: /\b(f[*_@u]?c+k\w*|shit\w*|bullshit|b[*_1i]tch|bastard|asshole|dick|cunt|whore|slut)\b/i, reason: 'Profanity is not allowed in fan chat' },
  { re: /\b(kill yourself|kys|die|murder|stab|shoot you|bomb|rape)\b/i, reason: 'Violent threat or self-harm language' },
  { re: /\b(madarchod|behenchod|bhosdike|chutiya|gandu|harami|randi|mc|bc)\b/i, reason: 'Abusive slang is blocked' },
  { re: /\b(nigger|faggot|retard|spic|kike|chink)\b/i, reason: 'Hate speech is strictly prohibited' },
  { re: /(go back to|hate all)\s+(your|those|them)/i, reason: 'Hateful or discriminatory content' },
  { re: /(free bitcoin|whatsapp me|t\.me\/|bit\.ly\/|guaranteed profit|match fixing tip)/i, reason: 'Spam or scam solicitation' },
];

function normalizeForModeration(input: string): string {
  return input
    .toLowerCase()
    .replace(/[@4]/g, 'a')
    .replace(/[3]/g, 'e')
    .replace(/[1!|]/g, 'i')
    .replace(/[0]/g, 'o')
    .replace(/[$5]/g, 's')
    .replace(/[\s._-]+/g, ' ')
    .trim();
}

export function localModerationCheck(text: string): ModerationVerdict | null {
  const raw = text.trim();
  const normalized = normalizeForModeration(raw);
  const deobfuscated = raw
    .toLowerCase()
    .replace(/([a-z])[*_.\-]+([a-z])/g, '$1$2');

  for (const rule of ABUSIVE_PATTERNS) {
    if (rule.re.test(raw) || rule.re.test(normalized) || rule.re.test(deobfuscated)) {
      return { allowed: false, reason: rule.reason, source: 'local-filter' };
    }
  }

  // Excessive repeated-character spam
  if (/(.)\1{9,}/.test(raw)) {
    return { allowed: false, reason: 'Spam message detected', source: 'local-filter' };
  }

  return null;
}

export async function moderateChatMessage(text: string): Promise<ModerationVerdict> {
  // Fast deterministic pre-filter
  const localHit = localModerationCheck(text);
  if (localHit) return localHit;

  // Escalate to LLM moderation classifier when configured
  const llmRaw = await callLlm({
    system:
      'You are a cricket fan chat moderator. Classify whether the message is safe for a sports chat. Allow enthusiastic banter like "what a shot!", "robbed!", "come on Mumbai!". Block abuse, profanity, slurs, harassment, threats, hate speech, or spam. Return STRICT JSON: {"allowed": true|false, "reason": "short reason"}.',
    user: JSON.stringify({ message: text }),
    maxTokens: 60,
    temperature: 0,
    timeoutMs: 2500,
    jsonMode: true,
  });

  if (llmRaw) {
    try {
      const parsed = JSON.parse(llmRaw) as { allowed?: boolean; reason?: string };
      if (typeof parsed.allowed === 'boolean') {
        return {
          allowed: parsed.allowed,
          reason: parsed.reason || (parsed.allowed ? 'ok' : 'Flagged by AI moderation'),
          source: 'ai-moderation',
        };
      }
    } catch {
      // ignore malformed JSON, fall through to clean
    }
  }

  return { allowed: true, reason: 'ok', source: 'clean' };
}
