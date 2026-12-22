import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { isIP } from 'node:net';
import { join } from 'node:path';
import { domainToASCII } from 'node:url';

const categories = new Set([
  'cloudflare', 'github', 'youtube', 'ru-available-only-inside',
  'aws', 'aws-cn', 'kakao', 'akamai', 'amazon', 'amazontrust', 'steam',
]);
const steamDomains = [
  'dota2.com', 'playartifact.com', 's.team', 'steam.tv', 'steam-chat.com',
  'steamcommunity.com', 'steamcontent.com', 'steamdeck.com', 'steamgames.com',
  'steamos.cloud', 'steampowered.com', 'steamserver.net', 'steamstatic.com',
  'steamusercontent.com', 'underlords.com', 'valve.net', 'valvesoftware.com',
  'steamchina.com',
];
// Steam-specific hosts on the CDN named in Steam Support's network requirements.
const steamCdnHosts = new Set([
  'steambroadcast.akamaized.net', 'steamcdn-a.akamaihd.net',
  'steamcommunity-a.akamaihd.net', 'steamcommunity-a.akamaihd.net.edgesuite.net',
  'steammobile.akamaized.net', 'steampipe-kr.akamaized.net',
  'steampipe-partner.akamaized.net', 'steampipe.akamaized.net',
  'steamstore-a.akamaihd.net', 'steamusercontent-a.akamaihd.net',
  'steamuserimages-a.akamaihd.net', 'steamvideo-a.akamaihd.net',
]);
const [geositePath, cloudflarePath, output = 'lists', ruPath, cloudfrontPath, amazonIpPath, valveIpPath] = process.argv.slice(2);
if (!geositePath || !cloudflarePath) {
  throw new Error('Usage: node scripts/generate.mjs geosite.dat cloudflare.txt [output] [ru.txt] [cloudfront.txt] [ip-ranges.json] [valve-prefixes.json]');
}

// GeoSiteList, GeoSite and Domain are nested protobuf messages.
function* fields(bytes) {
  let offset = 0;
  function varint() {
    let value = 0;
    for (let shift = 0; shift <= 28 && offset < bytes.length; shift += 7) {
      const byte = bytes[offset++];
      value += (byte & 127) * 2 ** shift;
      if (byte < 128 && value <= 0xffffffff) return value;
    }
    throw new Error('Invalid protobuf varint');
  }

  while (offset < bytes.length) {
    const tag = varint();
    const number = tag >>> 3;
    const wire = tag & 7;
    if (!number) throw new Error('Invalid protobuf field number');
    if (wire === 0) {
      yield [number, varint()];
    } else if (wire === 2) {
      const length = varint();
      if (length > bytes.length - offset) throw new Error('Truncated protobuf field');
      yield [number, bytes.subarray(offset, offset + length)];
      offset += length;
    } else {
      throw new Error(`Unexpected protobuf wire type ${wire}`);
    }
  }
}

const lists = new Map();
for (const [field, site] of fields(readFileSync(geositePath))) {
  if (field !== 1) continue;
  const siteFields = fields(site);
  let category;
  const domains = [];
  for (const [number, value] of siteFields) {
    if (number === 1) category = value.toString('utf8').toLowerCase();
    if (number === 2) domains.push(value);
  }
  if (!categories.has(category)) continue;

  const lines = new Set();
  const unsupported = { keyword: 0, regexp: 0 };
  for (const entry of domains) {
    let type = 0;
    let value;
    for (const [number, data] of fields(entry)) {
      if (number === 1) type = data;
      if (number === 2) value = data.toString('utf8');
    }
    if (type === 0 || type === 1) {
      unsupported[type === 0 ? 'keyword' : 'regexp']++;
      continue;
    }
    if (type !== 2 && type !== 3) throw new Error(`Unknown GeoSite rule type ${type}`);
    if (!value || /[\s/:#?@%\\]/u.test(value)) throw new Error(`Invalid domain in ${category}: ${value}`);
    const domain = domainToASCII(value).replace(/\.$/, '').toLowerCase();
    if (domain.length > 253 || !domain.split('.').every(label => /^[a-z0-9_][a-z0-9_-]{0,62}$/.test(label))) {
      throw new Error(`Invalid domain in ${category}: ${value}`);
    }
    if (category === 'steam') {
      if (steamCdnHosts.has(domain)) {
        lines.add(`^${domain}`);
        continue;
      }
      if (!steamDomains.some(root => domain === root || domain.endsWith(`.${root}`))) continue;
    }
    lines.add(type === 3 ? `^${domain}` : domain);
  }
  if (unsupported.keyword || unsupported.regexp) {
    console.warn(`${category}: skipped ${unsupported.keyword} keyword and ${unsupported.regexp} regexp rules`);
    if (category === 'ru-available-only-inside') {
      throw new Error('Cannot publish a partial exclusion list');
    }
  }
  if (lists.has(category)) throw new Error(`Duplicate GeoSite category: ${category}`);
  lists.set(category, lines);
}

for (const category of categories) {
  if (!lists.get(category)?.size) throw new Error(`Missing or empty GeoSite category: ${category}`);
}

const aws = lists.get('aws');
for (const domain of lists.get('aws-cn')) aws.add(domain);
lists.delete('aws-cn');

function readCidrs(path, category) {
  const lines = readFileSync(path, 'utf8').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
  return validateCidrs(lines, category);
}

function validateCidrs(lines, category) {
  const cidrs = new Set(lines);
  if (!cidrs.size) throw new Error(`Empty ${category} GeoIP list`);
  for (const line of cidrs) {
    const match = /^([^/]+)\/(0|[1-9][0-9]{0,2})$/.exec(line);
    const version = match && isIP(match[1]);
    if (!version || Number(match[2]) > (version === 4 ? 32 : 128)) {
      throw new Error(`Invalid ${category} CIDR: ${line}`);
    }
  }
  return cidrs;
}

const ipLists = new Map([['cloudflare', readCidrs(cloudflarePath, 'Cloudflare')]]);
if (ruPath) ipLists.set('ru', readCidrs(ruPath, 'RU'));
if (cloudfrontPath) ipLists.set('cloudfront', readCidrs(cloudfrontPath, 'CloudFront'));
if (amazonIpPath) {
  const { prefixes, ipv6_prefixes: ipv6Prefixes } = JSON.parse(readFileSync(amazonIpPath, 'utf8'));
  const ipv4 = validateCidrs(prefixes.filter(entry => entry.service === 'AMAZON').map(entry => entry.ip_prefix), 'Amazon IPv4');
  const ipv6 = validateCidrs(ipv6Prefixes.filter(entry => entry.service === 'AMAZON').map(entry => entry.ipv6_prefix), 'Amazon IPv6');
  ipLists.set('amazon', new Set([...ipv4, ...ipv6]));
}
if (valveIpPath) {
  const { status, data } = JSON.parse(readFileSync(valveIpPath, 'utf8'));
  if (status !== 'ok' || String(data?.resource).replace(/^AS/i, '') !== '32590') {
    throw new Error('Unexpected RIPEstat response for Valve AS32590');
  }
  ipLists.set('valve', validateCidrs(data.prefixes.map(entry => entry.prefix), 'Valve AS32590'));
}

mkdirSync(output, { recursive: true });
for (const [prefix, entries] of [['geosite', lists], ['geoip', ipLists]]) {
  for (const [category, lines] of entries) {
    const filename = `${prefix}-${category}.list`;
    writeFileSync(join(output, filename), [...lines].sort().join('\n') + '\n');
    console.log(`${filename}: ${lines.size} entries`);
  }
}
