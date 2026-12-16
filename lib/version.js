'use strict';

const { ping } = require('minecraft-protocol');
const mcData = require('minecraft-data');
const { log } = require('./util');

function parseVersionName(text) {
  const match = String(text || '').match(/\d+\.\d+(?:\.\d+)?/);
  return match ? match[0] : null;
}

function supportedVersions() {
  try {
    return mcData.versions.pc.map((v) => v.minecraftVersion);
  } catch (err) {
    log(`Could not read minecraft-data versions: ${err.message}`);
    return [];
  }
}

function versionForProtocol(protocol, tested = []) {
  try {
    const candidates = mcData.versions.pc.filter((v) => v.version === protocol);
    if (candidates.length === 0) return null;
    const testedMatch = candidates.find((v) => tested.includes(v.minecraftVersion));
    return (testedMatch || candidates[0]).minecraftVersion;
  } catch (err) {
    return null;
  }
}

function mineflayerVersions() {
  try {
    // eslint-disable-next-line global-require
    const info = require('mineflayer/lib/version.js');
    return {
      tested: Array.isArray(info.testedVersions) ? info.testedVersions : [],
      latest: info.latestSupportedVersion || null
    };
  } catch (err) {
    return { tested: [], latest: null };
  }
}

async function detectServerVersion(host, port) {
  const result = await Promise.race([
    ping({ host, port }),
    new Promise((_, reject) => setTimeout(() => reject(new Error('ping timeout')), 6000))
  ]);
  const version = result && result.version ? result.version : {};
  return { name: version.name || null, protocol: typeof version.protocol === 'number' ? version.protocol : null };
}

/**
 * Resolve the client version to use.
 * Returns { version, detected } where `detected` is true only when the server
 * answered our ping (so callers can safely cache the value).
 *
 * Strategy:
 * 1. The server list ping advertises the protocol it currently accepts (often
 *    the maximum version supported through ViaVersion). Matching that protocol
 *    number against minecraft-data picks the exact client version the server
 *    expects right now (e.g. protocol 775 -> 26.1) instead of the display name.
 * 2. If the protocol is unknown, try the version number in the display name.
 * 3. Otherwise fall back to the newest client version mineflayer supports.
 */
async function resolveVersion(serverCfg) {
  if (serverCfg.version === false) return { version: false, detected: true };
  if (typeof serverCfg.version === 'string' && serverCfg.version !== 'auto') {
    return { version: serverCfg.version, detected: true };
  }

  const supported = supportedVersions();
  const mc = mineflayerVersions();
  const fallback = mc.latest || supported[0] || false;

  let detected;
  try {
    detected = await detectServerVersion(serverCfg.host, serverCfg.port);
    log(`Server reports version: ${detected.name || 'unknown'} (protocol ${detected.protocol || '?'})`);
  } catch (err) {
    log(`Server ping failed (${err.message}); will use latest supported client (${fallback})`);
    return { version: fallback, detected: false };
  }

  if (detected.protocol) {
    const byProtocol = versionForProtocol(detected.protocol, mc.tested);
    if (byProtocol && (mc.tested.includes(byProtocol) || supported.includes(byProtocol))) {
      if (byProtocol !== parseVersionName(detected.name)) {
        log(`Using client version ${byProtocol} for protocol ${detected.protocol} (server name "${detected.name}")`);
      }
      return { version: byProtocol, detected: true };
    }
  }

  const detectedNumber = parseVersionName(detected.name);
  if (detectedNumber && (mc.tested.includes(detectedNumber) || supported.includes(detectedNumber))) {
    return { version: detectedNumber, detected: true };
  }

  log(
    `Detected version "${detected.name}" (protocol ${detected.protocol}) is not supported by this mineflayer build; ` +
      `using ${fallback} (server has ViaBackwards/ViaVersion).`
  );
  return { version: fallback, detected: true };
}

module.exports = { resolveVersion, parseVersionName, versionForProtocol, mineflayerVersions };
