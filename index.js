'use strict';

const http = require('http');
const mineflayer = require('mineflayer');

const { loadConfig } = require('./lib/config');
const { log, sanitizeChat, formatPos, isArabic } = require('./lib/util');
const { createAI } = require('./lib/ai');
const { installPingJitter } = require('./lib/jitter');
const { createMovement } = require('./lib/movement');
const { createSpawnBuilder } = require('./lib/spawn');
const { resolveVersion } = require('./lib/version');

const cfg = loadConfig();
const ownerLower = cfg.bot.owner.toLowerCase();
const ai = createAI(cfg.ai, cfg.bot.owner);

const status = {
  ok: true,
  online: false,
  username: cfg.bot.username,
  owner: cfg.bot.owner,
  version: null,
  position: null,
  lastEvent: 'starting',
  startedAt: new Date().toISOString()
};

let bot = null;
let movement = null;
let jitter = null;
let spawnBuilder = null;
let reconnectTimer = null;
let connecting = false;
let shuttingDown = false;
let attempt = 0;
let cachedVersion;
let lastRefusalAt = 0;
let minReconnectDelay = 0;

function setEvent(message) {
  status.lastEvent = message;
  log(message);
}

function findOwner() {
  if (!bot) return null;
  const players = bot.players ? Object.values(bot.players) : [];
  return players.find((player) => player.username && player.username.toLowerCase() === ownerLower) || null;
}

function getOwnerPosition() {
  const owner = findOwner();
  if (owner && owner.entity) return owner.entity.position.clone();
  return null;
}

function scheduleReconnect(reason) {
  if (shuttingDown || reconnectTimer) return;
  const exponential = Math.min(
    cfg.reconnect.maxDelayMs,
    cfg.reconnect.baseDelayMs * Math.pow(2, Math.min(attempt, 6))
  );
  const delay = Math.max(Math.round(exponential + Math.random() * 2000), minReconnectDelay);
  minReconnectDelay = 0;
  attempt += 1;
  status.lastEvent = `reconnect scheduled in ${Math.round(delay / 1000)}s (${reason})`;
  log(`Reconnect #${attempt} in ${Math.round(delay / 1000)}s — ${reason}`);
  reconnectTimer = setTimeout(() => {
    reconnectTimer = null;
    connect();
  }, delay);
}

async function getVersion() {
  if (cachedVersion !== undefined) return cachedVersion;
  const result = await resolveVersion(cfg.server);
  if (result.detected) cachedVersion = result.version;
  return result.version;
}

