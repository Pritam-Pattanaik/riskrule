import dns from "node:dns";
import net from "node:net";

const FALLBACK_SERVERS = ["1.1.1.1", "8.8.8.8"];
const CACHE_TTL_MS = 60_000;
const RESOLVE_TIMEOUT_MS = 4_000;
const cache = new Map();

function isPublicFqdn(hostname) {
  const host = String(hostname || "").trim().toLowerCase();
  if (!host || !host.includes(".") || net.isIP(host)) return false;
  if (host === "localhost" || /\.(?:localhost|local|internal|arpa)$/.test(host)) return false;
  return true;
}

async function resolvePublic(hostname, family = 0) {
  const key = `${hostname}:${family}`;
  const hit = cache.get(key);
  if (hit && hit.expiresAt > Date.now()) return hit.records;

  const resolver = new dns.promises.Resolver();
  resolver.setServers(FALLBACK_SERVERS);

  const runWithTimeout = (promise) =>
    Promise.race([
      promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(Object.assign(new Error("DNS timeout"), { code: "ETIMEOUT" })), RESOLVE_TIMEOUT_MS).unref?.(),
      ),
    ]);

  let records = [];
  if (family === 6) {
    const v6 = await runWithTimeout(resolver.resolve6(hostname));
    records = v6.map((address) => ({ address, family: 6 }));
  } else {
    try {
      const v4 = await runWithTimeout(resolver.resolve4(hostname));
      records = v4.map((address) => ({ address, family: 4 }));
    } catch (err) {
      if (family === 4) throw err;
      const v6 = await runWithTimeout(resolver.resolve6(hostname));
      records = v6.map((address) => ({ address, family: 6 }));
    }
  }

  if (!records.length) {
    throw Object.assign(new Error(`No DNS records for ${hostname}`), { code: "ENOTFOUND" });
  }
  cache.set(key, { records, expiresAt: Date.now() + CACHE_TTL_MS });
  return records;
}

/**
 * DNS lookup with fallback to public resolvers only when OS lookup fails
 * with ENOTFOUND/EAI_AGAIN on a public FQDN. Keeps localhost/private DNS untouched.
 */
export function createResilientLookup(deps = {}) {
  const osLookup = deps.osLookup || dns.lookup;
  const fallbackResolve = deps.fallbackResolve || resolvePublic;

  return function resilientLookup(hostname, options, callback) {
    let opts = options;
    let cb = callback;
    if (typeof opts === "function") {
      cb = opts;
      opts = {};
    }
    opts = opts || {};

    osLookup(hostname, opts, (err, addressOrList, family) => {
      if (!err) {
        return opts.all ? cb(null, addressOrList) : cb(null, addressOrList, family);
      }
      if (!["ENOTFOUND", "EAI_AGAIN"].includes(err.code) || !isPublicFqdn(hostname)) {
        return cb(err);
      }
      fallbackResolve(hostname, Number(opts.family || 0))
        .then((records) => {
          if (opts.all) return cb(null, records);
          return cb(null, records[0].address, records[0].family);
        })
        .catch(() => cb(err));
    });
  };
}

const defaultLookup = createResilientLookup();

/**
 * Socket factory for node-postgres (`pg.Pool` / `pg.Client`) that keeps
 * hostname-based TLS SNI intact while using resilientLookup for TCP connect.
 */
export function createResilientPgStream() {
  const sock = new net.Socket();
  const baseConnect = sock.connect.bind(sock);
  sock.connect = (portOrOpts, hostOrCb, cb) => {
    if (typeof portOrOpts === "number" && typeof hostOrCb === "string") {
      return baseConnect({ port: portOrOpts, host: hostOrCb, lookup: defaultLookup }, cb);
    }
    if (portOrOpts && typeof portOrOpts === "object" && !portOrOpts.lookup && portOrOpts.host) {
      return baseConnect({ ...portOrOpts, lookup: defaultLookup }, hostOrCb);
    }
    return baseConnect(portOrOpts, hostOrCb, cb);
  };
  return sock;
}
