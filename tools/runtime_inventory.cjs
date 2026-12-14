// Runtime closure used by both the loading screen and Yandex archive builder.
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const root = path.resolve(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');
const html = read('index.html');
const pageFiles = new Set(['index.html']);
for (const match of html.matchAll(/(?:src|href)="([^"?#]+)(?:[^"\s]*)"/g)) {
  const file = match[1];
  if (/\.(js|css)$/.test(file) && !file.startsWith('/') && !file.startsWith('data:')) pageFiles.add(file);
}
const backgroundRequests = new Set();
const context = { window: {}, URLSearchParams, Image: class {
  set src(url) { backgroundRequests.add(url); }
} };
for (const file of ['js/config/image-paths.js', 'food-catalog.js', 'world-catalog.js', 'js/config/game-config.js',
  'js/config/planet-campaign.js', 'js/core/game-assets.js', 'js/core/audio.js']) vm.runInNewContext(read(file), context);
const resolve = source => context.window.SlimeAssetPaths.resolve(source).split(/[?#]/)[0];
const sources = [...pageFiles].filter(p => !/image-paths|boot-manifest/.test(p)).map(read).join('\n');
const explicit = new Set(context.window.SLIME_FOOD_CATALOG.map(f => resolve(f.image)));
const planetArt = new Set(context.window.SlimePlanetCampaign.planets.flatMap(planet => Object.values(planet.frames).map(resolve)));
for (const file of planetArt) explicit.add(file);
for (const world of context.window.SlimeWorldCatalog.defaults().worlds) {
  for (const block of world.blocks) if (block.image) explicit.add(resolve(block.image));
}
for (const [id, names] of Object.entries(context.window.SlimeGameConfig.WORLD_SPRITE_NAMES)) {
  for (const name of names) explicit.add(resolve(context.window.SlimeWorldCatalog.assetSource(id, name)));
}
for (const { worldId } of context.window.SlimePlanetCampaign.planets) {
  context.window.SlimeGameAssets.ensureWorldBackgroundLayers(worldId);
}
for (const url of backgroundRequests) explicit.add(resolve(url));
for (const file of context.window.SlimeAudio.assetPaths()) explicit.add(resolve(file));
const walk = dir => fs.readdirSync(path.join(root, dir), {withFileTypes:true}).flatMap(e => e.isDirectory() ? walk(`${dir}/${e.name}`) : [`${dir}/${e.name}`]);
const files = walk('assets');
const reactiveWardrobeFolder = 'assets/ui/wardrobe/reactive/';
const dynamicFolders = [reactiveWardrobeFolder, 'assets/ui/icons/', 'assets/ui/combo/', 'assets/worlds/magma/effects/geyser/'];
const dynamicSprites = /^assets\/worlds\/[^/]+\/hazards\/[^/]+\.webp$/;
// The new kits are preloaded per selected world, not on the opening screen.
const planetHazardArt = dynamicSprites;
const included = files.filter(file => {
  if (/^assets\/worlds\/magma\/hazards\/caldera-crystal-(?:bomb|vent|spires|heart|candy|shard)\.webp$/.test(file)) return false;
  // Source art from the retired versions is kept in Git, not in the boot pack.
  if (/^assets\/worlds\/magma\/hazards\/mint-(?:caldera-lens|caldera-ring|chip|eruption|heart|monolith|needle|outgrowth|vein)\.webp$/.test(file)) return false;
  if (/^assets\/ui\/wardrobe\/reactive\/legacy-makeup-(?:icon|lash|lip)\.webp$/.test(file)) return false;
  if (resolve(file) !== file) return false; // Keep only the current runtime variant.
  if (file.startsWith('assets/audio/credits/')) return true;
  if (/^assets\/(?:audio|backgrounds|world\d+|Мир \d+|ui\/(?:world-icons|portals))\//.test(file)) {
    return explicit.has(file) || sources.includes(file);
  }
  const name = path.posix.basename(file), stem = name.replace(/\.[^.]+$/, '');
  return explicit.has(file) || sources.includes(file) || sources.includes(name)
    || sources.includes(`'${stem}'`) || dynamicSprites.test(file) || dynamicFolders.some(dir => file.startsWith(dir));
});
const soundFolders = new Set(included.filter(file => file.startsWith('assets/audio/')).map(file => path.posix.dirname(file)));
for (const file of files) {
  if (!included.includes(file) && soundFolders.has(path.posix.dirname(file))
    && /(?:credits|licen[cs]e)\.(?:txt|md)$/i.test(file)) included.push(file);
}
// Ship the matching license when a locally hosted font enters the runtime.
for (const file of [...included]) {
  if (!/\.(ttf|woff2?)$/.test(file)) continue;
  const license = path.posix.join(path.posix.dirname(file), 'OFL.txt');
  if (fs.existsSync(path.join(root, license)) && !included.includes(license)) included.push(license);
}
for (const file of explicit) if (!fs.existsSync(path.join(root, file))) throw new Error(`Missing catalog asset: ${file}`);
const assets = included.map(file => ({url:file, bytes:fs.statSync(path.join(root, file)).size,
  ...(planetArt.has(file) || planetHazardArt.test(file) || /\/ui\/background\.webp$/.test(file) || file.startsWith('assets/worlds/asteroid/background/') || file.startsWith(reactiveWardrobeFolder) || file.startsWith('assets/ui/wardrobe/fx/') || file.startsWith('assets/ui/wardrobe/capsule-') || file.startsWith('assets/ui/wardrobe/pad/') || file.startsWith('assets/ui/wardrobe/relief/') || file.startsWith('assets/ui/wardrobe/workbench/') || /\/(?:powers\/[^/]+|worlds\/[^/]+)\/audio\//.test(file) || file.startsWith('assets/audio/mining-toy/') ? {lazy:true} : {})}));
const revision = context.window.SlimeGameConfig.ASSET_REVISION;
if (process.argv.includes('--write')) {
  fs.writeFileSync(path.join(root, 'js/core/boot-manifest.js'), `// Generated by tools/runtime_inventory.cjs; excludes source artwork and drafts.\nwindow.SlimeBootManifest = ${JSON.stringify({revision, assets})};\n`);
}
process.stdout.write(JSON.stringify({pageFiles:[...pageFiles], assets, revision, aliases:context.window.SlimeAssetPaths.entries()}));