function setupControls(botInstance) {
  movement = createMovement(botInstance, cfg.movement);
  movement.start();

  spawnBuilder = createSpawnBuilder(botInstance, cfg.build, getOwnerPosition, {
    announce: (text) => {
      try {
        botInstance.chat(sanitizeChat(text));
      } catch (err) {
        log(`Announce failed: ${err.message}`);
      }
    },
    onBuildStart: () => {
      if (movement) movement.pause();
    },
    onBuildEnd: () => {
      if (movement) {
        movement.setAnchor(botInstance.entity ? botInstance.entity.position : null);
        movement.resume();
      }
    }
  });

  jitter = installPingJitter(botInstance, cfg.ping);

  const prefix = cfg.chat.prefix;
  let lastAiReplyAt = 0;

  async function onChat(username, message, isWhisper = false) {
    if (!username || username === botInstance.username) return;
    const text = String(message || '').trim();
    if (!text) return;

    const isOwner = username.toLowerCase() === ownerLower;

    if (text.startsWith(prefix)) {
      await handleCommand(username, isOwner, text.slice(prefix.length).trim(), isWhisper);
      return;
    }

    const mentioned = text.toLowerCase().includes(botInstance.username.toLowerCase());
    const shouldReply = (mentioned && cfg.chat.replyOnMention) || (isOwner && cfg.chat.replyToOwner);
    if (!shouldReply) return;
    if (!mentioned && !isOwner) return;

    if (Date.now() - lastAiReplyAt < cfg.chat.replyRateLimitMs) return;
    lastAiReplyAt = Date.now();

    const reply = await ai.ask(text, { username, isOwner });
    if (!reply) return;
    if (botInstance !== bot || !botInstance.entity) return;
    try {
      botInstance.chat(sanitizeChat(reply, cfg.ai.maxReplyChars));
    } catch (err) {
      log(`Chat reply failed: ${err.message}`);
    }
  }

  async function handleCommand(username, isOwner, commandLine, isWhisper) {
    let command = commandLine;
    if (!isOwner) {
      if (Date.now() - lastRefusalAt > 15000) {
        lastRefusalAt = Date.now();
        try {
          botInstance.chat(
            isArabic(commandLine)
              ? 'أوامري للمالك فقط 🙂 أقدر أسولف وياك بس.'
              : 'Commands are for the owner only 🙂 Happy to chat though.'
          );
        } catch {
          /* ignore */
        }
      }
      return;
    }

    if (cfg.bot.ownerSecret) {
      if (!isWhisper) {
        try {
          botInstance.chat('🔒 أوامري بالخاص فقط من الآن.');
        } catch {
          /* ignore */
        }
        return;
      }
      const parts = command.split(/\s+/);
      if (parts[0] !== cfg.bot.ownerSecret) {
        try {
          botInstance.chat('🔒 كلمة السر غلط.');
        } catch {
          /* ignore */
        }
        return;
      }
      command = parts.slice(1).join(' ');
    }

    const args = command.split(/\s+/).filter(Boolean);
    const name = (args.shift() || '').toLowerCase();
    const rest = args.join(' ');

    switch (name) {
      case 'help':
        botInstance.chat(
          'أوامري: !spawn [confirm/cancel] | !come | !pos | !ping | !ai <سؤال> | !say <نص> | !pause | !resume | !status | !quit'
        );
        break;
      case 'spawn':
        if (spawnBuilder) await spawnBuilder.handle(username, rest, isWhisper);
        break;
      case 'come':
        botInstance.chat(`/tp ${botInstance.username} ${username}`);
        break;
      case 'pos':
        botInstance.chat(
          botInstance.entity
            ? `موقعي: ${formatPos(botInstance.entity.position)}`
            : 'ما عندي موقع حالياً.'
        );
        break;
      case 'ping': {
        const parts = [];
        if (jitter) {
          parts.push(`التذبذب: ${jitter.stats.min}-${jitter.stats.max}ms`);
          if (jitter.stats.count > 0) parts.push(`آخر تأخير: ${jitter.stats.lastDelay}ms`);
        }
        if (botInstance.player && typeof botInstance.player.ping === 'number') {
          parts.push(`البنق الحالي: ${botInstance.player.ping}ms`);
        }
        botInstance.chat(parts.length ? parts.join(' | ') : 'البنق طبيعي 👍');
        break;
      }
      case 'ai': {
        if (!rest) {
          botInstance.chat('اكتب سؤالك بعد الأمر: !ai سؤالك');
          break;
        }
        const reply = await ai.ask(rest, { username, isOwner: true });
        if (reply && botInstance === bot && botInstance.entity) {
          botInstance.chat(sanitizeChat(reply, cfg.ai.maxReplyChars));
        }
        break;
      }
      case 'say':
        if (rest) botInstance.chat(sanitizeChat(rest));
        break;
      case 'pause':
        if (movement) movement.pause();
        botInstance.chat('وقفت الحركة مؤقتاً ⏸️');
        break;
      case 'resume':
        if (movement) movement.resume();
        botInstance.chat('رجعت أتحرك ▶️');
        break;
      case 'status': {
        const health = botInstance.health !== undefined ? botInstance.health : '?';
        const food = botInstance.food !== undefined ? botInstance.food : '?';
        botInstance.chat(
          `متصل ✅ | الصحة: ${health} | الأكل: ${food} | ${formatPos(
            botInstance.entity && botInstance.entity.position
          )}`
        );
        break;
      }
      case 'quit':
        botInstance.chat('باي 👋');
        shuttingDown = true;
        setTimeout(() => {
          try {
            botInstance.quit('owner requested');
          } catch {
            /* ignore */
          }
          setTimeout(() => process.exit(0), 500);
        }, 700);
        break;
      default:
        botInstance.chat('ما عرفت الأمر. اكتب !help');
    }
  }

  botInstance.on('chat', (username, message) => onChat(username, message, false));
  botInstance.on('whisper', (username, message) => onChat(username, message, true));

  if (cfg.server.joinCommands.length > 0) {
    setTimeout(() => {
      for (const command of cfg.server.joinCommands) {
        try {
          botInstance.chat(command);
        } catch {
          /* ignore */
        }
      }
    }, cfg.server.joinDelayMs);
  }
}

