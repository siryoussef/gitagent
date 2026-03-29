import { existsSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';
import yaml from 'js-yaml';

export interface HookConfig {
  script: string;
  description?: string;
  runtime?: 'sh' | 'node';
}

export interface HooksYaml {
  hooks?: {
    on_start?: HookConfig[];
    pre_tool?: HookConfig[];
    post_tool?: HookConfig[];
    on_error?: HookConfig[];
  };
}

export type HookEvent = 'on_start' | 'pre_tool' | 'post_tool' | 'on_error';

export class HookRunner {
  private hooks: Record<string, HookConfig[]> = {};

  constructor(private agentDir: string) {
    this.agentDir = resolve(agentDir);
    const hooksPath = join(this.agentDir, 'hooks', 'hooks.yaml');
    if (existsSync(hooksPath)) {
      try {
        const content = readFileSync(hooksPath, 'utf-8');
        const config = yaml.load(content) as HooksYaml;
        this.hooks = (config.hooks as Record<string, HookConfig[]>) || {};
      } catch (err) {
        console.warn('Failed to load hooks/hooks.yaml:', err);
      }
    }
  }

  public runHook(event: HookEvent, context: any): { allowed: boolean; modifiedContext?: any } {
    const hooks = this.hooks[event];
    if (!hooks || hooks.length === 0) return { allowed: true };

    let currentContext = { ...context };

    for (const hook of hooks) {
      const scriptPath = join(this.agentDir, 'hooks', hook.script);
      if (!existsSync(scriptPath)) {
        console.warn(`Hook script not found: ${scriptPath}`);
        continue;
      }

      const input = JSON.stringify(currentContext);
      const runtime = hook.runtime || (hook.script.endsWith('.js') ? 'node' : 'sh');

      const result = spawnSync(runtime, [scriptPath], {
        input,
        encoding: 'utf-8',
        stdio: ['pipe', 'pipe', 'inherit'],
      });

      if (result.status !== 0) {
        console.error(`Hook ${hook.script} failed with exit code ${result.status}`);
        return { allowed: false };
      }

      try {
        const output = JSON.parse(result.stdout.trim());
        if (output.action === 'block') {
          console.warn(`Hook ${hook.script} blocked the action: ${output.reason || 'No reason provided'}`);
          return { allowed: false };
        }
        if (output.action === 'modify' && output.args) {
          currentContext = { ...currentContext, ...output.args };
        }
      } catch {
        // Output not JSON, assume allowed with no modifications
      }
    }

    return { allowed: true, modifiedContext: currentContext };
  }
}
