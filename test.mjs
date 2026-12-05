import { test } from 'node:test';
import assert from 'node:assert';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const home = mkdtempSync(join(tmpdir(), 'popup-notify-'));
mkdirSync(join(home, '.claude', 'popup-notify'), { recursive: true });
writeFileSync(join(home, '.claude', 'popup-notify', 'on.json'), JSON.stringify({ all: true, on: [], off: [] }));

function hook(command) {
  const transcript = join(home, 't.jsonl');
  writeFileSync(transcript, [
    { type: 'user', message: { content: 'hi' } },
    { type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Bash', input: { command } }] } },
  ].map((e) => JSON.stringify(e)).join('\n'));
  return spawnSync('node', ['notify.mjs', '--stop-hook'], { encoding: 'utf8', env: { ...process.env, USERPROFILE: home, HOME: home },
    input: JSON.stringify({ session_id: 's1', transcript_path: transcript }) }).stdout;
}

test('blocks when the turn sent no notification', () => assert.match(hook('ls'), /"decision":"block"/));
test('editing notify.mjs is not a notification', () => assert.match(hook('grep -- --msg notify.mjs'), /"decision":"block"/));
test('passes after a notification', () => assert.equal(hook('node "C:/x/notify.mjs" --msg "done"'), ''));
test('passes when the path has spaces', () => assert.equal(hook('node "C:/Users/First Last/.claude/skills/popup-notify/notify.mjs" --msg "done"'), ''));
