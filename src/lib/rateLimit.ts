interface RateEntry {
  timestamps: number[];
}

const DEFAULT_MAX_ATTEMPTS = 10;
const DEFAULT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes
const DEFAULT_MAX_KEYS = 5_000;

export class SlidingWindowRateLimiter {
  private store = new Map<string, RateEntry>();
  private readonly maxAttempts: number;
  private readonly windowMs: number;
  private readonly maxKeys: number;

  constructor(
    maxAttempts = DEFAULT_MAX_ATTEMPTS,
    windowMs = DEFAULT_WINDOW_MS,
    maxKeys = DEFAULT_MAX_KEYS
  ) {
    this.maxAttempts = maxAttempts;
    this.windowMs = windowMs;
    this.maxKeys = maxKeys;
  }

  private prune(now: number): void {
    if (this.store.size <= this.maxKeys) return;
    const cutoff = now - this.windowMs;
    for (const [k, entry] of this.store) {
      const recent = entry.timestamps.filter((t) => t > cutoff);
      if (recent.length === 0) {
        this.store.delete(k);
      } else {
        entry.timestamps = recent;
      }
    }
    // If still above capacity after pruning expired entries, evict oldest keys
    while (this.store.size > this.maxKeys) {
      const firstKey = this.store.keys().next().value;
      if (firstKey === undefined) break;
      this.store.delete(firstKey);
    }
  }

  check(key: string, now = Date.now()): {
    allowed: boolean;
    remaining: number;
    retryAfterSeconds: number;
  } {
    const cutoff = now - this.windowMs;
    const entry = this.store.get(key);
    const recent = entry ? entry.timestamps.filter((t) => t > cutoff) : [];

    if (recent.length === 0 && entry) {
      this.store.delete(key);
    } else if (recent.length >= this.maxAttempts) {
      const oldest = recent[0];
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil((oldest + this.windowMs - now) / 1000)
      );
      this.store.set(key, { timestamps: recent });
      return { allowed: false, remaining: 0, retryAfterSeconds };
    }

    return {
      allowed: true,
      remaining: this.maxAttempts - recent.length,
      retryAfterSeconds: 0,
    };
  }

  recordFailure(key: string, now = Date.now()): void {
    const cutoff = now - this.windowMs;
    const entry = this.store.get(key);
    const recent = entry ? entry.timestamps.filter((t) => t > cutoff) : [];
    recent.push(now);
    this.store.set(key, { timestamps: recent });
    this.prune(now);
  }

  reset(key: string): void {
    this.store.delete(key);
  }

  get size(): number {
    return this.store.size;
  }
}

export const loginRateLimiter = new SlidingWindowRateLimiter();
