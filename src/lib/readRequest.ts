// Use only for reads. A timeout must never cause a paid operation to be replayed.
export async function readRequest<T>(
  operation: (signal: AbortSignal) => PromiseLike<T>,
  externalSignal?: AbortSignal,
  timeoutMs = 15_000,
): Promise<T> {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  let abort: () => void;
  const deadline = new Promise<never>((_, reject) => {
    abort = () => {
      controller.abort();
      reject(new DOMException('Request cancelled', 'AbortError'));
    };
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error('Loading took too long. Please try again.'));
    }, timeoutMs);
    externalSignal?.addEventListener('abort', abort, { once: true });
    if (externalSignal?.aborted) abort();
  });
  try {
    return await Promise.race([
      Promise.resolve().then(() => operation(controller.signal)),
      deadline,
    ]);
  } finally {
    clearTimeout(timer);
    externalSignal?.removeEventListener('abort', abort);
  }
}
