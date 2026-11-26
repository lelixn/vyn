import { RateLimiterMemory } from "rate-limiter-flexible";

const limiters = {
  api: new RateLimiterMemory({ points: 240, duration: 60 }),
  write: new RateLimiterMemory({ points: 40, duration: 60 }),
  upload: new RateLimiterMemory({ points: 12, duration: 60 }),
  publish: new RateLimiterMemory({ points: 3, duration: 600 }),
  auth: new RateLimiterMemory({ points: 10, duration: 60 }),
  resend: new RateLimiterMemory({ points: 3, duration: 600 }),
};

export type LimiterName = keyof typeof limiters;

export async function consumeLimit(key: string, limiter: LimiterName = "api") {
  try {
    const result = await limiters[limiter].consume(key, 1);
    return { allowed: true as const, remaining: result.remainingPoints, resetSeconds: result.msBeforeNext / 1000 };
  } catch {
    const result = await limiters[limiter].get(key).catch(() => null);
    return { allowed: false as const, remaining: result?.remainingPoints ?? 0, resetSeconds: (result?.msBeforeNext ?? 60_000) / 1000 };
  }
}
