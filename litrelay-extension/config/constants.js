/** Provider call priority order — first available key wins. */
export const PROVIDERS_ORDER = ['gemini', 'groq', 'cerebras', 'openrouter', 'github', 'huggingface'];

/** Number of consecutive failures before a provider's circuit opens. */
export const CIRCUIT_BREAKER_THRESHOLD = 3;

/** How long (ms) a tripped circuit stays open before auto-closing. */
export const CIRCUIT_BREAKER_TIMEOUT_MS = 300000;

/** Per-request hard timeout in milliseconds. */
export const REQUEST_TIMEOUT_MS = 25000;

/** Maximum simultaneous in-flight requests across all providers. */
export const QUEUE_MAX_CONCURRENT = 3;

/** Maximum number of cache entries before oldest is evicted. */
export const CACHE_MAX_ENTRIES = 100;

/** Cache entry time-to-live in milliseconds (24 hours). */
export const CACHE_TTL_MS = 86400000;

/** Pause between failover attempts after a rate-limit error. */
export const RETRY_DELAY_MS = 2000;

/**
 * Approximate free-tier daily request limits per provider.
 * @type {Record<string, number>}
 */
export const PROVIDER_DAILY_LIMITS = {
  gemini: 1500,
  groq: 500,
  cerebras: 1700,
  openrouter: 200,
  github: 150,
  huggingface: 2000
};
