#!/usr/bin/env node

import { Command } from 'commander';
import { initCommand } from './commands/init.js';
import { validateCommand } from './commands/validate.js';
import { infoCommand } from './commands/info.js';
import { exportCommand } from './commands/export.js';
import { importCommand } from './commands/import.js';
import { installCommand } from './commands/install.js';
import { auditCommand } from './commands/audit.js';
import { skillsCommand } from './commands/skills.js';
import { runCommand } from './commands/run.js';
import { lyzrCommand } from './commands/lyzr.js';
import { registryCommand } from './commands/registry.js';
import { memoryCommand } from './commands/memory.js';

const program = new Command();

program
  .name('gitagent')
  .description('A framework-agnostic, git-native standard for defining AI agents')
  .version('0.1.0')
  .option('-r, --repo <url>', 'GitHub repository URL to clone and work on')
  .option('--pat <token>', 'GitHub Personal Access Token (or set GITHUB_TOKEN)')
  .option('--session <branch>', 'Resume an existing session branch')
  .option('-p, --prompt <text>', 'Single-shot prompt (skip REPL)')
  .option('--mcp <server>', 'Add an MCP server URL or command');

program.addCommand(initCommand);
program.addCommand(validateCommand);
program.addCommand(infoCommand);
program.addCommand(exportCommand);
program.addCommand(importCommand);
program.addCommand(installCommand);
program.addCommand(auditCommand);
program.addCommand(skillsCommand);
program.addCommand(runCommand);
program.addCommand(lyzrCommand);
program.addCommand(registryCommand);
program.addCommand(memoryCommand);

program.parse();
