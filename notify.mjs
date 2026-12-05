#!/usr/bin/env node
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, dirname, join } from 'node:path';

const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 && args[i + 1] != null ? args[i + 1] : d; };
const SID = process.env.CLAUDE_CODE_SESSION_ID;
const DIR = join(homedir(), '.claude', 'popup-notify');
const ON = join(DIR, 'on.json');
const readOn = () => { try { return { all: false, on: [], off: [], ...JSON.parse(readFileSync(ON, 'utf8')) }; } catch { return { all: false, on: [], off: [] }; } };
const isOn = (id, s = readOn()) => !s.off.includes(id) && (s.all || s.on.includes(id));

if (args.includes('--show')) show(JSON.parse(Buffer.from(opt('--show'), 'base64').toString('utf8')));
else if (args.includes('--on') || args.includes('--off')) toggle(args.includes('--on'), args.includes('--all'));
else if (args.includes('--stop-hook')) stopHook();
else popup(SID, opt('--msg', 'Done'));

function toggle(on, all) {
  const s = readOn();
  if (all) Object.assign(s, { all: on, on: [], off: [] });
  else if (!SID) { console.error('run inside a Claude Code session'); process.exit(1); }
  else { s.on = s.on.filter((id) => id !== SID); s.off = s.off.filter((id) => id !== SID); (on ? s.on : s.off).push(SID); }
  mkdirSync(dirname(ON), { recursive: true });
  writeFileSync(ON, JSON.stringify({ all: s.all, on: s.on, off: s.off }));
  console.log(`popup-notify ${on ? 'on' : 'off'} for ${all ? 'all sessions' : 'this session'}`);
}

