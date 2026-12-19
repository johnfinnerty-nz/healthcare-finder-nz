import crypto from "node:crypto";
import dns from "node:dns/promises";
import net from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { sourceDomain } from "./provider-evidence-scorer.mjs";

export const defaultUserAgent = "CareFinderAotearoaProviderValidator/2.0 (+https://finnerty.me/care-finder/)";
const blockedStatusCodes = new Set([401, 403, 407, 429]);
const redirectStatusCodes = new Set([301, 302, 303, 307, 308]);
const maxBytesDefault = 750_000;

export function isHttpUrl(value) {
  return /^https?:\/\//i.test(String(value || ""));
}

function parseIpv6Words(ip) {
  let working = ip;
  const lastColon = working.lastIndexOf(":");
  if (lastColon !== -1 && working.includes(".")) {
    const ipv4Tail = working.slice(lastColon + 1);
    if (net.isIP(ipv4Tail) !== 4) return null;
    const octets = ipv4Tail.split(".").map(Number);
    const hi = ((octets[0] << 8) | octets[1]).toString(16);
    const lo = ((octets[2] << 8) | octets[3]).toString(16);
    working = `${working.slice(0, lastColon + 1)}${hi}:${lo}`;
  }

  const halves = working.split("::");
  if (halves.length > 2) return null;

  const parseGroups = (part) => {
    if (!part) return [];
    const groups = part.split(":");
    const parsed = [];
    for (const group of groups) {
      if (!/^[0-9a-f]{1,4}$/.test(group)) return null;
      parsed.push(Number.parseInt(group, 16));
    }
    return parsed;
  };

  let words;
  if (halves.length === 2) {
    const left = parseGroups(halves[0]);
    const right = parseGroups(halves[1]);
    if (!left || !right) return null;
    const missing = 8 - (left.length + right.length);
    if (missing < 1) return null;
    words = [...left, ...new Array(missing).fill(0), ...right];
  } else {
    words = parseGroups(working);
    if (!words || words.length !== 8) return null;
  }

  return words.every((w) => w >= 0 && w <= 0xffff) ? words : null;
}

function embeddedIpv4(wHi, wLo) {
  return `${(wHi >> 8) & 0xff}.${wHi & 0xff}.${(wLo >> 8) & 0xff}.${wLo & 0xff}`;
}

