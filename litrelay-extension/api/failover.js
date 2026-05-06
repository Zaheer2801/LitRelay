import { PROVIDERS } from './providers.js';
import { RequestQueue } from './queue.js';
import { ResponseCache } from './cache.js';
import {
  CIRCUIT_BREAKER_THRESHOLD,
  CIRCUIT_BREAKER_TIMEOUT_MS,
  RETRY_DELAY_MS
} from '../config/constants.js';

// Module-level singletons shared across all smartCall invocations
const queue = new RequestQueue();
const cache = new ResponseCache();

// --- Circuit Breaker ----------------------------------------------------------

/**
 * Per-provider circuit breaker.
 * Opens after CIRCUIT_BREAKER_THRESHOLD consecutive failures; auto-closes after
 * CIRCUIT_BREAKER_TIMEOUT_MS.  A 401 opens permanently until the extension is
 * reloaded.
 */
export const circuitBreaker = {
  /** @type {Record<string,number>} Consecutive failure counts. */
  failures: {},
  /** @type {Record<string,number>} Timestamps (ms) until which each circuit stays open. */
  openUntil: {},

  /**
   * Returns true if the provider is currently circuit-broken.
   * Auto-resets the counter when the timeout window has passed.
   * @param {string} providerName
   * @returns {boolean}
   */
  isOpen(providerName) {
    const until = this.openUntil[providerName];
    if (!until) return false;
    if (Date.now() < until) return true;
    // Timeout expired — close the circuit and reset failure count
    this.failures[providerName] = 0;
    delete this.openUntil[providerName];
    return false;
  },

  /**
   * Increments the failure counter; opens the circuit if the threshold is reached.
   * @param {string} providerName
   */
  recordFailure(providerName) {
    this.failures[providerName] = (this.failures[providerName] || 0) + 1;
    if (this.failures[providerName] >= CIRCUIT_BREAKER_THRESHOLD) {
      this.openUntil[providerName] = Date.now() + CIRCUIT_BREAKER_TIMEOUT_MS;
    }
  },

  /**
   * Resets the failure counter and closes any open circuit for the provider.
   * @param {string} providerName
   */
  recordSuccess(providerName) {
    this.failures[providerName] = 0;
    delete this.openUntil[providerName];
  },

  /**
   * Permanently disables a provider (e.g. after a 401 invalid-key response).
   * Survives until the extension service worker is terminated.
   * @param {string} providerName
   */
  openPermanently(providerName) {
    this.openUntil[providerName] = Infinity;
  }
};

// --- Helpers ------------------------------------------------------------------

/**
 * Returns a Promise that resolves after ms milliseconds.
 * @param {number} ms
 * @returns {Promise<void>}
 */
export async function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

// --- Core routing logic -------------------------------------------------------

/**
 * Attempts to fulfil a prompt using the best available provider, with automatic
 * failover, circuit breaking, request queuing, and response caching.
 *
 * Resolution order:
 *   1. Cache hit → return immediately with fromCache: true
 *   2. Loop through PROVIDERS in priority order, skipping missing keys and
 *      open circuits, until one succeeds
 *   3. Throw ALL_EXHAUSTED if every provider fails or is unavailable
 *
 * @param {string} prompt - The user's current message / task.
 * @param {Object} memory - Live memory instance (mutated on success via appendExchange).
 * @param {Record<string,string|null>} keys - API keys keyed by provider name.
 * @returns {Promise<{result:string, source:string, fromCache:boolean}>}
 * @throws {{code:'ALL_EXHAUSTED', message:string}}
 */
export async function smartCall(prompt, memory, keys) {
  // 1. Cache lookup
  const cacheKey = cache.buildKey(
    memory.paperTitle || '',
    prompt.slice(0, 50),
    (memory.paperScope || '').slice(0, 50)
  );

  const cached = await cache.get(cacheKey);
  if (cached !== null) {
    return { result: cached, source: 'cache', fromCache: true };
  }

  // 2. Provider loop
  for (const provider of PROVIDERS) {
    // Skip providers with no key configured
    if (!keys[provider.name]) continue;

    // Skip providers whose circuit is currently open
    if (circuitBreaker.isOpen(provider.name)) continue;

    try {
      const result = await queue.enqueue(
        () => provider.callFn(prompt, memory, keys[provider.name])
      );

      // Success path
      memory.appendExchange(prompt, result, provider.name);
      await cache.set(cacheKey, result);
      circuitBreaker.recordSuccess(provider.name);
      return { result, source: provider.name, fromCache: false };

    } catch (err) {
      const status = err?.status;

      if (status === 429 || status === 503) {
        // Rate-limited or temporarily unavailable — trip the circuit and pause
        circuitBreaker.recordFailure(provider.name);
        await sleep(RETRY_DELAY_MS);

      } else if (status === 401) {
        // Invalid API key — permanently disable this provider
        circuitBreaker.openPermanently(provider.name);

      } else {
        // Unexpected error — log and move on
        console.error(`[LitRelay] Provider "${provider.name}" error:`, err);
      }
      // Fall through to next provider in all cases
    }
  }

  // 3. All providers exhausted
  throw {
    code: 'ALL_EXHAUSTED',
    message: 'All AI providers are currently unavailable. Please wait 60 seconds and try again.'
  };
}
