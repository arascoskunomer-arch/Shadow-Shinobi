import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT = process.cwd();
const OUT = join(ROOT, 'assets/audio/kenney-ui');
const BASE = 'https://raw.githubusercontent.com/Calinou/kenney-ui-audio/master';
const LICENSE_URL = BASE + '/LICENSE.txt';
const names = [
  'click1.wav','click2.wav','click3.wav','click4.wav','click5.wav',
  'mouseclick1.wav','mouserelease1.wav',
  'rollover1.wav','rollover2.wav','rollover3.wav','rollover4.wav','rollover5.wav','rollover6.wav',
  ...Array.from({length:21},(_,i)=>'switch'+(i+1)+'.wav')
];
const headers = { 'User-Agent': 'ShadowShinobi/0.13 (https://github.com/arascoskunomer-arch/Shadow-Shinobi; Kenney CC0 UI audio)' };
await mkdir(OUT, { recursive: true });
const manifest = {
  creator: 'Kenney',
  source: 'https://github.com/Calinou/kenney-ui-audio',
  originalPack: 'https://kenney.nl/assets/ui-audio',
  license: 'CC0 1.0',
  files: []
};
for (const name of names) {
  const url = BASE + '/addons/kenney_ui_audio/' + name;
  const response = await fetch(url, { headers });
  if (!response.ok) throw new Error(`Kenney UI sound download failed: ${name} (${response.status})`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (bytes.length < 1000) throw new Error(`Kenney UI sound is unexpectedly small: ${name}`);
  await writeFile(join(OUT, name), bytes);
  manifest.files.push({ path: `assets/audio/kenney-ui/${name}`, bytes: bytes.length });
}
const licenseResponse = await fetch(LICENSE_URL, { headers });
if (!licenseResponse.ok) throw new Error('Kenney CC0 license text could not be downloaded.');
await writeFile(join(OUT, 'LICENSE.txt'), await licenseResponse.text());
await writeFile(join(OUT, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log(`Downloaded ${manifest.files.length} Kenney CC0 UI sounds.`);
