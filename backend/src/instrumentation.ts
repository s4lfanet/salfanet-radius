/** Runs once when the server starts, before any request. */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    try {
      const { acceptEmptyReply } = await import('@/server/services/mikrotik/empty-reply');
      acceptEmptyReply();
    } catch (error) {
      // Tambalan opsional: bila gagal, server tetap harus menyala seperti sebelumnya.
      console.error('[instrumentation] acceptEmptyReply gagal dipasang:', error instanceof Error ? error.message : error);
    }
  }
}
