'use strict';

const fs = require('fs');
const path = require('path');
const { log } = require('./util');

const DEFAULTS = {
  server: {
    host: '',
    port: 25565,
    version: 'auto',
    joinCommands: [],
    joinDelayMs: 1500
  },
  bot: {
    username: 'DeepSeekHere',
    owner: 'hazelOkara',
    ownerSecret: ''
  },
  reconnect: {
    baseDelayMs: 5000,
    maxDelayMs: 60000,
    stableResetMs: 120000
  },
  movement: {
    enabled: true,
    minIntervalMs: 6000,
    maxIntervalMs: 16000,
    radius: 20
  },
  ping: {
    enabled: true,
    minDelayMs: 30,
    maxDelayMs: 350
  },
  build: {
    commandDelayMs: 250,
    confirmTimeoutMs: 30000
  },
  ai: {
    provider: 'pollinations',
    baseUrl: 'https://text.pollinations.ai/openai',
    model: 'openai-fast',
    apiKey: '',
    minIntervalMs: 45000,
    timeoutMs: 20000,
    maxReplyChars: 230,
    temperature: 0.7,
    maxTokens: 120
  },
  chat: {
    prefix: '!',
    replyOnMention: true,
    replyToOwner: true,
    replyRateLimitMs: 8000
  },
  healthPort: 0
};

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function deepMerge(base, extra) {
  const out = Array.isArray(base) ? base.slice() : { ...base };
  if (!isPlainObject(extra)) return out;
  for (const key of Object.keys(extra)) {
    if (isPlainObject(extra[key]) && isPlainObject(out[key])) {
      out[key] = deepMerge(out[key], extra[key]);
    } else if (extra[key] !== undefined) {
      out[key] = extra[key];
    }
  }
  return out;
}

function loadConfig() {
  const file = process.env.CONFIG_PATH || path.join(__dirname, '..', 'config.json');
  let fileConfig = {};
  if (fs.existsSync(file)) {
    try {
      fileConfig = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (err) {
      log(`Config parse error (${file}): ${err.message}`);
    }
  } else {
    log(`No config file at ${file}; using defaults + environment variables`);
  }

  const cfg = deepMerge(DEFAULTS, fileConfig);
  const env = process.env;

  if (env.MC_HOST) cfg.server.host = env.MC_HOST;
  if (env.MC_PORT) cfg.server.port = Number(env.MC_PORT);
  if (env.MC_VERSION) {
    cfg.server.version =
      env.MC_VERSION === 'false' || env.MC_VERSION === 'latest' ? false : env.MC_VERSION;
  }
  if (env.JOIN_COMMANDS) {
    cfg.server.joinCommands = env.JOIN_COMMANDS.split('|')
      .map((item) => item.trim())
      .filter(Boolean);
  }
  if (env.BOT_USERNAME) cfg.bot.username = env.BOT_USERNAME;
  if (env.BOT_OWNER) cfg.bot.owner = env.BOT_OWNER;
  if (env.BOT_OWNER_SECRET) cfg.bot.ownerSecret = env.BOT_OWNER_SECRET;

  if (env.AI_PROVIDER) cfg.ai.provider = env.AI_PROVIDER;
  if (env.AI_MODEL) cfg.ai.model = env.AI_MODEL;
  if (env.AI_API_KEY) cfg.ai.apiKey = env.AI_API_KEY;
  if (env.AI_BASE_URL) cfg.ai.baseUrl = env.AI_BASE_URL;
  if (env.AI_MIN_INTERVAL_MS) cfg.ai.minIntervalMs = Number(env.AI_MIN_INTERVAL_MS);

  if (env.PING_MIN_MS) cfg.ping.minDelayMs = Number(env.PING_MIN_MS);
  if (env.PING_MAX_MS) cfg.ping.maxDelayMs = Number(env.PING_MAX_MS);
  if (env.HEALTH_PORT) cfg.healthPort = Number(env.HEALTH_PORT);
  else if (env.PORT) cfg.healthPort = Number(env.PORT);

  if (cfg.ping.maxDelayMs < cfg.ping.minDelayMs) {
    cfg.ping.maxDelayMs = cfg.ping.minDelayMs;
  }
  if (!cfg.server.host) {
    throw new Error('server.host is required (config.json or MC_HOST)');
  }
  return cfg;
}

module.exports = { loadConfig, DEFAULTS };
