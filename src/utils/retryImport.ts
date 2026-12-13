// A lazy chunk can fail on a flaky connection. Try the download once more
// after a short wait; a second failure rejects with the second error.
export const retryImport = async <T>(load: () => Promise<T>, waitMs: number = 1000): Promise<T> => {
  try {
    return await load();
  } catch {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    return load();
  }
};
