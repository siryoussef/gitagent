import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync, existsSync, cpSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { exportToAntigravity } from '../adapters/antigravity.js';
import { AgentManifest } from '../utils/loader.js';
import { error, info } from '../utils/format.js';
import { antigravityMemory } from '../utils/memory-sync.js';

export interface AntigravityRunOptions {
  prompt?: string;
}

/**
 * Run a gitagent agent using Antigravity CLI.
 */
export function runWithAntigravity(agentDir: string, manifest: AgentManifest, options: AntigravityRunOptions = {}): void {
  const exp = exportToAntigravity(agentDir);

  // Create a temporary workspace
  const workspaceDir = join(tmpdir(), `gitagent-antigravity-${randomBytes(4).toString('hex')}`);
  const agentBaseDir = join(workspaceDir, 'agent');
  mkdirSync(agentBaseDir, { recursive: true });

  // 1. Write agent/instructions.md
  writeFileSync(join(agentBaseDir, 'instructions.md'), exp.instructions, 'utf-8');

  // 2. Write knowledge files
  const knowledgeDir = join(agentBaseDir, 'knowledge');
  if (exp.knowledge.length > 0) {
    mkdirSync(knowledgeDir, { recursive: true });
    for (const file of exp.knowledge) {
      writeFileSync(join(knowledgeDir, file.name), file.content, 'utf-8');
    }
  }

  // 3. Write skills files
  const skillsDir = join(agentBaseDir, 'skills');
  if (exp.skills.length > 0) {
    mkdirSync(skillsDir, { recursive: true });
    for (const skill of exp.skills) {
      writeFileSync(join(skillsDir, skill.name), skill.content, 'utf-8');
    }
  }

  // 4. Copy hooks directory if it exists (Antigravity might use them too)
  const hooksDir = join(agentDir, 'hooks');
  if (existsSync(hooksDir)) {
    cpSync(hooksDir, join(agentBaseDir, 'hooks'), { recursive: true });
  }

  // 5. Memory Export (agent memory/ -> workspace agent/memory/)
  antigravityMemory.export(agentDir, workspaceDir);

  info(`Workspace prepared at ${workspaceDir}`);
  info(`  agent/instructions.md, agent/knowledge/, agent/skills/`);

  const args: string[] = ['chat', '-m', 'agent'];
  if (options.prompt) {
    args.push(options.prompt);
  }

  info(`Launching Antigravity agent "${manifest.name}"...`);

  const result = spawnSync('antigravity', args, {
    stdio: 'inherit',
    cwd: workspaceDir,
    env: { ...process.env },
  });

  // 6. Memory Sync (workspace agent/memory/ -> agent memory/)
  antigravityMemory.sync(workspaceDir, agentDir);

  // Cleanup temp workspace
  try { rmSync(workspaceDir, { recursive: true, force: true }); } catch { /* ignore */ }

  if (result.error) {
    error(`Failed to launch antigravity: ${result.error.message}`);
    process.exit(1);
  }

  process.exit(result.status ?? 0);
}
