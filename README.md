# popup-notify

A Claude Code skill. When a session finishes a turn or needs you, a small terminal window pops up with the session's name and a one-to-three-line summary. Press Ctrl+Enter in the popup to jump back to that session, Esc to close it.

```
  ╭────────────────────────────────────────────────────────╮
  │ ✓ fix login redirect                             14:32 │
  │                                                        │
  │ E2E 12/13 passed, 1 failed                             │
  │ Needs your decision: ship PROJ-123 to dev?             │
  ╰────────────────────────────────────────────────────────╯

  Ctrl+Enter: back to session   Esc: close
```

- No popup when you are already looking at the session.
- One popup per session: a new notification replaces the older one.
- Claude writes the message and colors what matters (red: needs attention, green: succeeded, purple: ids and paths).

## Requirements

| | |
|---|---|
| Windows 10 / 11 | Node.js and Windows Terminal (`wt`). |
| macOS | Node.js and Terminal.app. |

## Install

```bash
git clone https://github.com/ImitatedSky/popup-notify ~/.claude/skills/popup-notify
```

Then, in a new Claude Code session, say **"set up popup-notify"**. Claude follows [SETUP.md](SETUP.md): on Windows it builds a small helper that brings a window to the front, then it writes the jump-back command for your editor or terminal, adds a Stop hook to `~/.claude/settings.json`, and shows a test popup.

## Use

| Command | Effect |
|---|---|
| `/popup-notify` | on for this session |
| `/popup-notify off` | off for this session |
| `/popup-notify all` | on for every session, including later ones |
| `/popup-notify all off` | off for every session |

The choice is saved in `~/.claude/popup-notify/`, so it survives restarts and `/resume`.

## How it works

| File | Role |
|---|---|
| [SKILL.md](SKILL.md) | Tells Claude to send one notification per turn while the session is on |
| [notify.mjs](notify.mjs) | Opens the popup, keeps the on/off state, and is the Stop hook that reminds Claude when a turn sent no notification |
| [scripts/focus-wt.cs](scripts/focus-wt.cs) | Windows: finds the window or Windows Terminal tab titled with the session name and brings it to the front |
| [scripts/focus-mac.sh](scripts/focus-mac.sh) | macOS: the same for iTerm2 and Terminal.app, matched by tty |

The jump-back command is a plain argv array in `~/.claude/popup-notify/config.json`, one entry per kind of session (editor extension or terminal). It runs without a shell.

## Test

```bash
node --test
```

## License

[MIT](LICENSE)
