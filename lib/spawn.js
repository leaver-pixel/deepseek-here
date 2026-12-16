'use strict';

const { log, sleep } = require('./util');

const RADIUS = 32; // 65 x 65 spawn area

function isPlayerChat(message) {
  try {
    return message && message.json && message.json.translate === 'chat.type.text';
  } catch {
    return false;
  }
}

function createSpawnBuilder(bot, cfg, getOwnerPos, hooks) {
  const announce = hooks.announce || ((text) => bot.chat(text));
  const onBuildStart = hooks.onBuildStart || (() => {});
  const onBuildEnd = hooks.onBuildEnd || (() => {});
  let pending = null;
  let building = false;
  const stats = { builds: 0, commands: 0 };

  function plan(cx, cz, s) {
    const commands = [];
    const fill = (x1, y1, z1, x2, y2, z2, block) =>
      commands.push(`fill ${x1} ${y1} ${z1} ${x2} ${y2} ${z2} ${block}`);
    const set = (x, y, z, block) => commands.push(`setblock ${x} ${y} ${z} ${block}`);

    // 1) Clear 20 blocks above the spawn surface.
    for (let y = s + 1; y <= s + 20; y += 5) {
      const y2 = Math.min(y + 4, s + 20);
      fill(cx - RADIUS, y, cz - RADIUS, cx + RADIUS, y2, cz + RADIUS, 'air');
    }

    // 2) Main floor.
    fill(cx - RADIUS, s, cz - RADIUS, cx + RADIUS, s, cz + RADIUS, 'smooth_quartz');

    // 3) Dark border ring.
    fill(cx - RADIUS, s, cz - RADIUS, cx + RADIUS, s, cz - RADIUS + 2, 'polished_deepslate');
    fill(cx - RADIUS, s, cz + RADIUS - 2, cx + RADIUS, s, cz + RADIUS, 'polished_deepslate');
    fill(cx - RADIUS, s, cz - RADIUS + 3, cx - RADIUS + 2, s, cz + RADIUS - 3, 'polished_deepslate');
    fill(cx + RADIUS - 2, s, cz - RADIUS + 3, cx + RADIUS, s, cz + RADIUS - 3, 'polished_deepslate');

    // 4) Inner decorative ring.
    fill(cx - 20, s, cz - 20, cx + 20, s, cz - 20, 'chiseled_quartz_block');
    fill(cx - 20, s, cz + 20, cx + 20, s, cz + 20, 'chiseled_quartz_block');
    fill(cx - 20, s, cz - 19, cx - 20, s, cz + 19, 'chiseled_quartz_block');
    fill(cx + 20, s, cz - 19, cx + 20, s, cz + 19, 'chiseled_quartz_block');

    // 5) Four paths (9 wide) with a quartz center line.
    fill(cx - 4, s, cz - RADIUS, cx + 4, s, cz - 6, 'deepslate_tiles');
    fill(cx, s, cz - RADIUS, cx, s, cz - 6, 'smooth_quartz');
    fill(cx - 4, s, cz + 6, cx + 4, s, cz + RADIUS, 'deepslate_tiles');
    fill(cx, s, cz + 6, cx, s, cz + RADIUS, 'smooth_quartz');
    fill(cx - RADIUS, s, cz - 4, cx - 6, s, cz + 4, 'deepslate_tiles');
    fill(cx - RADIUS, s, cz, cx - 6, s, cz, 'smooth_quartz');
    fill(cx + 6, s, cz - 4, cx + RADIUS, s, cz + 4, 'deepslate_tiles');
    fill(cx + 6, s, cz, cx + RADIUS, s, cz, 'smooth_quartz');

    // 6) Central fountain.
    fill(cx - 6, s, cz - 6, cx + 6, s, cz + 6, 'quartz_bricks');
    fill(cx - 5, s, cz - 5, cx + 5, s, cz + 5, 'water');
    fill(cx, s + 1, cz, cx, s + 5, cz, 'quartz_pillar');
    set(cx, s + 6, cz, 'water');
    set(cx - 6, s + 1, cz - 6, 'sea_lantern');
    set(cx + 6, s + 1, cz - 6, 'sea_lantern');
    set(cx - 6, s + 1, cz + 6, 'sea_lantern');
    set(cx + 6, s + 1, cz + 6, 'sea_lantern');

    // 7) Low outer wall.
    fill(cx - RADIUS, s + 1, cz - RADIUS, cx + RADIUS, s + 1, cz - RADIUS, 'stone_brick_wall');
    fill(cx - RADIUS, s + 1, cz + RADIUS, cx + RADIUS, s + 1, cz + RADIUS, 'stone_brick_wall');
    fill(cx - RADIUS, s + 1, cz - RADIUS + 1, cx - RADIUS, s + 1, cz + RADIUS - 1, 'stone_brick_wall');
    fill(cx + RADIUS, s + 1, cz - RADIUS + 1, cx + RADIUS, s + 1, cz + RADIUS - 1, 'stone_brick_wall');

    // 8) Open the wall where the four paths meet the border.
    fill(cx - 4, s + 1, cz - RADIUS, cx + 4, s + 2, cz - RADIUS, 'air');
    fill(cx - 4, s + 1, cz + RADIUS, cx + 4, s + 2, cz + RADIUS, 'air');
    fill(cx - RADIUS, s + 1, cz - 4, cx - RADIUS, s + 2, cz + 4, 'air');
    fill(cx + RADIUS, s + 1, cz - 4, cx + RADIUS, s + 2, cz + 4, 'air');

    // 9) Entrance arches.
    fill(cx - 4, s + 1, cz - RADIUS + 1, cx - 4, s + 4, cz - RADIUS + 1, 'quartz_pillar');
    fill(cx + 4, s + 1, cz - RADIUS + 1, cx + 4, s + 4, cz - RADIUS + 1, 'quartz_pillar');
    fill(cx - 4, s + 5, cz - RADIUS + 1, cx + 4, s + 5, cz - RADIUS + 1, 'smooth_quartz');
    set(cx, s + 6, cz - RADIUS + 1, 'sea_lantern');

    fill(cx - 4, s + 1, cz + RADIUS - 1, cx - 4, s + 4, cz + RADIUS - 1, 'quartz_pillar');
    fill(cx + 4, s + 1, cz + RADIUS - 1, cx + 4, s + 4, cz + RADIUS - 1, 'quartz_pillar');
    fill(cx - 4, s + 5, cz + RADIUS - 1, cx + 4, s + 5, cz + RADIUS - 1, 'smooth_quartz');
    set(cx, s + 6, cz + RADIUS - 1, 'sea_lantern');

    fill(cx - RADIUS + 1, s + 1, cz - 4, cx - RADIUS + 1, s + 4, cz - 4, 'quartz_pillar');
    fill(cx - RADIUS + 1, s + 1, cz + 4, cx - RADIUS + 1, s + 4, cz + 4, 'quartz_pillar');
    fill(cx - RADIUS + 1, s + 5, cz - 4, cx - RADIUS + 1, s + 5, cz + 4, 'smooth_quartz');
    set(cx - RADIUS + 1, s + 6, cz, 'sea_lantern');

    fill(cx + RADIUS - 1, s + 1, cz - 4, cx + RADIUS - 1, s + 4, cz - 4, 'quartz_pillar');
    fill(cx + RADIUS - 1, s + 1, cz + 4, cx + RADIUS - 1, s + 4, cz + 4, 'quartz_pillar');
    fill(cx + RADIUS - 1, s + 5, cz - 4, cx + RADIUS - 1, s + 5, cz + 4, 'smooth_quartz');
    set(cx + RADIUS - 1, s + 6, cz, 'sea_lantern');

    // 10) Lanterns along the outer wall (skip the path openings).
    for (let offset = -RADIUS + 4; offset <= RADIUS - 4; offset += 8) {
      if (Math.abs(offset) > 5) {
        set(cx + offset, s + 2, cz - RADIUS, 'lantern');
        set(cx + offset, s + 2, cz + RADIUS, 'lantern');
      }
      if (Math.abs(offset) > 5) {
        set(cx - RADIUS, s + 2, cz + offset, 'lantern');
        set(cx + RADIUS, s + 2, cz + offset, 'lantern');
      }
    }

    // 11) Corner lamp posts.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = cx + 20 * sx;
        const z = cz + 20 * sz;
        fill(x, s + 1, z, x, s + 3, z, 'polished_blackstone_wall');
        set(x, s + 4, z, 'sea_lantern');
      }
    }

    // 12) Decorative trees.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const x = cx + 24 * sx;
        const z = cz + 24 * sz;
        fill(x - 2, s + 4, z - 2, x + 2, s + 5, z + 2, 'oak_leaves');
        fill(x - 1, s + 6, z - 1, x + 1, s + 6, z + 1, 'oak_leaves');
        set(x, s + 7, z, 'oak_leaves');
        fill(x, s + 1, z, x, s + 5, z, 'oak_log');
      }
    }

    // 13) Flower beds.
    const beds = [
      [cx + 8, cz - 26, cx + 14, cz - 24],
      [cx - 14, cz - 26, cx - 8, cz - 24],
      [cx + 8, cz + 24, cx + 14, cz + 26],
      [cx - 14, cz + 24, cx - 8, cz + 26]
    ];
    for (const [x1, z1, x2, z2] of beds) {
      fill(x1, s, z1, x2, s, z2, 'grass_block');
      fill(x1, s + 1, z1, x2, s + 1, z1, 'poppy');
      fill(x1, s + 1, z1 + 1, x2, s + 1, z1 + 1, 'dandelion');
      fill(x1, s + 1, z2, x2, s + 1, z2, 'cornflower');
    }

    // 14) Finish: move the bot onto the spawn and set the world spawn.
    commands.push(`tp ${bot.username} ${cx} ${s + 1} ${cz}`);
    commands.push(`setworldspawn ${cx} ${s + 1} ${cz}`);
    return commands;
  }

  function checkOp() {
    return new Promise((resolve) => {
      let done = false;
      const timer = setTimeout(() => finish(null), 2500);
      function onMessage(message) {
        if (isPlayerChat(message)) return;
        let text = '';
        try {
          text = message.toString();
        } catch {
          text = String(message);
        }
        const lower = text.toLowerCase();
        if (/permission|not allowed|صلاحي/.test(lower)) finish(false);
        else if (/\bseed\b|بذرة/.test(lower)) finish(true);
      }
      function finish(value) {
        if (done) return;
        done = true;
        clearTimeout(timer);
        try {
          bot.removeListener('message', onMessage);
        } catch {
          /* ignore */
        }
        resolve(value);
      }
      bot.on('message', onMessage);
      try {
        bot.chat('/seed');
      } catch {
        finish(null);
      }
    });
  }

  async function buildAt(cx, cz, s) {
    if (building) return;
    building = true;
    stats.commands = 0;
    onBuildStart();

    const commands = plan(cx, cz, s);
    let permissionError = false;
    function watcher(message) {
      if (isPlayerChat(message)) return;
      let text = '';
      try {
        text = message.toString();
      } catch {
        text = String(message);
      }
      if (/permission|not allowed|صلاحي/i.test(text)) permissionError = true;
    }
    bot.on('message', watcher);

    announce(`🔨 بدأت البناء (${commands.length} أمر)... خلك قريب لا تروح بعيد.`);
    try {
      for (let i = 0; i < commands.length; i += 1) {
        if (permissionError) break;
        bot.chat(`/${commands[i]}`);
        stats.commands += 1;
        if (i === Math.floor(commands.length / 2)) announce('⏳ نص البناء خلص...');
        await sleep(cfg.commandDelayMs);
      }
      if (permissionError) {
        announce(`⚠️ السيرفر رفض الأوامر — لازم تعطيني OP أولاً: /op ${bot.username}`);
      } else {
        await sleep(800);
        stats.builds += 1;
        announce('✅ تم بناء السباون بنجاح! 🎉');
        announce('💡 أنصحك تحمي المنطقة بـ WorldGuard عشان ما تتخرب.');
      }
    } catch (err) {
      log(`Spawn build error: ${err.message}`);
      announce(`⚠️ صار خطأ أثناء البناء: ${err.message}`);
    } finally {
      try {
        bot.removeListener('message', watcher);
      } catch {
        /* ignore */
      }
      building = false;
      pending = null;
      onBuildEnd();
    }
  }

  async function handle(username, argument, isWhisper) {
    const args = String(argument || '').trim().split(/\s+/).filter(Boolean);
    const sub = (args[0] || '').toLowerCase();

    if (building) {
      announce('البناء شغال حالياً، اصبر شوي 🛠️');
      return;
    }

    if (sub === 'cancel') {
      if (pending) {
        pending = null;
        announce('تم إلغاء البناء ❌');
      } else {
        announce('ماكو بناء معلّق عشان ألغيه.');
      }
      return;
    }

    if (sub === 'confirm') {
      if (!pending) {
        announce('ماكو تأكيد معلّق. اكتب !spawn أولاً.');
        return;
      }
      if (Date.now() > pending.expires) {
        pending = null;
        announce('انتهت مهلة التأكيد. اكتب !spawn من جديد.');
        return;
      }
      const { cx, cz, s } = pending;
      pending = null;
      await buildAt(cx, cz, s);
      return;
    }

    const pos = getOwnerPos();
    if (!pos) {
      announce(`ما أشوف موقعك يا ${username}، تعال قريب مني وكتب !spawn من جديد.`);
      return;
    }

    const op = await checkOp();
    if (op === false) {
      announce(`أحتاج OP قبل البناء: /op ${bot.username} وبعدها اكتب !spawn`);
      return;
    }

    const cx = Math.round(pos.x);
    const cz = Math.round(pos.z);
    const s = Math.round(pos.y) - 1;
    pending = { cx, cz, s, expires: Date.now() + cfg.confirmTimeoutMs };
    announce(
      `⚠️ رح أبني سباون 65×65 حول (${cx}, ${s + 1}, ${cz}) وأمسح المكعبات فوقها 20 بلوك. ` +
        `إذا المنطقة فاضية اكتب !spawn confirm خلال ${Math.round(cfg.confirmTimeoutMs / 1000)} ثانية، أو !spawn cancel.`
    );
  }

  return { handle, plan, get building() { return building; }, stats };
}

module.exports = { createSpawnBuilder, RADIUS };
