// @ts-ignore -- .open-next/worker.js is generated after Next's type-check step.
import { default as handler } from "./.open-next/worker.js";

type ScheduledController = { cron: string; scheduledTime: number };
type ExecutionContext = { waitUntil(promise: Promise<unknown>): void };

export default {
  fetch: handler.fetch,
  async scheduled(
    _controller: ScheduledController,
    env: { NEXT_PUBLIC_SITE_URL?: string; CRON_SECRET?: string },
    ctx: ExecutionContext,
  ) {
    const url = new URL(
      "/api/cron/release-expired-stock",
      env.NEXT_PUBLIC_SITE_URL || "https://qd-service.app",
    );
    ctx.waitUntil(
      fetch(url.toString(), {
        method: "GET",
        headers: env.CRON_SECRET
          ? { Authorization: `Bearer ${env.CRON_SECRET}` }
          : {},
      }),
    );
  },
};
