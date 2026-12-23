import fs from 'node:fs';
import path from 'node:path';
import type { Boot, Champion, Enchant, Item, Rune } from '../src/engine/types.ts';

const dataDir = path.resolve(process.cwd(), 'src', 'data');
const DDRAGON_VERSION = '16.24.1';

function loadJson<T>(filename: string): T {
  return JSON.parse(fs.readFileSync(path.join(dataDir, filename), 'utf8')) as T;
}

const champions = loadJson<Champion[]>('champions.json');
const items = loadJson<Item[]>('items.json');
const boots = loadJson<Boot[]>('boots.json');
const enchants = loadJson<Enchant[]>('enchants.json');
const runes = loadJson<Rune[]>('runes.json');

interface AssetCheck {
  group: string;
  id: string;
  url: string;
}

const checks: AssetCheck[] = [];

for (const c of champions) {
  checks.push({
    group: 'portrait',
    id: c.id,
    url:
      c.avatarUrl ||
      `https://ddragon.leagueoflegends.com/cdn/${DDRAGON_VERSION}/img/champion/${c.ddragonKey}.png`,
  });
  checks.push({
    group: 'splash',
    id: c.id,
    url:
      c.splashUrl ||
      `https://ddragon.leagueoflegends.com/cdn/img/champion/splash/${c.ddragonKey}_0.jpg`,
  });
}

for (const i of items) {
  checks.push({ group: 'item', id: i.id, url: i.iconUrl });
}
for (const b of boots) {
  checks.push({ group: 'boot', id: b.id, url: b.iconUrl });
}
for (const e of enchants) {
  checks.push({ group: 'enchant', id: e.id, url: e.iconUrl });
}
for (const r of runes) {
  checks.push({ group: 'rune', id: r.id, url: r.iconUrl });
}

async function checkUrl(
  entry: AssetCheck,
  attempts = 3,
): Promise<{ entry: AssetCheck; ok: boolean; status: number }> {
  const headers = { 'User-Agent': 'Mozilla/5.0 (compatible; RiftDiffAssetCheck/1.0)' };
  for (let attempt = 0; attempt < attempts; attempt++) {
    if (attempt > 0) {
      await new Promise((resolve) => setTimeout(resolve, 600 * attempt));
    }
    try {
      let res = await fetch(entry.url, {
        method: 'HEAD',
        headers,
        signal: AbortSignal.timeout(12000),
      });
      if (!res.ok && (res.status === 405 || res.status === 403 || res.status === 502 || res.status === 503)) {
        res = await fetch(entry.url, {
          method: 'GET',
          headers,
          signal: AbortSignal.timeout(15000),
        });
        await res.body?.cancel();
      }
      if (res.ok) return { entry, ok: true, status: res.status };
      if (attempt === attempts - 1) return { entry, ok: false, status: res.status };
    } catch {
      if (attempt === attempts - 1) {
        try {
          const res = await fetch(entry.url, {
            method: 'GET',
            headers,
            signal: AbortSignal.timeout(15000),
          });
          await res.body?.cancel();
          if (res.ok) return { entry, ok: true, status: res.status };
          return { entry, ok: false, status: res.status };
        } catch {
          return { entry, ok: false, status: 0 };
        }
      }
    }
  }
  return { entry, ok: false, status: 0 };
}

async function main() {
  console.log(`=== RiftDiff Asset Verifier (${checks.length} URLs) ===`);
  const concurrency = 16;
  const results: Awaited<ReturnType<typeof checkUrl>>[] = [];

  for (let i = 0; i < checks.length; i += concurrency) {
    const batch = checks.slice(i, i + concurrency);
    const out = await Promise.all(batch.map((entry) => checkUrl(entry, 2)));
    results.push(...out);
  }

  // Re-testa sequencialmente eventuais resets transitórios de CDN (ex: game.gtimg.cn)
  for (let i = 0; i < results.length; i++) {
    if (!results[i].ok) {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      results[i] = await checkUrl(results[i].entry, 3);
    }
  }

  const failures = results.filter((r) => !r.ok);
  const byGroup: Record<string, { ok: number; fail: number }> = {};
  for (const r of results) {
    byGroup[r.entry.group] ??= { ok: 0, fail: 0 };
    if (r.ok) byGroup[r.entry.group].ok += 1;
    else byGroup[r.entry.group].fail += 1;
  }

  console.log('Resumo por grupo:', byGroup);

  if (failures.length > 0) {
    console.error(`\n✗ ${failures.length} URLs falharam:`);
    for (const f of failures) {
      console.error(`  [${f.entry.group}] ${f.entry.id} -> HTTP ${f.status} | ${f.entry.url}`);
    }
    process.exit(1);
  }

  console.log(`\n✓ 100% dos ${results.length} assets retornaram HTTP 200!`);
}

main();
