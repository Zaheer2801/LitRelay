import { QUEUE_MAX_CONCURRENT, REQUEST_TIMEOUT_MS } from '../config/constants.js';

/**
 * Races a promise against a timeout, cleaning up the timer on either outcome.
 * @template T
 * @param {Promise<T>} promise
 * @param {number} ms
 * @returns {Promise<T>}
 */
async function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise((_, reject) => {
    timer = setTimeout(
      () => reject(Object.assign(new Error(`Request timed out after ${ms}ms`), { status: 408 })),
      ms
    );
  });
  try {
    const result = await Promise.race([promise, timeout]);
    clearTimeout(timer);
    return result;
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

/**
 * Concurrency-limiting request queue.
 * At most QUEUE_MAX_CONCURRENT requests run simultaneously; excess requests
 * wait in an in-memory queue until a slot opens.
 */
export class RequestQueue {
  constructor() {
    /** @type {Array<{resolve:Function,reject:Function}>} */
    this._queue = [];
    /** Number of requests currently executing. */
    this.activeCount = 0;
  }

  /**
   * Enqueues a request function, waiting for a concurrency slot if needed.
   * Applies REQUEST_TIMEOUT_MS hard timeout to each execution.
   * @param {() => Promise<any>} requestFn - Zero-argument factory returning the request promise.
   * @returns {Promise<any>} Resolves with the request result or rejects with a structured error.
   */
  async enqueue(requestFn) {
    if (this.activeCount >= QUEUE_MAX_CONCURRENT) {
      // Park until a slot opens or clearQueue() rejects us
      await new Promise((resolve, reject) => {
        this._queue.push({ resolve, reject });
      });
    }

    this.activeCount++;

    try {
      return await withTimeout(requestFn(), REQUEST_TIMEOUT_MS);
    } finally {
      this.activeCount--;
      // Release the next waiting caller, if any
      if (this._queue.length > 0) {
        const { resolve } = this._queue.shift();
        resolve();
      }
    }
  }

  /**
   * Returns the number of requests currently waiting for a concurrency slot.
   * @returns {number}
   */
  getQueueLength() {
    return this._queue.length;
  }

  /**
   * Cancels all pending (waiting) requests by rejecting their wait promises.
   * Does not affect requests already executing.
   */
  clearQueue() {
    const waiting = this._queue.splice(0);
    for (const { reject } of waiting) {
      reject(new Error('Queue cleared'));
    }
  }
}
