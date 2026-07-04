const esbuild = require('esbuild');

const production = process.argv.includes('--production');
const watch      = process.argv.includes('--watch');

const buildOptions = {
  entryPoints: ['src/extension.ts'],
  bundle:      true,
  outfile:     'out/extension.js',
  external:    ['vscode'],
  format:      'cjs',
  platform:    'node',
  sourcemap:   !production,
  minify:      production,
};

async function main() {
  const ctx = await esbuild.context(buildOptions);
  if (watch) {
    await ctx.watch();
    console.log('[spar] watching for changes...');
  } else {
    await ctx.rebuild();
    await ctx.dispose();
    console.log('[spar] build complete');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
