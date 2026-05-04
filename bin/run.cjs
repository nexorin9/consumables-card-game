#!/usr/bin/env node
/**
 * CLI 入口点 - 使用 tsx 运行 TypeScript 源码
 * 避免 esbuild CJS 打包的 chalk 兼容性问题
 */
const { spawn } = require('child_process');
const path = require('path');
const fs = require('fs');

// 获取项目根目录
function getProjectRoot() {
  return process.cwd();
}

const projectRoot = getProjectRoot();
const cliScript = path.join(projectRoot, 'bin', 'cli.js');

// 确保脚本存在
if (!fs.existsSync(cliScript)) {
  console.error(`错误：找不到 CLI 入口文件 ${cliScript}`);
  process.exit(1);
}

// 使用 tsx 运行 CLI
const child = spawn('npx', ['tsx', cliScript, ...process.argv.slice(2)], {
  stdio: 'inherit',
  shell: true,
  cwd: projectRoot
});

child.on('exit', (code) => {
  process.exit(code || 0);
});

child.on('error', (err) => {
  console.error('启动失败:', err);
  process.exit(1);
});