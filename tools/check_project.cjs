#!/usr/bin/env node
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const suites = {
  gameplay: [
    'test_cosmos_orbit_visuals.cjs',
    'test_mass_effects.cjs',
    'test_ore_transfer.cjs',
    'test_block_break_feedback.cjs',
    'test_destruction_budget.cjs',
    'test_ultimate_stages.cjs',
    'test_elemental_ultimates.cjs',
    'test_infinity_hitboxes.cjs',
    'test_planet_hazards.cjs',
  ],
  campaign: [
    'test_slime_progression.cjs',
    'test_home_reward_flight.cjs',
    'test_tutorial_descent.cjs',
    'test_campaign_depths.cjs',
    'test_magma_labyrinth.cjs',
  ],
  ui: ['test_tap_effects_698.cjs', 'test_daily_rewards_684.cjs'],
  assets: ['test_runtime_asset_closure.cjs', 'test_optimization.cjs', 'test_frame_pressure.cjs'],
};

const profile = process.argv[2] || 'quick';
const valid = [...Object.keys(suites), 'quick', 'release'];
if (!valid.includes(profile)) {
  console.error(`Use node tools/check_project.cjs [${valid.join('|')}]`);
  process.exit(2);
}

const checks = [
  ['--check', 'game.js'],
  ['--check', 'js/config/laboratory.js'],
  ...(suites[profile] || Object.values(suites).flat()).map(file => [`tools/${file}`]),
];
if (profile === 'release') checks.push(['--check', 'dist/yandex/game-runtime.js']);

for (const args of checks) {
  const result = spawnSync(process.execPath, args, { cwd: root, stdio: 'inherit' });
  if (result.status !== 0) {
    console.error(`Check failed: node ${args.join(' ')}`);
    if (result.error) console.error(result.error.message);
    process.exit(result.status || 1);
  }
}
console.log(`${profile}: ${checks.length} checks passed`);
