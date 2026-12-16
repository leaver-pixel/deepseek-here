'use strict';

const { log, sleep, randomInt } = require('./util');

const UNSAFE_GROUND = new Set([
  'lava',
  'water',
  'flowing_water',
  'fire',
  'soul_fire',
  'magma_block',
  'cactus',
  'sweet_berry_bush',
  'powder_snow',
  'campfire',
  'soul_campfire'
]);

const UNSAFE_SPACE = new Set([
  'lava',
  'water',
  'flowing_water',
  'fire',
  'soul_fire',
  'cactus',
  'sweet_berry_bush',
  'powder_snow'
]);

function isSolidGround(block) {
  return Boolean(block) && block.boundingBox === 'block' && !UNSAFE_GROUND.has(block.name);
}

function isClearSpace(block) {
  return !block || (block.boundingBox === 'empty' && !UNSAFE_SPACE.has(block.name));
}

const DIRECTIONS = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1]
];

function createMovement(bot, cfg) {
  let timer = null;
  let running = false;
  let paused = false;
  let anchor = null;
  let frozenUntil = 0;
  let lastFrozenLog = 0;
  let forcedMoves = [];
  const stats = { moves: 0, jumps: 0, looks: 0 };

  // Some servers freeze players at spawn (WorldGuard walk-speed 0, anti-bot
  // cages, PvP lobbies...). When the server keeps teleporting us back right
  // after we start walking, stand still for a while instead of fighting it.
  bot.on('forcedMove', () => {
    const now = Date.now();
    forcedMoves.push(now);
    while (forcedMoves.length && now - forcedMoves[0] > 5000) forcedMoves.shift();
    if (forcedMoves.length >= 4) {
      forcedMoves = [];
      frozenUntil = now + 60000;
      if (now - lastFrozenLog > 60000) {
        lastFrozenLog = now;
        log('Server keeps resetting position (spawn freeze/anti-cheat) — pausing walking for 60s');
      }
    }
  });

  function movementSpeed() {
    const attributes = bot.entity && bot.entity.attributes;
    if (!attributes) return null;
    const attribute =
      attributes['minecraft:generic.movement_speed'] ||
      attributes['minecraft:movement_speed'] ||
      attributes['generic.movement_speed'];
    if (!attribute) return null;
    if (typeof attribute.value === 'number') return attribute.value;
    if (typeof attribute.base === 'number') return attribute.base;
    return null;
  }

  function canWalk() {
    if (Date.now() < frozenUntil) return false;
    const speed = movementSpeed();
    return speed === null || speed > 0.001;
  }


  function setAnchor(pos) {
    if (pos) anchor = pos.clone();
  }

  function clearControls() {
    for (const control of ['forward', 'back', 'left', 'right', 'jump', 'sneak', 'sprint']) {
      try {
        bot.setControlState(control, false);
      } catch {
        /* bot might be gone */
      }
    }
  }

  function withinRadius(target) {
    if (!anchor) return true;
    return Math.hypot(target.x - anchor.x, target.z - anchor.z) <= cfg.radius;
  }

  function canStep(dx, dz) {
    if (!bot.entity) return false;
    if (bot.health !== undefined && bot.health <= 0) return false;
    const base = bot.entity.position.floored();
    const feet = bot.blockAt(base.offset(dx, 0, dz));
    const head = bot.blockAt(base.offset(dx, 1, dz));
    const ground = bot.blockAt(base.offset(dx, -1, dz));
    if (!isClearSpace(feet) || !isClearSpace(head) || !isSolidGround(ground)) return false;
    if (!withinRadius(base.offset(dx, 0, dz))) return false;
    return true;
  }

  async function walkRandomly() {
    if (!canWalk()) {
      await lookAround();
      return;
    }
    const options = DIRECTIONS.filter(([dx, dz]) => canStep(dx, dz));
    if (options.length === 0) {
      await lookAround();
      return;
    }
    const [dx, dz] = options[randomInt(0, options.length - 1)];
    const yaw = Math.atan2(-dx, dz);
    try {
      await bot.look(yaw, 0, true);
      bot.setControlState('forward', true);
      stats.moves += 1;
      await sleep(randomInt(700, 1800));
    } finally {
      try {
        bot.setControlState('forward', false);
      } catch {
        /* ignore */
      }
    }
  }

  async function lookAround() {
    if (!bot.entity) return;
    try {
      const target = bot.nearestEntity((entity) => entity.type === 'player');
      if (target && target.position.distanceTo(bot.entity.position) < 10) {
        await bot.lookAt(target.position.offset(0, 1.6, 0), true);
      } else {
        const yaw = Math.random() * Math.PI * 2;
        const pitch = (Math.random() - 0.5) * 0.6;
        await bot.look(yaw, pitch, true);
      }
      stats.looks += 1;
    } catch {
      /* ignore look errors */
    }
  }

  async function jumpOnce() {
    if (!bot.entity || !bot.entity.onGround) return;
    const above = bot.blockAt(bot.entity.position.offset(0, 2, 0));
    if (above && above.boundingBox === 'block') return;
    try {
      bot.setControlState('jump', true);
      stats.jumps += 1;
      await sleep(280);
    } finally {
      try {
        bot.setControlState('jump', false);
      } catch {
        /* ignore */
      }
    }
  }

  async function sneakOnce() {
    try {
      bot.setControlState('sneak', true);
      await sleep(randomInt(400, 900));
    } finally {
      try {
        bot.setControlState('sneak', false);
      } catch {
        /* ignore */
      }
    }
  }

  async function act() {
    const roll = Math.random();
    if (roll < 0.45) {
      await walkRandomly();
    } else if (roll < 0.7) {
      await lookAround();
    } else if (roll < 0.85) {
      await jumpOnce();
    } else {
      await sneakOnce();
    }
  }

  function schedule() {
    if (!running || paused) return;
    const delay = randomInt(cfg.minIntervalMs, cfg.maxIntervalMs);
    timer = setTimeout(async () => {
      timer = null;
      if (!running || paused) return;
      try {
        if (bot.entity && (bot.health === undefined || bot.health > 0)) {
          await act();
        }
      } catch (err) {
        log(`Movement error: ${err.message}`);
      }
      schedule();
    }, delay);
  }

  function start() {
    if (!cfg.enabled || running) return;
    running = true;
    paused = false;
    if (bot.entity) setAnchor(bot.entity.position);
    schedule();
    log(`Idle movement started (radius ${cfg.radius}, every ${cfg.minIntervalMs}-${cfg.maxIntervalMs} ms)`);
  }

  function pause() {
    paused = true;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    clearControls();
  }

  function resume() {
    if (!running) return;
    paused = false;
    schedule();
  }

  function stop() {
    running = false;
    pause();
  }

  return { start, pause, resume, stop, setAnchor, stats, get anchor() { return anchor; } };
}

module.exports = { createMovement };