async function connect() {
  if (shuttingDown || connecting) return;
  connecting = true;
  try {
    const version = await getVersion();
    log(
      `Connecting to ${cfg.server.host}:${cfg.server.port} as ${cfg.bot.username} ` +
        `(version: ${version === false ? 'latest supported' : version})`
    );
    status.lastEvent = `connecting as ${cfg.bot.username}`;
    const botInstance = mineflayer.createBot({
      host: cfg.server.host,
      port: cfg.server.port,
      username: cfg.bot.username,
      auth: 'offline',
      version,
      viewDistance: 'short',
      hideErrors: true,
      checkTimeoutInterval: 60000
    });
    bot = botInstance;
    let ended = false;

    botInstance.once('login', () => {
      log('Login accepted — server is configuring the session');
    });

    botInstance.once('spawn', () => {
      attempt = 0;
      minReconnectDelay = 0;
      status.online = true;
      status.version = botInstance.version;
      status.position = formatPos(botInstance.entity.position);
      setEvent(`Spawned at ${status.position} (${botInstance.version})`);
      setupControls(botInstance);
    });

    botInstance.on('kicked', (reason) => {
      let text;
      try {
        text = typeof reason === 'string' ? reason : JSON.stringify(reason);
      } catch {
        text = String(reason);
      }
      log(`Kicked: ${text}`);
      const waitMatch = text.match(/wait\s+(\d+)\s+seconds?/i);
      if (waitMatch) {
        minReconnectDelay = (Number(waitMatch[1]) + 4) * 1000;
        log(`Login cooldown detected — will wait at least ${Math.round(minReconnectDelay / 1000)}s before reconnecting`);
      }
    });

    botInstance.on('error', (err) => {
      log(`Bot error: ${err.message}`);
    });

    botInstance.on('death', () => {
      log('Bot died; waiting to respawn');
    });

    botInstance.on('end', (reason) => {
      if (ended) return;
      ended = true;
      status.online = false;
      status.position = null;
      if (jitter) {
        try {
          jitter.uninstall();
        } catch {
          /* ignore */
        }
        jitter = null;
      }
      if (movement) {
        try {
          movement.stop();
        } catch {
          /* ignore */
        }
        movement = null;
      }
      spawnBuilder = null;
      if (bot === botInstance) bot = null;
      if (shuttingDown) return;
      scheduleReconnect(`connection ended: ${reason || 'unknown'}`);
    });
  } catch (err) {
    log(`Connection setup failed: ${err.message}`);
    scheduleReconnect(`setup failed: ${err.message}`);
  } finally {
    connecting = false;
  }
}

function startHealthServer() {
  if (!cfg.healthPort) return;
  const server = http.createServer((req, res) => {
    status.uptimeSec = Math.round(process.uptime());
    status.position = bot && bot.entity ? formatPos(bot.entity.position) : null;
    res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify(status));
  });
  server.listen(cfg.healthPort, '0.0.0.0', () => {
    log(`Health server listening on 0.0.0.0:${cfg.healthPort}`);
  });
}

process.on('SIGINT', () => {
  shuttingDown = true;
  log('SIGINT received, shutting down');
  try {
    if (bot) bot.quit('shutdown');
  } catch {
    /* ignore */
  }
  setTimeout(() => process.exit(0), 800);
});

process.on('SIGTERM', () => {
  shuttingDown = true;
  log('SIGTERM received, shutting down');
  try {
    if (bot) bot.quit('shutdown');
  } catch {
    /* ignore */
  }
  setTimeout(() => process.exit(0), 800);
});

process.on('uncaughtException', (err) => {
  log(`Uncaught exception: ${err.stack || err.message}`);
});

process.on('unhandledRejection', (reason) => {
  log(`Unhandled rejection: ${reason}`);
});

log(`DeepSeekHere starting — server ${cfg.server.host}:${cfg.server.port}, owner ${cfg.bot.owner}`);
startHealthServer();
connect();
