import { execFileSync } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';

const ROOT = process.cwd();
const OUT = join(ROOT, 'assets/audio/kenney-ui');
const PACKS = [
  {
    name: 'UI Audio',
    prefix: 'ui-',
    url: 'https://kenney.nl/media/pages/assets/ui-audio/490d233f68-1677590494/kenney_ui-audio.zip'
  },
  {
    name: 'Interface Sounds',
    prefix: 'interface-',
    url: 'https://kenney.nl/media/pages/assets/interface-sounds/fa43c1dd4d-1677589452/kenney_interface-sounds.zip'
  }
];
const manifest = { creator: 'Kenney', license: 'CC0 1.0', sources: PACKS.map(p => ({name:p.name,url:p.url,license:'CC0 1.0'})), files: [] };
await mkdir(OUT, { recursive: true });
for (const pack of PACKS) {
  const response = await fetch(pack.url, { headers: { 'User-Agent': 'ShadowShinobi/0.13 (https://github.com/arascoskunomer-arch/Shadow-Shinobi; CC0 game audio)' } });
  if (!response.ok) throw new Error(`Kenney pack download failed: ${pack.name} (${response.status})`);
  const zipPath = join('/tmp', `shadow-shinobi-${pack.prefix}.zip`);
  await writeFile(zipPath, Buffer.from(await response.arrayBuffer()));
  const entries = execFileSync('unzip', ['-Z1', zipPath], { encoding: 'utf8' }).split(/\r?\n/).filter(Boolean);
  const soundEntries = entries.filter(name => /\.ogg$/i.test(name) && !name.endsWith('/'));
  for (const entry of soundEntries) {
    const buffer = execFileSync('unzip', ['-p', zipPath, entry], { maxBuffer: 20 * 1024 * 1024 });
    const target = pack.prefix + basename(entry).replace(/[^a-zA-Z0-9._-]/g, '_');
    await writeFile(join(OUT, target), buffer);
    manifest.files.push({ path: `assets/audio/kenney-ui/${target}`, bytes: buffer.length, source: pack.name });
  }
  const licenseEntry = entries.find(name => /(^|\/)license\.txt$/i.test(name));
  if (licenseEntry) {
    const license = execFileSync('unzip', ['-p', zipPath, licenseEntry], { encoding: 'utf8' });
    await writeFile(join(OUT, pack.prefix + 'LICENSE.txt'), license);
  }
}
await writeFile(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Downloaded ${manifest.files.length} Kenney CC0 UI audio files.`);
if (manifest.files.length < 20) throw new Error('Kenney audio pack appears incomplete.');
