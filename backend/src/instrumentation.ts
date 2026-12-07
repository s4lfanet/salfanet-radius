/** Runs once when the server starts, before any request. */
export async function register() {
  if (process.env.NEXT_RUNTIME === 'nodejs') {
    const { acceptEmptyReply } = await import('@/server/services/mikrotik/empty-reply');
    acceptEmptyReply();
  }
}
