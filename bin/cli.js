#!/usr/bin/env node
/**
 * 耗材套包卡组谜题器 - CLI 入口
 */

import { createGameUI, GameMode } from '../src/cli/game-ui.js';

async function main() {
  const ui = createGameUI();

  console.log(chalk.bold.cyan(`
  ╔═══════════════════════════════════════════════════════╗
  ║     耗材套包卡组谜题器 - CLI 游戏                    ║
  ║     医用耗材合规组合训练系统                         ║
  ╚═══════════════════════════════════════════════════════╝
  `));

  while (true) {
    const mode = await ui.showMainMenu();

    switch (mode) {
      case GameMode.TUTORIAL:
        await ui.runTutorial();
        break;
      case GameMode.PLAY:
        await ui.runGame();
        break;
      case GameMode.VIEW_STATS:
        await ui.showStats();
        break;
      case GameMode.EXIT:
        console.log(chalk.green('\n  感谢游玩！再见！\n'));
        process.exit(0);
      default:
        break;
    }
  }
}

// Import chalk for colors
import chalk from 'chalk';

main().catch(err => {
  console.error(chalk.red('\n  错误：'), err.message);
  process.exit(1);
});