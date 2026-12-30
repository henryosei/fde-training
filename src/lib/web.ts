import { lookup } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP, type LookupFunction } from "node:net";
import { z } from "zod";

const timeoutMs = 10_000;
const maxRedirects = 5;
const maxBytes = 2_000_000;
const maxCharacters = 20_000;

// Addresses that are not on the public internet, from IANA's registries.
const reserved = new BlockList();
for (const [network, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16], // Cloud metadata services, which hand out credentials.
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 4],
  ["240.0.0.0", 4],
] as const) {
  reserved.addSubnet(network, prefix, "ipv4");
}
for (const [network, prefix] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16], // Wraps an IPv4 address, which could be a private one.
  ["3fff::", 20],
] as const) {
  reserved.addSubnet(network, prefix, "ipv6");
}
const globalIpv6 = new BlockList();
globalIpv6.addSubnet("2000::", 3, "ipv6");

export function isPublicAddress(address: string): boolean {
  if (isIP(address) === 4) return !reserved.check(address, "ipv4");
  return (
    isIP(address) === 6 &&
    globalIpv6.check(address, "ipv6") &&
    !reserved.check(address, "ipv6")
  );
}

/**
 * Looks up a host and fails if any of its addresses is not public. The request
 * connects to the address checked here, so a second DNS answer cannot differ.
 */
export const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, []);
    if (!addresses.every(({ address }) => isPublicAddress(address))) {
      return callback(new Error(`${hostname} is not a public address`), []);
    }
    if (options.all) return callback(null, addresses);
    callback(null, addresses[0].address, addresses[0].family);
  });
};

/**
 * Fetches a public web page and returns its address, title and text. The
 * address comes from a model, so it must never reach this server's own network:
 * every redirect is checked too. Only tests pass a lookup.
 */
export async function readPage(
  address: string,
  lookupHost = publicLookup,
): Promise<string> {
  const signal = AbortSignal.timeout(timeoutMs);
  let url = new URL(address);
  for (let redirects = 0; redirects <= maxRedirects; redirects++) {
    const response = await get(url, lookupHost, signal);
    const { location } = response.headers;
    const status = response.statusCode ?? 0;
    if (status >= 300 && status < 400 && location) {
      response.destroy();
      url = new URL(location, url);
      continue;
    }
    if (status !== 200) {
      response.destroy();
      throw new Error(`${url.href} answered ${status}`);
    }
    return `${url.href}\n${await readText(response)}`;
  }
  throw new Error(`${address} redirects too many times`);
}

function get(
  url: URL,
  lookupHost: LookupFunction,
  signal: AbortSignal,
): Promise<http.IncomingMessage> {
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https addresses can be read");
  }
  // Node connects to an IP address without calling lookup.
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && !isPublicAddress(host)) {
    throw new Error(`${host} is not a public address`);
  }
  return new Promise((resolve, reject) => {
    (url.protocol === "https:" ? https : http)
      .get(
        url,
        {
          // A shared agent could reuse a connection that was never checked.
          agent: false,
          lookup: lookupHost,
          signal,
          headers: { "User-Agent": "WorkBot", "Accept-Encoding": "identity" },
        },
        resolve,
      )
      .on("error", reject);
  });
}

async function readText(response: http.IncomingMessage): Promise<string> {
  const type = response.headers["content-type"] ?? "";
  if (!/^(text\/|application\/([\w.-]+\+)?(json|xml)\b)/i.test(type)) {
    response.destroy();
    throw new Error(`Cannot read ${type || "a page without a content type"}`);
  }
  if ((response.headers["content-encoding"] ?? "identity") !== "identity") {
    response.destroy();
    throw new Error("Cannot read a compressed page");
  }

  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of response) {
    chunks.push(chunk);
    bytes += chunk.length;
    // Leaving the loop closes the connection.
    if (bytes >= maxBytes) break;
  }
  const body = decoder(type).decode(Buffer.concat(chunks));

  const text = /html/i.test(type) ? htmlToText(body) : body.trim();
  if (text.length <= maxCharacters && bytes < maxBytes) return text;
  return `${text.slice(0, maxCharacters)}\n[Cut here: the page is longer]`;
}

function decoder(type: string): TextDecoder {
  try {
    return new TextDecoder(/charset="?([\w-]+)/i.exec(type)?.[1]);
  } catch {
    return new TextDecoder();
  }
}

const entities: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: " ",
};

// ponytail: patterns, not an HTML parser, so links, tables and rare entities
// are lost. Use a parser if models misread pages. Each pattern also matches an
// unclosed tag up to the end, or a hostile page could make it scan for minutes.
export function htmlToText(html: string): string {
  const title = /<title\b[^>]{0,200}>([^<]*)/i.exec(html)?.[1] ?? "";
  const body = html
    .replace(
      /<!--[^]*?(?:-->|$)|<(script|style|noscript|template|svg|title|head)\b[^]*?(?:(?=<\/\1\b)|$)/gi,
      "",
    )
    .replace(
      /<\/?(?:p|div|br|li|ul|ol|tr|h[1-6]|section|article|header|footer|main|nav|pre|blockquote)\b[^>]*(?:>|$)/gi,
      "\n",
    )
    .replace(/<[a-z/!?][^>]*(?:>|$)/gi, "");
  return `${title}\n${body}`
    .replace(
      /&(?:#(\d{1,7})|#x([\da-f]{1,6})|(\w{1,8}));/gi,
      (all, dec, hex, name) => {
        if (name) return entities[name.toLowerCase()] ?? all;
        const code = dec ? Number(dec) : parseInt(hex, 16);
        return code <= 0x10ffff ? String.fromCodePoint(code) : all;
      },
    )
    .replace(/[^\S\n]+/g, " ")
    .replace(/\s*\n\s*/g, "\n")
    .trim();
}

const searchResultsSchema = z.object({
  web: z
    .object({
      results: z.array(
        z.object({
          title: z.string(),
          url: z.string(),
          description: z.string().default(""),
        }),
      ),
    })
    .optional(),
});

/**
 * Searches with Brave and returns up to 5 results as text: title, address and
 * extract. https://api-dashboard.search.brave.com/api-reference/web/search/get
 */
export async function searchWeb(query: string, key: string): Promise<string> {
  const results = await findPages(query, key);
  if (!results.length) return "No results";
  return results
    .map(({ title, url, description }) =>
      [title, url, description].filter(Boolean).join("\n"),
    )
    .join("\n\n");
}

/** What searchWeb finds, as data: up to 5 pages, the best match first. */
export async function findPages(query: string, key: string) {
  const url = new URL("https://api.search.brave.com/res/v1/web/search");
  url.search = new URLSearchParams({
    q: query,
    count: "5",
    result_filter: "web",
    text_decorations: "false",
  }).toString();
  const response = await fetch(url, {
    headers: { Accept: "application/json", "X-Subscription-Token": key },
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`Brave Search answered ${response.status}`);
  const { web } = searchResultsSchema.parse(await response.json());
  return web?.results ?? [];
}
