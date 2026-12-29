#!/usr/bin/env bash
# Ascend on your watch, a Forerunner 570. It is built here, on your own computer, with Garmin's own kit, because it carries
# your own address and key: they go into a copy inside bin/, and nowhere else.
#
#   ./make.sh      asks for the line from Ascend, builds bin/Ascend.prg and says where it goes
#
# What it needs is in README.md, beside this file.
set -eu
cd "$(dirname "$0")"
say() { printf '%s\n' "$*"; }
stop() { printf '\n%s\n' "$*" >&2; exit 1; }
KITPAGE='https://developer.garmin.com/connect-iq/sdk/'

# ---- Garmin's kit: the SDK Manager keeps it in one of these
ROOT=''
for r in "${CIQ_HOME:-}" "$HOME/Library/Application Support/Garmin/ConnectIQ" "$HOME/.Garmin/ConnectIQ" "${APPDATA:-}/Garmin/ConnectIQ"; do
  if [ -n "$r" ] && [ -f "$r/current-sdk.cfg" ]; then ROOT="$r"; break; fi
done
[ -n "$ROOT" ] || stop "Garmin's kit is not on this computer yet.
1. Get the SDK Manager here: $KITPAGE
2. Open it, sign in with your Garmin account, and download the newest SDK. Say yes when it asks whether to use it.
3. In it, under Devices, download the Forerunner 570.
Then run this again."
SDK="$(tr -d '\r\n' < "$ROOT/current-sdk.cfg")"
JAR="${SDK%[/\\]}/bin/monkeybrains.jar"
[ -f "$JAR" ] || stop "The kit is there, but its compiler is not: $JAR
Open the SDK Manager, download the newest SDK and choose to use it. Then run this again."
HAVE=''
for d in fr57047mm fr57042mm; do if [ -f "$ROOT/Devices/$d/compiler.json" ]; then HAVE="$HAVE $d"; fi; done
case "$HAVE" in
  '') stop "The Forerunner 570 is missing in the kit. Open the SDK Manager, and under Devices download it. Then run this again." ;;
  ' fr57047mm') DEV=fr57047mm ;;
  ' fr57042mm') DEV=fr57042mm ;;
  *) printf 'Which size is your watch, 47 or 42? [47] '; read -r n || n=''; case "$n" in 42*) DEV=fr57042mm ;; *) DEV=fr57047mm ;; esac ;;
esac
command -v java >/dev/null 2>&1 && java -version >/dev/null 2>&1 || stop "Java is missing. Get it here, version 17 or newer, and run this again: https://adoptium.net"
command -v openssl >/dev/null 2>&1 || stop "openssl is missing. On Windows run this in Git Bash, which has it."

# ---- whom the watch talks to
line_ok() { printf '%s' "$1" | grep -Eq '^https://script\.google\.com/[A-Za-z0-9_./-]+/exec\|[0-9a-f]{40}$'; }
mkdir -p bin
LINE=''
if [ -f bin/line ]; then LINE="$(cat bin/line)"; fi
if line_ok "$LINE"; then
  printf 'Paste the line from Ascend, or press Enter to keep the one from last time: '
else
  LINE=''; printf 'Paste the line from Ascend (Watch, "Let your watch send by itself"): '
fi
read -r NEW || NEW=''
NEW="$(printf '%s' "$NEW" | tr -d ' \r\t')"
if [ -n "$NEW" ]; then LINE="$NEW"; fi
line_ok "$LINE" || stop "That is not the line. It starts with https://script.google.com/ and ends in a long key. Copy it again in Ascend."
(umask 077; printf '%s' "$LINE" > bin/line)

# ---- a signature of your own, made once: the watch wants every app signed
KEYS="$HOME/.ascend-watch"
if [ ! -s "$KEYS/key.der" ]; then
  (umask 077; mkdir -p "$KEYS"; openssl genrsa -out "$KEYS/key.pem" 4096 2>/dev/null; openssl pkcs8 -topk8 -inform PEM -outform DER -in "$KEYS/key.pem" -out "$KEYS/key.der" -nocrypt)
fi

# ---- build
rm -rf bin/copy bin/Ascend.prg
mkdir -p bin/copy
cp -R manifest.xml monkey.jungle source resources resources-launcher-54 resources-launcher-65 bin/copy/
(umask 077; cat > bin/copy/source/Pair.mc <<END
(:background, :glance)
module Pair {
    const URL = "${LINE%|*}";
    const KEY = "${LINE##*|}";
}
END
)
say "Building for $DEV ..."
java -Xms256m -Dfile.encoding=UTF-8 -Duser.language=en -Duser.country=US -Dapple.awt.UIElement=true -jar "$JAR" -f bin/copy/monkey.jungle -o bin/Ascend.prg -y "$KEYS/key.der" -d "$DEV" -l 0 -r -w || stop "It did not build. Send a picture of the lines above."
rm -rf bin/copy
[ -s bin/Ascend.prg ] || stop "It did not build. Send a picture of the lines above."
say ""
say "Done: $(pwd)/bin/Ascend.prg"
say ""
say "1. Plug the watch in with its cable and open it like a USB stick (on a Mac you need the free app OpenMTP for that)."
say "2. Copy Ascend.prg into its folder GARMIN, then Apps. The file vanishes once the watch has taken it: that is how it should be."
say "3. Unplug it, and open Ascend once on the watch. From then on it sends by itself."
