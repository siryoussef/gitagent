import { Command } from 'commander';
import { resolve, join } from 'node:path';
import * as fs from 'node:fs';
import inquirer from 'inquirer';
import { error, heading, info, success } from '../utils/format.js';
import { antigravityMemory, openclawMemory } from '../utils/memory-sync.js';

export const memoryCommand = new Command('memory')
  .description('Manage agent shared memory');

memoryCommand
  .command('status')
  .description('List memory/runtime/ files with sizes')
  .option('-d, --dir <dir>', 'Agent directory', '.')
  .action((options: { dir: string }) => {
    const agentDir = resolve(options.dir);
    const runtimeDir = join(agentDir, 'memory', 'runtime');

    heading('Memory Status');
    if (!fs.existsSync(runtimeDir)) {
      info('No memory/runtime directory found.');
      return;
    }

    const files = fs.readdirSync(runtimeDir);
    if (files.length === 0) {
      info('Memory runtime is empty.');
      return;
    }

    for (const file of files) {
      const stats = fs.statSync(join(runtimeDir, file));
      console.log(`${file.padEnd(30)} ${(stats.size / 1024).toFixed(2)} KB`);
    }
  });

memoryCommand
  .command('sync')
  .description('Synchronize memory with an external workspace')
  .option('--from <adapter>', 'Sync FROM adapter to agent (antigravity, openclaw)')
  .option('--to <adapter>', 'Sync agent TO adapter (antigravity, openclaw)')
  .requiredOption('-w, --workspace <path>', 'Workspace directory')
  .option('-d, --dir <dir>', 'Agent directory', '.')
  .action((options: { from?: string; to?: string; workspace: string; dir: string }) => {
    const agentDir = resolve(options.dir);
    const workspaceDir = resolve(options.workspace);

    if (options.from) {
      heading(`Syncing FROM ${options.from}`);
      switch (options.from) {
        case 'antigravity':
          antigravityMemory.sync(workspaceDir, agentDir);
          break;
        case 'openclaw':
          openclawMemory.sync(workspaceDir, agentDir);
          break;
        default:
          error(`Unknown adapter: ${options.from}`);
          process.exit(1);
      }
      success('Sync complete.');
    } else if (options.to) {
      heading(`Syncing TO ${options.to}`);
      switch (options.to) {
        case 'antigravity':
          antigravityMemory.export(agentDir, workspaceDir);
          break;
        case 'openclaw':
          openclawMemory.export(agentDir, workspaceDir);
          break;
        default:
          error(`Unknown adapter: ${options.to}`);
          process.exit(1);
      }
      success('Export complete.');
    } else {
      error('Must specify either --from or --to');
      process.exit(1);
    }
  });

memoryCommand
  .command('clear')
  .description('Clear memory/runtime/ with confirmation')
  .option('-d, --dir <dir>', 'Agent directory', '.')
  .action(async (options: { dir: string }) => {
    const agentDir = resolve(options.dir);
    const runtimeDir = join(agentDir, 'memory', 'runtime');

    if (!fs.existsSync(runtimeDir)) {
      info('Memory runtime directory does not exist.');
      return;
    }

    const { confirm } = await inquirer.prompt([
      {
        type: 'confirm',
        name: 'confirm',
        message: 'Are you sure you want to clear the memory runtime?',
        default: false
      }
    ]);

    if (confirm) {
      const files = fs.readdirSync(runtimeDir);
      for (const file of files) {
        fs.unlinkSync(join(runtimeDir, file));
      }
      success('Memory runtime cleared.');
    } else {
      info('Memory clear aborted.');
    }
  });