export function isPrivateIpAddress(value = "") {
  const raw = String(value || "").trim().toLowerCase();
  const unbracketed = raw.replace(/^\[|\]$/g, "");
  const hasZone = unbracketed.includes("%");
  const ip = hasZone ? unbracketed.slice(0, unbracketed.indexOf("%")) : unbracketed;
  const family = net.isIP(ip);
  if (family === 4) {
    const parts = ip.split(".").map(Number);
    const [a, b] = parts;
    return a === 0
      || a === 10
      || a === 127
      || (a === 100 && b >= 64 && b <= 127)
      || (a === 169 && b === 254)
      || (a === 172 && b >= 16 && b <= 31)
      || (a === 192 && b === 0)
      || (a === 192 && b === 168)
      || (a === 192 && b === 0 && parts[2] === 2)
      || (a === 198 && (b === 18 || b === 19))
      || (a === 198 && b === 51 && parts[2] === 100)
      || (a === 203 && b === 0 && parts[2] === 113)
      || a >= 224;
  }
  if (family === 6) {
    if (hasZone) return true;
    const words = parseIpv6Words(ip);
    if (!words) return true;

    const allZero0to6 = words[0] === 0 && words[1] === 0 && words[2] === 0 && words[3] === 0
      && words[4] === 0 && words[5] === 0 && words[6] === 0;
    // Unspecified ::/128 and loopback ::1/128
    if (allZero0to6 && (words[7] === 0 || words[7] === 1)) return true;

    const zero0to4 = words[0] === 0 && words[1] === 0 && words[2] === 0 && words[3] === 0 && words[4] === 0;
    // IPv4-mapped ::ffff:0:0/96
    if (zero0to4 && words[5] === 0xffff) {
      return isPrivateIpAddress(embeddedIpv4(words[6], words[7]));
    }
    // Deprecated IPv4-compatible ::/96
    if (zero0to4 && words[5] === 0 && (words[6] !== 0 || words[7] > 1)) {
      return isPrivateIpAddress(embeddedIpv4(words[6], words[7]));
    }
    // IPv4-translated ::ffff:0:0:0/96
    if (words[0] === 0 && words[1] === 0 && words[2] === 0 && words[3] === 0 && words[4] === 0xffff && words[5] === 0) {
      return isPrivateIpAddress(embeddedIpv4(words[6], words[7]));
    }
    // NAT64 64:ff9b::/96 and 64:ff9b:1::/48
    if (words[0] === 0x0064 && words[1] === 0xff9b
      && ((words[2] === 0 && words[3] === 0 && words[4] === 0 && words[5] === 0) || words[2] === 1)) {
      return isPrivateIpAddress(embeddedIpv4(words[6], words[7]));
    }
    // 6to4 2002::/16
    if (words[0] === 0x2002) {
      return isPrivateIpAddress(embeddedIpv4(words[1], words[2]));
    }
    // Discard-only 100::/64
    if (words[0] === 0x0100 && words[1] === 0 && words[2] === 0 && words[3] === 0) return true;
    // Documentation 2001:db8::/32 and benchmarking 2001:2::/48
    if (words[0] === 0x2001 && (words[1] === 0x0db8 || (words[1] === 0x0002 && words[2] === 0))) return true;
    // ORCHIDv2 2001:20::/28
    if (words[0] === 0x2001 && (words[1] & 0xfff0) === 0x0020) return true;
    // Teredo 2001:0000::/32 (client IPv4 is bitwise inverted in words[6..7])
    if (words[0] === 0x2001 && words[1] === 0x0000) {
      if (isPrivateIpAddress(embeddedIpv4(words[6] ^ 0xffff, words[7] ^ 0xffff))) return true;
    }
    // Unique local fc00::/7, link-local fe80::/10, site-local fec0::/10, multicast ff00::/8
    if ((words[0] & 0xfe00) === 0xfc00) return true;
    if ((words[0] & 0xffc0) === 0xfe80) return true;
    if ((words[0] & 0xffc0) === 0xfec0) return true;
    if ((words[0] & 0xff00) === 0xff00) return true;
    return false;
  }
  return false;
}

export function publicUrlSyntaxError(value = "") {
  let parsed;
  try {
    parsed = new URL(value);
  } catch {
    return "invalid-url";
  }
  if (!["http:", "https:"].includes(parsed.protocol)) return "not-http";
  if (parsed.username || parsed.password) return "url-credentials-not-allowed";
  if (parsed.port && !["80", "443"].includes(parsed.port)) return "non-standard-port";
  const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (!host || host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) return "private-hostname";
  if (isPrivateIpAddress(host)) return "private-address";
  return "";
}

export async function resolvePublicHostname(hostname, options = {}) {
  const host = String(hostname || "").replace(/^\[|\]$/g, "");
  if (!host) return { ok: false, addresses: [], error: "invalid-hostname" };
  if (net.isIP(host)) {
    return isPrivateIpAddress(host)
      ? { ok: false, addresses: [host], error: "private-address" }
      : { ok: true, addresses: [host], error: "" };
  }
  if (options.resolveDns === false) return { ok: true, addresses: [], error: "" };

  try {
    const lookup = options.dnsLookup || ((name) => dns.lookup(name, { all: true, verbatim: true }));
    const answer = await lookup(host);
    const addresses = (Array.isArray(answer) ? answer : [answer])
      .map((item) => typeof item === "string" ? item : item?.address)
      .filter(Boolean);
    if (!addresses.length) return { ok: false, addresses, error: "dns-no-address" };
    if (addresses.some(isPrivateIpAddress)) return { ok: false, addresses, error: "private-address" };
    return { ok: true, addresses, error: "" };
  } catch (error) {
    return { ok: false, addresses: [], error: `dns-${error.code || error.message || "failed"}` };
  }
}

export async function validatePublicUrl(value, options = {}) {
  const syntaxError = publicUrlSyntaxError(value);
  if (syntaxError) return { ok: false, error: syntaxError, addresses: [] };
  const parsed = new URL(value);
  const resolved = await resolvePublicHostname(parsed.hostname, options);
  return { ...resolved, url: parsed.toString() };
}

