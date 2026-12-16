'use strict';

const { log } = require('./util');

function installPingJitter(bot, cfg) {
  if (!cfg || !cfg.enabled) return null;

  const client = bot._client;
  if (!client || typeof client.write !== 'function') {
    log('Ping jitter: protocol client is unavailable, skipping');
    return null;
  }

  const originalWrite = client.write.bind(client);
  const stats = {
    count: 0,
    lastDelay: 0,
    min: cfg.minDelayMs,
    max: cfg.maxDelayMs
  };

  client.write = function patchedWrite(name, params) {
    // Keep-alive round-trip time is what the server uses to display ping.
    // Delaying the reply by a random amount makes the ping look variable.
    if (name === 'keep_alive') {
      const delay =
        Math.floor(Math.random() * (cfg.maxDelayMs - cfg.minDelayMs + 1)) + cfg.minDelayMs;
      stats.count += 1;
      stats.lastDelay = delay;
      setTimeout(() => {
        try {
          originalWrite(name, params);
        } catch (err) {
          log(`keep_alive reply failed: ${err.message}`);
        }
      }, delay);
      return true;
    }
    return originalWrite(name, params);
  };

  log(`Ping jitter installed (${cfg.minDelayMs}-${cfg.maxDelayMs} ms)`);

  return {
    stats,
    uninstall() {
      client.write = originalWrite;
    }
  };
}

module.exports = { installPingJitter };
