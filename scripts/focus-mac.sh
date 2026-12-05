#!/bin/sh
tty=$(ps -o tty= -p "$1" 2>/dev/null | tr -d ' ')
case "$tty" in ''|'??') echo none; exit 1 ;; esac
tty="/dev/$tty"

if pgrep -xq iTerm2 && osascript - "$tty" <<'EOF'
on run argv
  tell application "iTerm2"
    repeat with w in windows
      repeat with t in tabs of w
        repeat with s in sessions of t
          if tty of s is (item 1 of argv) then
            select w
            select t
            select s
            activate
            return "iterm"
          end if
        end repeat
      end repeat
    end repeat
  end tell
  error "not found"
end run
EOF
then exit 0; fi

if pgrep -xq Terminal && osascript - "$tty" <<'EOF'
on run argv
  tell application "Terminal"
    repeat with w in windows
      repeat with t in tabs of w
        if tty of t is (item 1 of argv) then
          set selected of t to true
          set index of w to 1
          activate
          return "terminal"
        end if
      end repeat
    end repeat
  end tell
  error "not found"
end run
EOF
then exit 0; fi

echo none; exit 1