function stopHook() {
  let raw = '';
  process.stdin.on('data', (d) => (raw += d));
  process.stdin.on('end', () => {
    const p = JSON.parse(raw || '{}');
    if (p.stop_hook_active || !isOn(p.session_id)) return;
    let sent = false;
    try {
      for (const line of readFileSync(p.transcript_path, 'utf8').trimEnd().split('\n').reverse()) {
        const e = JSON.parse(line);
        const content = [].concat(e.message?.content || []);
        if (content.some((c) => c.type === 'tool_use' && /^(Bash|PowerShell)$/.test(c.name) && /\bnode\s+("[^"]*notify\.mjs"|'[^']*notify\.mjs'|\S*notify\.mjs)\s+--msg/.test(c.input?.command || ''))) { sent = true; break; }
        if (isPrompt(e)) break;
      }
    } catch {}
    if (!sent) process.stdout.write(JSON.stringify({ decision: 'block',
      reason: `popup-notify is on for this session. Before ending the turn, run: node "${fileURLToPath(import.meta.url).replace(/\\/g, '/')}" --msg "<1-3 short lines: what this turn produced, or what you need from the user>". Use real line breaks, and mark what matters with {red:needs attention} {green:succeeded} {purple:ids and paths}.` }));
  });
}

function isPrompt(e) {
  return e.type === 'user' && !e.isMeta && (typeof e.message?.content === 'string' || [].concat(e.message?.content || []).some((c) => c.type === 'text'));
}

function transcript(id) {
  try {
    const root = join(homedir(), '.claude', 'projects');
    return readFileSync(readdirSync(root).map((d) => join(root, d, `${id}.jsonl`)).find(existsSync), 'utf8');
  } catch { return ''; }
}

function sessionName(text) {
  const t = [...text.matchAll(/"customTitle":"([^"]+)"/g)].pop() || [...text.matchAll(/"aiTitle":"([^"]+)"/g)].pop();
  return t ? t[1] : '';
}

function popup(id, msg) {
  const text = transcript(id);
  const name = sessionName(text);
  const vars = { id, title: name, pid: process.env.CLAUDE_PID || '0' };
  let config = {};
  try { config = JSON.parse(readFileSync(join(DIR, 'config.json'), 'utf8')); } catch {}
  const fill = (argv) => (argv || []).map((a) => a.replace(/\{(id|title|pid)\}/g, (_, k) => vars[k]));
  const jump = fill(config[process.env.CLAUDE_CODE_ENTRYPOINT]);
  const stampFile = join(DIR, 'shown', id || 'none'), stamp = String(Date.now());
  mkdirSync(dirname(stampFile), { recursive: true });
  writeFileSync(stampFile, stamp);
  if (!args.includes('--force')) {
    const front = fill(config.front);
    if (front.length && spawnSync(front[0], front.slice(1), { stdio: 'ignore', windowsHide: true }).status === 0)
      return console.log('no popup: the user is looking at this session');
  }
  const data = { title: name || basename(process.cwd()), msg, time: new Date().toTimeString().slice(0, 5), jump, stampFile, stamp };
  const show = ['node', fileURLToPath(import.meta.url), '--show', Buffer.from(JSON.stringify(data)).toString('base64')];
  if (process.platform === 'win32') {
    const rows = Math.min(40, 10 + msg.split('\n').reduce((n, l) => n + Math.max(1, Math.ceil((l.length * 2) / 54)), 0));
    spawn('wt', ['-w', 'new', '--size', `64,${rows}`, 'new-tab', '--title', `✓ ${data.title.replace(/[;"]/g, ' ')}`, '--colorScheme', 'One Half Dark', ...show],
      { detached: true, stdio: 'ignore' }).unref();
  } else if (process.platform === 'darwin') {
    spawn('osascript', ['-e', `tell application "Terminal" to do script "${show.map((a) => `'${a}'`).join(' ')}"`, '-e', 'tell application "Terminal" to activate'],
      { detached: true, stdio: 'ignore' }).unref();
  } else {
    console.log(`[popup-notify] ${data.title}: ${msg}`);
  }
}

function show({ title, msg, time, jump, stampFile, stamp }) {
  if (stampFile) setInterval(() => { try { if (readFileSync(stampFile, 'utf8') !== stamp) process.exit(0); } catch {} }, 1000).unref();
  const W = 56;
  const wide = (cp) => (cp >= 0x1100 && cp <= 0x115f) || (cp >= 0x2e80 && cp <= 0xa4cf) || (cp >= 0xac00 && cp <= 0xd7a3) ||
    (cp >= 0xf900 && cp <= 0xfaff) || (cp >= 0xfe30 && cp <= 0xfe4f) || (cp >= 0xff00 && cp <= 0xff60) || cp >= 0x20000;
  const width = (s) => [...s.replace(/\x1b\[[\d;]*m/g, '')].reduce((n, ch) => n + (wide(ch.codePointAt(0)) ? 2 : 1), 0);
  const pad = (s, w) => s + ' '.repeat(Math.max(0, w - width(s)));
  const c = (code, s) => `\x1b[${code}m${s}\x1b[0m`;
  const COLORS = { red: '1;91', green: '1;92', purple: '95' };
  const markup = (s) => s.replace(/\{(red|green|purple):([^}]*)\}/g, (_, k, t) => c(COLORS[k], t));
  const wrap = (s) => {
    const out = []; let l = '', lw = 0, cur = '';
    for (const t of s.match(/\x1b\[[\d;]*m|[\s\S]/gu) || []) {
      if (t[0] === '\x1b') { l += t; cur = t === '\x1b[0m' ? '' : t; continue; }
      if (lw + width(t) > W - 2) { out.push(l + (cur ? '\x1b[0m' : '')); l = cur; lw = 0; }
      l += t; lw += width(t);
    }
    return [...out, l];
  };
  let head = `✓ ${title}`;
  while (width(head) > W - 8) head = [...head].slice(0, -2).join('') + '…';
  const out = [
    c('90', '╭' + '─'.repeat(W) + '╮'),
    c('90', '│ ') + c('1;92', pad(head, W - 7)) + c('90', time + ' │'),
    c('90', '│' + ' '.repeat(W) + '│'),
    ...msg.split('\n').flatMap((l) => wrap(markup(l))).map((l) => c('90', '│ ') + pad(l, W - 2) + c('90', ' │')),
    c('90', '╰' + '─'.repeat(W) + '╯'),
  ];
  process.stdout.write('\n' + out.map((l) => '  ' + l).join('\n') + '\n\n' + c('90', jump.length ? '  Ctrl+Enter: back to session   Esc: close' : '  Esc: close'));
  if (process.stdin.isTTY) process.stdin.setRawMode(true);
  let jumping = false;
  const failed = () => { jumping = false; process.stdout.write('\r\x1b[2K' + c('1;91', '  Jump back failed') + c('90', '   Esc: close')); };
  process.stdin.on('data', (d) => {
    const k = d.toString();
    if (k === '\x1b') process.exit(0);
    if (k !== '\n' || !jump.length || jumping) return;
    jumping = true;
    spawn(jump[0], jump.slice(1), { stdio: 'ignore', windowsHide: true }).on('error', failed).on('exit', (code) => (code ? failed() : process.exit(0)));
  });
}
