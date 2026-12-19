import { createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const ROOT = process.cwd();
const BASE = 'https://api.polyhaven.com';
const UA = 'ShadowShinobi/0.13 (https://github.com/arascoskunomer-arch/Shadow-Shinobi; CC0 game texture sync)';
const ASSETS = [
  { id: 'forest_ground_06', key: 'forest_ground', resolution: '2k' },
  { id: 'aerial_beach_01', key: 'sand_path', resolution: '2k' },
  { id: 'japanese_cedar_bark', key: 'cedar_bark', resolution: '2k' },
  { id: 'mossy_rock', key: 'moss', resolution: '2k' },
  { id: 'jogging_melange', key: 'dark_cloth', resolution: '1k' },
  { id: 'jersey_melange', key: 'red_cloth', resolution: '1k' },
  { id: 'japanese_cedar_planks', key: 'temple_wood', resolution: '1k' },
  { id: 'mossy_cobblestone', key: 'worn_stone', resolution: '2k' }
];
const MAPS = {
  albedo: ['diff', 'diffuse', 'albedo', 'basecolor', 'base_color'],
  normal: ['nor_gl', 'normal_gl', 'normal', 'nor'],
  roughness: ['rough', 'roughness']
};
const manifest = {
  library: 'Poly Haven',
  assetLicense: 'CC0 1.0',
  apiCredit: 'Poly Haven (https://polyhaven.com)',
  files: {},
  sources: []
};

async function getJson(url) {
  const response = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!response.ok) throw new Error(`Poly Haven API ${response.status}: ${url}`);
  return response.json();
}
function collectFiles(value, path = [], output = []) {
  if (!value || typeof value !== 'object') return output;
  if (typeof value.url === 'string') {
    output.push({ path, ...value });
    return output;
  }
  for (const [key, child] of Object.entries(value)) collectFiles(child, [...path, key], output);
  return output;
}
function chooseMap(root, aliases, preferredResolution) {
  const files = collectFiles(root);
  const matches = files.filter(file => {
    const p = file.path.map(String).map(s => s.toLowerCase());
    return aliases.some(alias => p.includes(alias));
  });
  const resolutionOrder = preferredResolution === '2k' ? ['2k', '1k', '4k'] : ['1k', '2k', '4k'];
  const formatOrder = ['jpg', 'png'];
  for (const resolution of resolutionOrder) {
    for (const format of formatOrder) {
      const match = matches.find(file => {
        const p = file.path.map(String).map(s => s.toLowerCase());
        return p.includes(resolution) && p.includes(format);
      });
      if (match) return match;
    }
  }
  return null;
}
async function downloadFile(url, expectedMd5) {
  const response = await fetch(url, { headers: { 'User-Agent': UA } });
  if (!response.ok) throw new Error(`Texture download failed ${response.status}: ${url}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (expectedMd5) {
    const actual = createHash('md5').update(bytes).digest('hex');
    if (actual.toLowerCase() !== expectedMd5.toLowerCase()) throw new Error(`Checksum mismatch for ${url}`);
  }
  return bytes;
}

await mkdir(join(ROOT, 'assets/textures'), { recursive: true });
let downloaded = 0;
for (const asset of ASSETS) {
  const [filesPayload, infoPayload] = await Promise.all([
    getJson(`${BASE}/files/${asset.id}`),
    getJson(`${BASE}/info/${asset.id}`).catch(() => ({}))
  ]);
  const fileRoot = filesPayload.data && typeof filesPayload.data === 'object' ? filesPayload.data : filesPayload;
  const info = infoPayload.data && typeof infoPayload.data === 'object' ? infoPayload.data : infoPayload;
  const urls = {};
  for (const [suffix, aliases] of Object.entries(MAPS)) {
    const source = chooseMap(fileRoot, aliases, asset.resolution);
    if (!source) continue;
    const extension = new URL(source.url).pathname.toLowerCase().endsWith('.png') ? 'png' : 'jpg';
    const relative = `assets/textures/${asset.key}_${suffix}.${extension}`;
    const bytes = await downloadFile(source.url, source.md5);
    await mkdir(dirname(join(ROOT, relative)), { recursive: true });
    await writeFile(join(ROOT, relative), bytes);
    manifest.files[`${asset.key}_${suffix}`] = relative;
    urls[suffix] = { path: relative, bytes: bytes.length, md5: source.md5 || null, url: source.url };
    downloaded += bytes.length;
  }
  manifest.sources.push({
    id: asset.id,
    name: info.name || asset.id,
    author: info.authors || {},
    page: `https://polyhaven.com/a/${asset.id}`,
    license: 'CC0 1.0',
    requestedResolution: asset.resolution,
    maps: urls
  });
}
await writeFile(join(ROOT, 'assets/textures/polyhaven-manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Downloaded ${Object.keys(manifest.files).length} Poly Haven PBR maps (${(downloaded / 1048576).toFixed(1)} MiB).`);
if (Object.keys(manifest.files).length < 12) throw new Error('Too few PBR maps downloaded; refusing to publish an incomplete texture set.');
