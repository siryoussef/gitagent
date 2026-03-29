import { existsSync, readFileSync, readdirSync, Dirent } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadAgentManifest } from '../utils/loader.js';
import { exportToGemini } from './gemini.js';

export interface AntigravityExport {
  instructions: string;              // agent/instructions.md
  knowledge: Array<{ name: string; content: string }>;  // agent/knowledge/
  skills: Array<{ name: string; content: string }>;     // agent/skills/
}

/**
 * Export a gitagent to Antigravity format.
 * Uses the standard Antigravity agent/ structure.
 */
export function exportToAntigravity(dir: string): AntigravityExport {
  const agentDir = resolve(dir);
  const gemini = exportToGemini(agentDir);
  
  const knowledge: Array<{ name: string; content: string }> = [];
  const skills: Array<{ name: string; content: string }> = [];

  // 1. Collect Knowledge Files (from knowledge/ documents)
  const knowledgeDir = join(agentDir, 'knowledge');
  if (existsSync(knowledgeDir)) {
    const files = readdirSync(knowledgeDir).filter((f: string) => f.endsWith('.md') || f.endsWith('.txt'));
    for (const file of files) {
      knowledge.push({
        name: file,
        content: readFileSync(join(knowledgeDir, file), 'utf-8')
      });
    }
  }

  // 2. Collect Skills (from skills/ directories)
  const skillsDir = join(agentDir, 'skills');
  if (existsSync(skillsDir)) {
    const skillDirs = readdirSync(skillsDir, { withFileTypes: true })
      .filter((d: Dirent) => d.isDirectory())
      .map((d: Dirent) => d.name);

    for (const skillName of skillDirs) {
      const skillPath = join(skillsDir, skillName, 'SKILL.md');
      if (existsSync(skillPath)) {
        skills.push({
          name: `${skillName}.md`,
          content: readFileSync(skillPath, 'utf-8')
        });
      }
    }
  }

  return {
    instructions: gemini.instructions,
    knowledge,
    skills
  };
}

/**
 * Export as a single string for CLI output.
 */
export function exportToAntigravityString(dir: string): string {
  const exp = exportToAntigravity(dir);
  const parts: string[] = [];

  parts.push('# === agent/instructions.md ===');
  parts.push(exp.instructions);

  if (exp.knowledge.length > 0) {
    parts.push('\n# === Knowledge Files ===');
    for (const f of exp.knowledge) {
      parts.push(`## agent/knowledge/${f.name}`);
      parts.push(f.content);
    }
  }

  if (exp.skills.length > 0) {
    parts.push('\n# === Skills ===');
    for (const s of exp.skills) {
      parts.push(`## agent/skills/${s.name}`);
      parts.push(s.content);
    }
  }

  return parts.join('\n');
}
