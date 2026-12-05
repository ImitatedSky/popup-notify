# popup-notify setup

Run once per machine. `<skill dir>` is the skill's base directory; write it as an absolute path with forward slashes. `<home>` is the user's home directory, written the same way. Setup needs the user's answers: when a step says to ask, ask and wait. Turn notifications on and do the rest of their request only after step 5.

1. **Check tools.** `node --version` must work. The popup window needs `wt` (Windows Terminal) or Terminal.app (macOS). On Windows without `wt`, tell the user to install Windows Terminal and stop. On Linux, tell the user popups are not supported and stop.

   On Windows, also build the jump helper. It is compiled because Windows PowerShell takes 2 to 5 seconds to start, which makes the jump feel broken. The C# compiler is part of Windows 10 and 11; if `csc.exe` is not at the path below, tell the user and stop. Run this in PowerShell, with the source path in backslashes (`csc` misreads forward slashes):

   ```powershell
   New-Item -ItemType Directory -Force "$HOME\.claude\popup-notify" | Out-Null; $fw = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319"; & "$fw\csc.exe" -nologo -target:winexe "-out:$HOME\.claude\popup-notify\focus-wt.exe" "-r:$fw\WPF\UIAutomationClient.dll" "-r:$fw\WPF\UIAutomationTypes.dll" "-r:$fw\WPF\WindowsBase.dll" "<skill dir>\scripts\focus-wt.cs"
   ```

2. **Write the jump-back command** to `~/.claude/popup-notify/config.json`. The file is one flat object: key = the session's `CLAUDE_CODE_ENTRYPOINT` (`claude-vscode` is the editor extension, `cli` is a terminal), value = the command as an argv array. Example for a Windows user who uses both:

   ```json
   {
     "claude-vscode": ["<home>/.claude/popup-notify/focus-wt.exe", "{title}", "vscode://anthropic.claude-code/open?session={id}"],
     "cli": ["<home>/.claude/popup-notify/focus-wt.exe", "{title}"],
     "front": ["<home>/.claude/popup-notify/focus-wt.exe", "{title}", "--front"]
   }
   ```

   `front` is not an environment. It is a command that exits 0 when the user is looking at this session right now, and then no popup opens. On Windows, write it as shown. Where there is no such command (macOS so far), leave it out: every notification then opens a popup.

   Write the entry for the environment you are in now. Then ask the user whether they also run Claude Code in the other kind (an editor, and which one; or a terminal, and which one); if so, add that entry too. There is one entry per kind, so with several editors use the one they use most.

   | Environment | Entry |
   |---|---|
   | VS Code on Windows | `"claude-vscode": ["<home>/.claude/popup-notify/focus-wt.exe","{title}","vscode://anthropic.claude-code/open?session={id}"]` (brings the editor window to the front when its title shows the session, in about 0.3 seconds; otherwise opens the link, which takes a few seconds) |
   | VS Code on macOS | `"claude-vscode": ["open","vscode://anthropic.claude-code/open?session={id}"]` |
   | VS Code forks | the VS Code entry for that OS, key still `claude-vscode`, with only the scheme changed: Cursor `cursor://`, Windsurf `windsurf://`, Insiders `vscode-insiders://`. Inside an editor session `CLAUDE_CODE_EXECPATH` shows which one (`.cursor`, `.windsurf`, …) |
   | Windows Terminal (`WT_SESSION` is set), or any other Windows console | `"cli": ["<home>/.claude/popup-notify/focus-wt.exe","{title}"]` (finds the Windows Terminal tab, else a window titled with the session name) |
   | macOS Terminal.app / iTerm2 | `"cli": ["sh","<skill dir>/scripts/focus-mac.sh","{pid}"]` |
   | Anything else (the desktop app, another editor, a terminal that is not listed) | The key is what `echo $CLAUDE_CODE_ENTRYPOINT` prints in that session. On Windows, first try `["<home>/.claude/popup-notify/focus-wt.exe","{title}"]`: it works for any window whose title shows the session name. If that does not bring the session back, write a script yourself that does, for that one environment: save it in `~/.claude/popup-notify/` (not in the skill directory, which an update replaces), make the entry run it, and follow the rules below. Test it in step 4. Only if nothing can bring that environment to the front, write no entry for it: the popup still appears, with Esc to close and no Ctrl+Enter. |

   Rules for an entry:
   - Placeholders: `{id}` session id, `{title}` session name as in `/resume`, `{pid}` Claude's process id.
   - It runs directly, with no shell and no visible console. Start scripts with their interpreter as above. Do not wrap PowerShell or another console program in `cmd /c`: Windows then opens a stray terminal window. (`cmd /c start "" <url>` is fine; it only hands the URL to Windows.)
   - It exits 0 when it brought the session back and non-zero when it could not: the popup then stays open and says the jump failed.
   - Put `{title}` only as its own argv element, never inside a `cmd /c`, `sh -c` or `osascript -e` string: it comes from conversation text, so it could inject commands.

3. **Add the Stop hook.** Read `~/.claude/settings.json` and add this group to `hooks.Stop`, keeping every existing hook. If a command ending in `notify.mjs" --stop-hook` is already there, only correct its path. It does nothing for sessions that are off. A session that is already running loads the hook only after the user opens `/hooks` once or restarts; tell them:
   ```json
   { "hooks": [{ "type": "command", "command": "node \"<skill dir>/notify.mjs\" --stop-hook" }] }
   ```

4. **Test.** First tell the user what to do: when the popup appears, click some other window, then press Ctrl+Enter in the popup. Then run `node "<skill dir>/notify.mjs" --msg "popup-notify {green:installed}" --force` (it returns at once; `--force` shows the popup although the user is looking at the session, and it works whether the session is on or off). Ask whether it brought this session back. If it did not, fix the entry in `config.json`: run the entry by hand to see why (`focus-wt.exe "<session name>" --dry` prints what it found and moves no window), and test each fix with a new popup, because an open popup keeps the command it was created with. Do not change `notify.mjs` for one environment. This popup counts as this turn's notification.

5. **Tell the user:** `/popup-notify` turns it on in a session, `/popup-notify off` turns it off, `/popup-notify all` turns it on everywhere.
