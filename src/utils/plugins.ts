import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import yaml from 'js-yaml';
import { loadFileIfExists } from './loader.js';

export interface PluginManifest {
  id: string;
  name: string;
  version: string;
  description: string;
  provides?: {
    tools?: boolean;
    skills?: boolean;
    hooks?: Record<string, any>;
    prompt?: string;
  };
}

export interface LoadedPlugin {
  manifest: PluginManifest;
  dir: string;
  tools: any[];
  skills: any[];
}

export function discoverPlugins(agentDir: string): LoadedPlugin[] {
  const plugins: LoadedPlugin[] = [];
  const pluginsDir = join(resolve(agentDir), 'plugins');

  if (!existsSync(pluginsDir)) return plugins;

  const entries = readdirSync(pluginsDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const pluginDir = join(pluginsDir, entry.name);
    const manifestPath = join(pluginDir, 'plugin.yaml');

    if (existsSync(manifestPath)) {
      try {
        const content = readFileSync(manifestPath, 'utf-8');
        const manifest = yaml.load(content) as PluginManifest;
        
        const tools = manifest.provides?.tools ? loadDeclarativeTools(pluginDir) : [];
        const skills = manifest.provides?.skills ? loadPluginSkills(pluginDir) : [];

        plugins.push({ manifest, dir: pluginDir, tools, skills });
      } catch (err) {
        console.warn(`Failed to load plugin at ${pluginDir}:`, err);
      }
    }
  }

  return plugins;
}

export function loadDeclarativeTools(pluginDir: string): any[] {
  const tools: any[] = [];
  const toolsDir = join(pluginDir, 'tools');
  if (!existsSync(toolsDir)) return tools;

  const files = readdirSync(toolsDir).filter(f => f.endsWith('.yaml') || f.endsWith('.yml'));
  for (const file of files) {
    const content = loadFileIfExists(join(toolsDir, file));
    if (content) {
      try {
        tools.push(yaml.load(content));
      } catch { /* skip */ }
    }
  }
  return tools;
}

function loadPluginSkills(pluginDir: string): any[] {
  const skills: any[] = [];
  const skillsDir = join(pluginDir, 'skills');
  if (!existsSync(skillsDir)) return skills;

  const entries = readdirSync(skillsDir, { withFileTypes: true });
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const skillMdPath = join(skillsDir, entry.name, 'SKILL.md');
    if (existsSync(skillMdPath)) {
      skills.push({
        name: entry.name,
        content: readFileSync(skillMdPath, 'utf-8'),
      });
    }
  }
  return skills;
}
