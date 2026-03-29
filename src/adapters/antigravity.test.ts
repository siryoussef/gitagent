import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

import { exportToAntigravity, exportToAntigravityString } from './antigravity.js';

function makeAgentDir(opts: {
  name?: string;
  description?: string;
  knowledge?: Array<{ name: string; content: string }>;
  skills?: Array<{ name: string; content: string }>;
}): string {
  const dir = mkdtempSync(join(tmpdir(), 'gitagent-antigravity-test-'));

  writeFileSync(
    join(dir, 'agent.yaml'),
    `spec_version: '0.1.0'\nname: ${opts.name ?? 'test-agent'}\nversion: '0.1.0'\ndescription: '${opts.description ?? 'A test agent'}'\n`,
    'utf-8',
  );

  if (opts.knowledge) {
    const knowledgeDir = join(dir, 'knowledge');
    mkdirSync(knowledgeDir, { recursive: true });
    for (const doc of opts.knowledge) {
      writeFileSync(join(knowledgeDir, doc.name), doc.content, 'utf-8');
    }
  }

  if (opts.skills) {
    const skillsDir = join(dir, 'skills');
    mkdirSync(skillsDir, { recursive: true });
    for (const skill of opts.skills) {
      const skillDir = join(skillsDir, skill.name.replace('.md', ''));
      mkdirSync(skillDir, { recursive: true });
      writeFileSync(join(skillDir, 'SKILL.md'), skill.content, 'utf-8');
    }
  }

  return dir;
}

describe('exportToAntigravity', () => {
  test('produces instructions, knowledge, and skills', () => {
    const dir = makeAgentDir({ name: 'anti-agent' });
    const result = exportToAntigravity(dir);
    assert.ok(typeof result.instructions === 'string');
    assert.ok(Array.isArray(result.knowledge));
    assert.ok(Array.isArray(result.skills));
  });

  test('collects knowledge files from knowledge directory', () => {
    const dir = makeAgentDir({
      knowledge: [{ name: 'fact.md', content: 'The sky is blue.' }]
    });
    const { knowledge } = exportToAntigravity(dir);
    assert.equal(knowledge.length, 1);
    assert.equal(knowledge[0].name, 'fact.md');
    assert.equal(knowledge[0].content, 'The sky is blue.');
  });

  test('collects skills from skills directory', () => {
    const dir = makeAgentDir({
      skills: [{ name: 'coding.md', content: 'Write good code.' }]
    });
    const { skills } = exportToAntigravity(dir);
    assert.equal(skills.length, 1);
    assert.equal(skills[0].name, 'coding.md');
    assert.equal(skills[0].content, 'Write good code.');
  });
});

describe('exportToAntigravityString', () => {
  test('contains section headers', () => {
    const dir = makeAgentDir({
      knowledge: [{ name: 'k.md', content: '...' }],
      skills: [{ name: 's.md', content: '...' }]
    });
    const result = exportToAntigravityString(dir);
    assert.match(result, /=== agent\/instructions\.md ===/);
    assert.match(result, /=== Knowledge Files ===/);
    assert.match(result, /=== Skills ===/);
  });
});
