export function interstitialDue(options: {
  ready: boolean;
  actions: number;
  loadedAt: number;
  lastShown: number;
  now: number;
}): boolean {
  return options.ready && options.actions >= 3 &&
    options.now - options.loadedAt < 55 * 60_000 &&
    (options.lastShown === 0 || options.now - options.lastShown >= 5 * 60_000);
}

export async function reserveWithinDeadline(
  reserve: (signal: AbortSignal) => Promise<boolean>,
  controller: AbortController,
  report: (error: unknown) => void,
  timeoutMs = 400
): Promise<boolean> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<boolean>((resolve) => {
    timer = setTimeout(() => {
      controller.abort();
      resolve(false);
    }, timeoutMs);
  });
  const request = reserve(controller.signal).catch((error: unknown) => {
    if (!controller.signal.aborted) report(error);
    return false;
  });
  try {
    return await Promise.race([request, timeout]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
