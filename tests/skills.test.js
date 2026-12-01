import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  appendSkillsToSystemPrompt,
  createSkillLoader,
  SkillLoaderError,
} from '../skill-loader.js';

test('local skills are listed and loaded from direct Markdown files only', async () => {
  const skillsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'moody-skills-'));
  try {
    await fs.writeFile(path.join(skillsDir, 'demo-skill.md'), '# Demo Skill\n\nA focused test skill.\n');
    await fs.writeFile(path.join(skillsDir, 'ignored.txt'), 'not a skill');
    await fs.writeFile(path.join(skillsDir, 'Invalid_Name.md'), '# Invalid\n');
    await fs.mkdir(path.join(skillsDir, 'nested'));
    await fs.writeFile(path.join(skillsDir, 'nested', 'nested-skill.md'), '# Nested\n');
    const outsideSkill = path.join(path.dirname(skillsDir), 'outside-skill.md');
    await fs.writeFile(outsideSkill, '# Outside\n');
    await fs.symlink(outsideSkill, path.join(skillsDir, 'linked-skill.md'));
    const loader = createSkillLoader({ skillsDir });

    assert.deepEqual(await loader.listLocalSkills(), [
      { id: 'demo-skill', name: 'Demo Skill', description: 'A focused test skill.' },
    ]);
    const loaded = await loader.loadLocalSkill('demo-skill');
    assert.equal(loaded.source, 'local');
    assert.match(loaded.content, /A focused test skill/);
    await assert.rejects(loader.loadLocalSkill('../ignored'), SkillLoaderError);
    await assert.rejects(loader.loadLocalSkill('missing'), (error) => error.statusCode === 404);
    await assert.rejects(loader.loadLocalSkill('linked-skill'), /regular Markdown files/);
  } finally {
    await fs.rm(skillsDir, { recursive: true, force: true });
    await fs.rm(path.join(path.dirname(skillsDir), 'outside-skill.md'), { force: true });
  }
});

test('loadSkills accepts only a bounded list of local skill IDs', async () => {
  const skillsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'moody-skills-local-'));
  try {
    await fs.writeFile(path.join(skillsDir, 'planner.md'), '# Planner\n\nPlan carefully.');
    const loader = createSkillLoader({ skillsDir });
    const loaded = await loader.loadSkills({ activeSkills: ['planner'] });
    assert.deepEqual(loaded.map((skill) => skill.source), ['local']);
    assert.equal(loaded[0].id, 'planner');
    await assert.rejects(loader.loadSkills({ activeSkills: 'planner' }), SkillLoaderError);
    await assert.rejects(loader.loadSkills({ activeSkills: new Array(21).fill('planner') }), SkillLoaderError);
    await assert.rejects(loader.loadSkills({ activeSkills: ['../planner'] }), SkillLoaderError);
  } finally {
    await fs.rm(skillsDir, { recursive: true, force: true });
  }
});

test('skill content is size-bounded', async () => {
  const skillsDir = await fs.mkdtemp(path.join(os.tmpdir(), 'moody-skills-large-'));
  try {
    await fs.writeFile(path.join(skillsDir, 'large.md'), 'x'.repeat(64));
    const loader = createSkillLoader({ skillsDir, maxContentChars: 32 });
    await assert.rejects(loader.loadLocalSkill('large'), (error) => error.code === 'SKILL_TOO_LARGE');
    assert.deepEqual(await loader.listLocalSkills(), []);
  } finally {
    await fs.rm(skillsDir, { recursive: true, force: true });
  }
});

test('system prompt append keeps core instructions and marks local skills as subordinate guidance', () => {
  const prompt = appendSkillsToSystemPrompt('CORE SYSTEM RULES', [
    { source: 'local', id: 'planner', name: 'Planner', content: 'Use plan then execute.' },
  ]);
  assert.ok(prompt.startsWith('CORE SYSTEM RULES'));
  assert.match(prompt, /subordinate to all safety, privacy, security, system, and developer instructions/);
  assert.match(prompt, /Local skill: Planner/);
  assert.match(prompt, /Use plan then execute/);
  assert.equal(appendSkillsToSystemPrompt('CORE', []), 'CORE');
});

test('bundled default skill files exist and describe their intended workflows', async () => {
  const root = new URL('../skills/', import.meta.url);
  const planner = await fs.readFile(new URL('superpowers-planner.md', root), 'utf8');
  const designer = await fs.readFile(new URL('ui-taste-designer.md', root), 'utf8');
  const debuggerSkill = await fs.readFile(new URL('deep-debugger.md', root), 'utf8');
  assert.match(planner, /Brainstorm|Pahami dan rancang|Self-review/i);
  assert.match(designer, /responsif|tipografi|dark mode/i);
  assert.match(debuggerSkill, /akar masalah|edge case|keamanan/i);
});

test('server and UI expose only local skill selection with no remote URL fetching', async () => {
  const server = await fs.readFile(new URL('../server.js', import.meta.url), 'utf8');
  const loader = await fs.readFile(new URL('../skill-loader.js', import.meta.url), 'utf8');
  const frontend = await fs.readFile(new URL('../public/js/app.js', import.meta.url), 'utf8');
  const html = await fs.readFile(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(server, /app\.get\('\/api\/skills', requireApiAuth/);
  assert.match(server, /loadSkills\(\{\s*activeSkills: requestedActiveSkills\s*\}\)/);
  assert.match(server, /appendSkillsToSystemPrompt\(baseSystemPrompt, activeSkillInstructions\)/);
  assert.match(frontend, /activeSkills: state\.activeSkills\.slice\(\)/);
  assert.match(frontend, /function closeSkillsPopover\(\)/);
  assert.match(html, /id="skills-btn"/);
  assert.match(html, /id="skills-popover"/);
  assert.match(html, /id="skills-list"/);
  for (const source of [server, loader, frontend, html]) {
    assert.doesNotMatch(source, /customSkillUrls|custom-skill-urls|skill-url-input|raw\.githubusercontent\.com|loadCloudSkill/i);
  }
});