export function shouldNotFetch(url = "") {
  if (!isHttpUrl(url)) return "not-http";
  const syntaxError = publicUrlSyntaxError(url);
  if (syntaxError) return syntaxError;
  const host = sourceDomain(url);
  if (!host) return "invalid-url";
  if (/google\.com$|bing\.com$|duckduckgo\.com$/i.test(host) && /\/search/i.test(new URL(url).pathname)) return "search-result-page";
  if (/facebook\.com$|instagram\.com$|x\.com$|twitter\.com$/i.test(host)) return "social-network";
  if (/\.(pdf|doc|docx|xls|xlsx|ppt|pptx|zip|rar|7z)(?:$|\?)/i.test(url)) return "large-or-binary-file";
  return "";
}

export function isLikelyLoginPage(text = "", finalUrl = "") {
  const source = String(text || "");
  const url = String(finalUrl || "");
  const visibleText = source
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ");
  if (/\b(?:verify you are human|access denied|checking your browser|enable javascript and cookies(?: to continue)?|complete (?:the )?(?:security check|captcha)|unusual traffic)\b/i.test(visibleText)) return true;
  if (/<(?:title|h1)[^>]*>\s*(?:captcha|human verification|security check|access denied|attention required|just a moment)\b/i.test(source)) return true;
  if (/\b(login|signin|sign-in|logon|auth|account)\b/i.test(url)) return true;
  if (/<input[^>]+type=["']?password["']?/i.test(source)) return true;
  if (/<form[^>]+(?:login|signin|sign-in|logon|auth)/i.test(source)) return true;
  if (/<title[^>]*>\s*(?:log in|login|sign in|create account)\b/i.test(source)) return true;
  if (/<h1[^>]*>\s*(?:log in|login|sign in|create account)\b/i.test(source)) return true;
  return false;
}

async function readLimitedText(response, maxBytes) {
  const contentLength = Number(response.headers.get("content-length") || 0);
  if (contentLength && contentLength > maxBytes) return { tooLarge: true, text: "" };
  if (!response.body?.getReader) {
    const text = await response.text();
    return Buffer.byteLength(text, "utf8") > maxBytes
      ? { tooLarge: true, text: text.slice(0, maxBytes) }
      : { tooLarge: false, text };
  }

  const reader = response.body.getReader();
  const chunks = [];
  let total = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel("page-budget-exceeded").catch(() => {});
      return { tooLarge: true, text: Buffer.concat(chunks).toString("utf8") };
    }
    chunks.push(Buffer.from(value));
  }
  return { tooLarge: false, text: Buffer.concat(chunks).toString("utf8") };
}

function resultBase(url, capturedAt, extras = {}) {
  return {
    url,
    finalUrl: extras.finalUrl || url,
    capturedAt,
    ok: false,
    blocked: false,
    skipped: false,
    status: 0,
    contentType: "",
    error: "",
    text: "",
    sourceHash: "",
    etag: "",
    lastModified: "",
    cacheControl: "",
    xRobotsTag: "",
    notModified: false,
    redirectChain: [],
    resolvedAddresses: [],
    ...extras
  };
}

