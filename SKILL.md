---
name: popup-notify
description: Use when the user wants a popup notification when a Claude Code session finishes a turn or needs them ("notify me", "ping me when done", "popup-notify"), wants it turned on or off, asks to set it up, or when a Stop hook reminder says popup-notify is on for this session.
argument-hint: "[on|off|all|all off]"
license: MIT
---

# popup-notify

Shows a small terminal window titled with this session's `/resume` name, so the user sees which session finished what. In the popup, Ctrl+Enter jumps back to the session and Esc closes it.

`<skill dir>` below is this skill's base directory, given when the skill loads. Forward slashes work on every OS.

## Commands

If `~/.claude/popup-notify/config.json` does not exist, or the user asks to set up, follow `<skill dir>/SETUP.md` first.

| Invoked as | Do |
|---|---|
| `/popup-notify`, `/popup-notify on`, "notify me" | `node "<skill dir>/notify.mjs" --on`. Any other text after `/popup-notify` is the user's request for this turn: do it next |
| `/popup-notify off` | `node "<skill dir>/notify.mjs" --off` |
| `/popup-notify all`, `/popup-notify all on` | `node "<skill dir>/notify.mjs" --on --all` (every session, including later ones) |
| `/popup-notify all off` | `node "<skill dir>/notify.mjs" --off --all` |

`all` clears per-session choices; after it, `off` in one session turns off just that session. The state is saved on disk, so it survives restarts, `/resume` and context compaction.

## While on

Send one notification per turn, once the turn's work is done:

```bash
node "<skill dir>/notify.mjs" --msg "<line 1>
<line 2>"
```

- 1 to 3 short lines, in the language the user writes in. Line 1 is what this turn produced. If the user must answer, add a line that says what you need from them.
- Separate lines with a real line break inside the quotes. A typed `\n` is shown as-is, because it appears in Windows paths.
- Mark colors; pick what the user should notice, not every keyword:
  - `{red:…}` needs attention: failures, blockers, a decision they must make
  - `{green:…}` succeeded or finished
  - `{purple:…}` identifiers: ticket IDs, file paths, branch names

  Example: `E2E 12/13 {green:passed}, 1 {red:failed}` / `{red:Needs your decision:} ship {purple:PROJ-123} to dev?`

  Marked text may contain anything except `}`.

Send it every turn, short ones too: `notify.mjs` decides whether a popup opens. It opens none when the user is looking at this session. It then prints `no popup: …`, which is the expected result and not an error. A new notification also closes this session's older popup, so popups never pile up. Add `--force` after the message only when the user asks to see a popup now, for example to test it.

A Stop hook blocks the end of a turn that sent no notification. When you see its reminder, send the notification.

If the user says the popup does not appear, or Ctrl+Enter does not bring the session back, follow step 4 of `<skill dir>/SETUP.md`.
