#!/bin/bash
# Drives PowerPoint for Mac with a copy of one file. Other open presentations are never touched, and
# only the window of the copy is captured.
# usage: powerpoint.sh export in.pptx out.pdf             exit 0 done, 1 repair message or no PDF, 2 blocked
#        powerpoint.sh show in.pptx <slide> <out prefix> <seconds> ...   pictures <prefix><seconds>.png
set -u
USAGE="usage: powerpoint.sh export in.pptx out.pdf | show in.pptx slide prefix seconds ..."
MODE=${1:-}; IN=${2:-}
[ "$MODE" = export ] && [ $# -eq 3 ] || { [ "$MODE" = show ] && [ $# -ge 5 ]; } || { echo "$USAGE" >&2; exit 2; }
[ -f "$IN" ] || { echo "BLOCKED: $IN does not exist" >&2; exit 2; }
[ "$(uname)" = Darwin ] && [ -d "/Applications/Microsoft PowerPoint.app" ] || { echo "BLOCKED: PowerPoint for Mac was not found" >&2; exit 2; }

# Somebody may be presenting: never open a file into a running show.
if pgrep -xq "Microsoft PowerPoint"; then
  SHOWS=$(osascript -e 'with timeout of 10 seconds' -e 'tell application "Microsoft PowerPoint" to count of slide show windows' -e 'end timeout' 2>/dev/null)
  [ "$SHOWS" = 0 ] || { echo "BLOCKED: PowerPoint is showing a presentation or does not answer; try again when it is free" >&2; exit 2; }
fi

# PowerPoint may read and write here without asking.
BOX="$HOME/Library/Group Containers/UBF8T346G9.Office/deck-director"
NAME="deck-check-$$-$RANDOM"
mkdir -p "$BOX" && cp "$IN" "$BOX/$NAME.pptx" || { echo "BLOCKED: cannot write to PowerPoint's folder" >&2; exit 2; }

close_copy() {
  osascript - "$NAME" >/dev/null 2>&1 <<'A'
on run {n}
  with timeout of 20 seconds
    tell application "Microsoft PowerPoint"
      repeat with k from (count of presentations) to 1 by -1
        if name of presentation k starts with n then
          try
            exit slide show (slide show view of slide show window of presentation k)
          end try
          close presentation k saving no
        end if
      end repeat
    end tell
  end timeout
end run
A
}
trap 'close_copy; rm -f "$BOX/$NAME.pptx" "$BOX/$NAME.pdf"; rmdir "$BOX" 2>/dev/null' EXIT

open -g -a "Microsoft PowerPoint" "$BOX/$NAME.pptx"
# OPEN, REPAIR when a dialog that names the copy stands in the way, FONT when that dialog is about an
# embedded font. Such a dialog is closed. One that does not name the copy may belong to another file and stays.
STATE=$(osascript - "$NAME" 2>&1 <<'A'
on run {n}
  repeat 60 times
    try
      with timeout of 3 seconds
        tell application "Microsoft PowerPoint"
          repeat with i from 1 to (count of presentations)
            if name of presentation i starts with n then return "OPEN"
          end repeat
        end tell
      end timeout
    end try
    try
      with timeout of 3 seconds
        tell application "System Events" to tell process "Microsoft PowerPoint"
          repeat with w in windows
            if subrole of w is "AXDialog" then
              set said to (value of static texts of w) as text
              set found to ""
              if said contains n then
                set found to "REPAIR"
                if said contains "포함된 글꼴" or said contains "embedded font" or said contains "fonts that can" then set found to "FONT"
              end if
              if found is not "" then
                repeat with b in buttons of w
                  if name of b is in {"취소", "Cancel", "확인", "OK"} then
                    click b
                    return found
                  end if
                end repeat
              end if
            end if
          end repeat
        end tell
      end timeout
    end try
    delay 0.25
  end repeat
  return "TIMEOUT"
end run
A
)
case "$STATE" in
  OPEN) ;;
  REPAIR) echo "FAIL PowerPoint could not open the file without repairing it"; exit 1 ;;
  FONT) sleep 1; echo "FAIL PowerPoint says that a font in the file cannot be installed"; exit 1 ;;
  *) echo "BLOCKED: PowerPoint did not open the copy ($STATE). Look for a dialog in PowerPoint." >&2; exit 2 ;;
esac

if [ "$MODE" = export ]; then
  osascript - "$NAME" "$BOX/$NAME.pdf" >/dev/null <<'A'
on run {n, p}
  with timeout of 300 seconds
    tell application "Microsoft PowerPoint"
      repeat with i from 1 to (count of presentations)
        if name of presentation i starts with n then
          save presentation i in (POSIX file p) as save as PDF
          exit repeat
        end if
      end repeat
    end tell
  end timeout
end run
A
  for _ in $(seq 60); do [ -s "$BOX/$NAME.pdf" ] && break; sleep 0.25; done
  [ -s "$BOX/$NAME.pdf" ] || { echo "FAIL PowerPoint wrote no PDF"; exit 1; }
  cp "$BOX/$NAME.pdf" "$3" && echo "exported $3"
  exit
fi

SLIDE=$3; OUT=$4; shift 4
osascript - "$NAME" "$SLIDE" >/dev/null <<'A' || { echo "BLOCKED: the slide show did not start" >&2; exit 2; }
on run {n, i}
  tell application "Microsoft PowerPoint"
    repeat with k from 1 to (count of presentations)
      if name of presentation k starts with n then
        set s to slide show settings of presentation k
        set show type of s to slide show type window
        set starting slide of s to (i as integer)
        set ending slide of s to (i as integer)
        set range type of s to slide show range
        run slide show s
        exit repeat
      end if
    end repeat
  end tell
end run
A
START=$(perl -MTime::HiRes=time -e 'print time')
WINDOW=$(osascript -l JavaScript - "$NAME" <<'A'
ObjC.import("CoreGraphics");
function run([name]) {
  const list = ObjC.deepUnwrap(ObjC.castRefToObject($.CGWindowListCopyWindowInfo($.kCGWindowListOptionOnScreenOnly, 0)));
  const own = list.filter((w) => /PowerPoint/.test(w.kCGWindowOwnerName) && (w.kCGWindowName || "").includes(name));
  // The show window is the front one of the two that carry the name of the copy.
  return own.length ? String(own[0].kCGWindowNumber) : "";
}
A
)
[ -n "$WINDOW" ] || { echo "BLOCKED: the show window was not found (screen recording permission is needed to read window names)" >&2; exit 2; }
for T in "$@"; do
  perl -MTime::HiRes=time,sleep -e '$w = $ARGV[0] + $ARGV[1] - time; sleep $w if $w > 0' "$START" "$T"
  screencapture -x -o -l"$WINDOW" "$OUT$T.png" || exit 2
done
echo "captured $# pictures"