export async function fetchPublicSource(url, options = {}) {
  const capturedAt = new Date().toISOString();
  const skipReason = shouldNotFetch(url);
  if (skipReason) {
    return resultBase(url, capturedAt, {
      blocked: ["search-result-page", "social-network", "private-hostname", "private-address"].includes(skipReason),
      skipped: true,
      error: skipReason
    });
  }

  const timeoutMs = options.timeoutMs || 12_000;
  const maxBytes = options.maxBytes || maxBytesDefault;
  const maxRedirects = options.maxRedirects ?? 5;
  const redirectChain = [];
  let currentUrl = new URL(url).toString();

  try {
    for (let redirectCount = 0; redirectCount <= maxRedirects; redirectCount += 1) {
      const validation = await validatePublicUrl(currentUrl, options);
      if (!validation.ok) {
        return resultBase(url, capturedAt, {
          finalUrl: currentUrl,
          blocked: validation.error === "private-address",
          skipped: true,
          error: validation.error,
          redirectChain,
          resolvedAddresses: validation.addresses || []
        });
      }

      const headers = {
        accept: "text/html, text/plain, application/xhtml+xml, application/json",
        "user-agent": options.userAgent || defaultUserAgent
      };
      if (options.etag) headers["if-none-match"] = options.etag;
      if (options.lastModified) headers["if-modified-since"] = options.lastModified;

      const response = await fetch(currentUrl, {
        redirect: "manual",
        signal: AbortSignal.timeout(timeoutMs),
        headers
      });
      const contentType = response.headers.get("content-type") || "";
      const metadata = {
        etag: response.headers.get("etag") || "",
        lastModified: response.headers.get("last-modified") || "",
        cacheControl: response.headers.get("cache-control") || "",
        xRobotsTag: response.headers.get("x-robots-tag") || ""
      };

      if (response.status === 304) {
        return resultBase(url, capturedAt, {
          finalUrl: currentUrl,
          ok: true,
          status: 304,
          contentType,
          notModified: true,
          redirectChain,
          resolvedAddresses: validation.addresses || [],
          ...metadata
        });
      }

      if (redirectStatusCodes.has(response.status)) {
        const location = response.headers.get("location");
        if (!location) return resultBase(url, capturedAt, { finalUrl: currentUrl, status: response.status, error: "redirect-without-location", redirectChain });
        if (redirectCount === maxRedirects) return resultBase(url, capturedAt, { finalUrl: currentUrl, status: response.status, error: "too-many-redirects", redirectChain });
        const nextUrl = new URL(location, currentUrl).toString();
        if (redirectChain.includes(nextUrl) || nextUrl === currentUrl) return resultBase(url, capturedAt, { finalUrl: currentUrl, status: response.status, error: "redirect-loop", redirectChain });
        redirectChain.push(nextUrl);
        currentUrl = nextUrl;
        continue;
      }

      const blocked = blockedStatusCodes.has(response.status);
      if (!response.ok || blocked) {
        return resultBase(url, capturedAt, {
          finalUrl: currentUrl,
          blocked,
          status: response.status,
          contentType,
          error: blocked ? "blocked-by-site" : response.statusText,
          redirectChain,
          resolvedAddresses: validation.addresses || [],
          ...metadata
        });
      }

      if (contentType && !/text\/html|text\/plain|application\/xhtml|application\/json|application\/xml|text\/xml/i.test(contentType)) {
        return resultBase(url, capturedAt, {
          finalUrl: currentUrl,
          skipped: true,
          status: response.status,
          contentType,
          error: "unsupported-content-type",
          redirectChain,
          resolvedAddresses: validation.addresses || [],
          ...metadata
        });
      }

      const limited = await readLimitedText(response, maxBytes);
      const sourceHash = crypto.createHash("sha256").update(limited.text || "").digest("hex");
      if (limited.tooLarge) {
        return resultBase(url, capturedAt, {
          finalUrl: currentUrl,
          skipped: true,
          status: response.status,
          contentType,
          error: "too-large",
          sourceHash,
          redirectChain,
          resolvedAddresses: validation.addresses || [],
          ...metadata
        });
      }

      const loginRequired = isLikelyLoginPage(limited.text, currentUrl);
      return resultBase(url, capturedAt, {
        finalUrl: currentUrl,
        ok: !loginRequired,
        blocked: loginRequired,
        status: response.status,
        contentType,
        error: loginRequired ? "login-or-captcha-required" : "",
        text: loginRequired ? "" : limited.text,
        sourceHash,
        redirectChain,
        resolvedAddresses: validation.addresses || [],
        ...metadata
      });
    }
  } catch (error) {
    return resultBase(url, capturedAt, {
      finalUrl: currentUrl,
      error: error.name === "TimeoutError" ? "timeout" : error.message,
      redirectChain
    });
  }

  return resultBase(url, capturedAt, { finalUrl: currentUrl, error: "unexpected-fetch-state", redirectChain });
}

export async function fetchSources(urls, options = {}) {
  const results = [];
  const rateLimitMs = options.rateLimitMs ?? 1500;
  for (const url of urls) {
    results.push(await fetchPublicSource(url, options));
    if (rateLimitMs > 0) await delay(rateLimitMs);
  }
  return results;
}
