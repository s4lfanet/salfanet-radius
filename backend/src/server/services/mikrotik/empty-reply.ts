/**
 * RouterOS 7.18+ answers a command with no rows with "!empty" before "!done".
 * node-routeros (1.6.9) treats it as unknown: it throws outside any promise and
 * closes the channel, so the command never resolves. In practice the customer
 * list hung whenever a router had no active PPP session.
 *
 * Dropping the word lets the following "!done" complete the command with no
 * rows. Done here rather than as a package patch so it also applies when the
 * updater installs with npm.
 */
export function acceptEmptyReply(): void {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { Channel } = require('node-routeros/dist/Channel');
  const original = Channel.prototype.processPacket;
  if (original.acceptsEmpty) return;

  const patched = function (this: unknown, packet: string[]) {
    if (packet[0] === '!empty') return;
    return original.call(this, packet);
  };
  patched.acceptsEmpty = true;
  Channel.prototype.processPacket = patched;
}
