import { CACHE_MAX_ENTRIES, CACHE_TTL_MS } from '../config/constants.js';

const STORAGE_KEY = 'litrelay_cache';

/**
 * Persistent LRU-style response cache backed by chrome.storage.local.
 * Entries expire after CACHE_TTL_MS and the oldest entry is evicted when
 * the store exceeds CACHE_MAX_ENTRIES.
 */
export class ResponseCache {
  constructor() {
    /** @type {Record<string, {value:any, createdAt:number, expiresAt:number}>} */
    this._cache = {};
    // _ready resolves once the cache is hydrated from storage.
    this._ready = this._init();
  }

  /** @returns {Promise<void>} */
  async _init() {
    const result = await chrome.storage.local.get(STORAGE_KEY);
    this._cache = result[STORAGE_KEY] || {};
  }

  /** @returns {Promise<void>} */
  async _persist() {
    await chrome.storage.local.set({ [STORAGE_KEY]: this._cache });
  }

  /**
   * Derives a stable cache key from the three dimensions of a request.
   * Uses btoa encoding — safe for ASCII inputs (typical URLs + English prompts).
   * @param {string} paperUrl
   * @param {string} task
   * @param {string} scope
   * @returns {string}
   */
  buildKey(paperUrl, task, scope) {
    try {
      return btoa((paperUrl || '') + (task || '') + ((scope || '').slice(0, 50)));
    } catch {
      // Fallback for URLs containing non-Latin1 characters
      return btoa(
        encodeURIComponent((paperUrl || '') + (task || '') + ((scope || '').slice(0, 50)))
          .slice(0, 200)
      );
    }
  }

  /**
   * Retrieves a cached value. Returns null on cache miss or if the entry has expired.
   * @param {string} key
   * @returns {Promise<any|null>}
   */
  async get(key) {
    await this._ready;
    const entry = this._cache[key];
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      delete this._cache[key];
      await this._persist();
      return null;
    }
    return entry.value;
  }

  /**
   * Stores a value under key. Evicts the oldest entry when at capacity.
   * @param {string} key
   * @param {any} value
   * @returns {Promise<void>}
   */
  async set(key, value) {
    await this._ready;

    const existingKeys = Object.keys(this._cache);
    if (existingKeys.length >= CACHE_MAX_ENTRIES) {
      const oldest = existingKeys.sort(
        (a, b) => this._cache[a].createdAt - this._cache[b].createdAt
      )[0];
      delete this._cache[oldest];
    }

    const now = Date.now();
    this._cache[key] = { value, createdAt: now, expiresAt: now + CACHE_TTL_MS };
    await this._persist();
  }

  /**
   * Removes a single cache entry.
   * @param {string} key
   * @returns {Promise<void>}
   */
  async invalidate(key) {
    await this._ready;
    delete this._cache[key];
    await this._persist();
  }

  /**
   * Clears the entire cache from memory and storage.
   * @returns {Promise<void>}
   */
  async clear() {
    await this._ready;
    this._cache = {};
    await chrome.storage.local.remove(STORAGE_KEY);
  }
}
