/**
 * 构建脚本 - 使用 esbuild 打包项目
 * 输出 CJS 格式，通过 .cjs 文件避免 ESM/CJS 冲突
 */
import * as esbuild from 'esbuild';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = join(__dirname, '..');

const isWatch = process.argv.includes('--watch');
const isDev = process.argv.includes('--dev');

const buildOptions = {
  entryPoints: [join(projectRoot, 'bin', 'cli.js')],
  bundle: true,
  platform: 'node',
  target: 'node18',
  outfile: join(projectRoot, 'dist', 'cli.cjs'),
  format: 'cjs',
  sourcemap: isDev,
  minify: !isDev,
  packages: 'external',
  logLevel: 'info',
  metafile: true,
};

async function build() {
  try {
    if (isWatch) {
      const ctx = await esbuild.context(buildOptions);
      await ctx.watch();
      console.log('Watching for changes...');
    } else {
      const result = await esbuild.build(buildOptions);

      if (result.metafile) {
        const outputs = Object.keys(result.metafile.outputs);
        for (const output of outputs) {
          const info = result.metafile.outputs[output];
          console.log(`${output}: ${(info.byteSize / 1024).toFixed(2)} KB`);
        }
      }

      console.log('Build completed successfully!');
    }
  } catch (error) {
    console.error('Build failed:', error);
    process.exit(1);
  }
}

build();