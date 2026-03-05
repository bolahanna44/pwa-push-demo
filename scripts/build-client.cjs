const { build } = require('esbuild');
const { mkdir } = require('fs/promises');

const buildClient = async () => {
  await mkdir('public/assets', { recursive: true });

  await build({
    entryPoints: ['client/main.ts'],
    bundle: true,
    outfile: 'public/assets/main.js',
    format: 'esm',
    target: ['es2020'],
    sourcemap: true,
    minify: true
  });

  await build({
    entryPoints: ['client/service-worker.ts'],
    bundle: true,
    outfile: 'public/service-worker.js',
    format: 'esm',
    target: ['es2020'],
    sourcemap: false,
    minify: true
  });

  console.log('Client assets built.');
};

buildClient().catch((error) => {
  console.error(error);
  process.exit(1);
});
