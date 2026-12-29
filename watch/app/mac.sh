#!/bin/bash
# Ascend on your watch, a Forerunner 570, from a Mac. It is built here, on your own computer, with Garmin's own kit, because it
# carries your own address and key. Ascend copies this command for you:
#
#   /bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/hamzash10/Beast-Mode/main/watch/app/mac.sh)"
#
# It says what is missing and goes on by itself when it is there, asks for your line, builds the app and puts it on the watch.
# Nothing of it stays on this Mac: what it brings (Java, the code, a signature, the tool that reaches the watch) it takes away
# again, also when you stop it halfway. At the end it asks whether Garmin's kit should go too. Your line is typed in and not part
# of the command, so that it is not kept in the Terminal's history. Written for the old bash that macOS has (3.2).
set -u

PAGE='https://developer.garmin.com/connect-iq/sdk/'
HAND='https://openmtp.ganeshrvel.com'
CODE='https://github.com/hamzash10/Beast-Mode/archive/refs/heads/main.tar.gz'
JNAME='jdk-17.0.17+10-jre'
JFROM='https://github.com/adoptium/temurin17-binaries/releases/download/jdk-17.0.17%2B10/OpenJDK17U-jre_'
KIT="$HOME/Library/Application Support/Garmin/ConnectIQ"
W='' BREW='' MINE='' USB='' LAID='' JOB='' C='' G='' Y='' O=''
if [ -t 1 ]; then C="$(printf '\033[36m')"; G="$(printf '\033[32m')"; Y="$(printf '\033[33m')"; O="$(printf '\033[0m')"; fi

step() { printf '\n  %s[%s] %s%s\n' "$C" "$1" "$2" "$O"; }
say() { printf '      %s\n' "$1"; }
good() { printf '      %s%s%s\n' "$G" "$1" "$O"; }
halt() { printf '\n'; for l in "$@"; do printf '  %s%s%s\n' "$Y" "$l" "$O"; done; printf '\n'; exit 1; }

# ---- what it brought goes again, however it ends
tidy() {
  stty echo 2>/dev/null
  if [ -n "$JOB" ]; then kill "$JOB" 2>/dev/null; JOB=''; fi
  if [ -n "$W" ]; then rm -rf "$W"; W=''; fi
  if [ -n "$LAID" ]; then rm -f "$LAID"; LAID=''; fi
  if [ -n "$MINE" ]; then
    MINE=''
    "$BREW" uninstall libmtp >/dev/null 2>&1
    if [ -z "$USB" ]; then "$BREW" uninstall libusb >/dev/null 2>&1; fi   # it came along with it
    "$BREW" cleanup -s --prune=all libmtp libusb >/dev/null 2>&1          # and what Homebrew keeps of the downloads
  fi
  return 0
}

fetch() {
  t=0
  until curl -fsSL --connect-timeout 20 -o "$2" "$1"; do
    t=$((t + 1)); if [ "$t" -ge 3 ]; then halt "This could not be downloaded: $1" 'Check the internet and run the command again.'; fi
    sleep 3
  done
}

# ---- Garmin's kit: the SDK Manager keeps it there
jar() {
  p=''
  if [ -f "$KIT/current-sdk.cfg" ]; then p="$(tr -d '\r\n' < "$KIT/current-sdk.cfg")"; p="${p%/}/bin/monkeybrains.jar"; fi
  # nobody chose one: the newest
  if [ ! -f "$p" ]; then p="$(ls -td "$KIT/Sdks"/*/bin/monkeybrains.jar 2>/dev/null | head -n 1)"; fi
  printf '%s' "$p"
}
sizes() { for d in fr57047mm fr57042mm; do if [ -f "$KIT/Devices/$d/compiler.json" ]; then printf ' %s' "$d"; fi; done; }
# how much of it is here: it stays the same only when nothing is being written any more
weight() { p="$(jar)"; find "${p%/*}" "$KIT/Devices"/fr570* -type f -exec ls -ln {} + 2>/dev/null | awk '{ n++; b += $5 } END { print n, b }'; }
settle() { while :; do a="$(weight)"; sleep 2; if [ "$a" = "$(weight)" ]; then return 0; fi; done; }
# only one watch in the kit: that is his. More of them (all are being downloaded, or both sizes): he has to say it
many() { c=0; for d in "$KIT/Devices"/*/; do if [ -d "$d" ]; then c=$((c + 1)); fi; done; [ "$c" -gt 1 ]; }
wait_kit() {
  told=''
  while :; do
    j="$(jar)"; s="$(sizes)"
    if [ -n "$j" ] && [ -n "$s" ]; then settle; return 0; fi
    now="${j:+sdk}:$s"
    if [ -z "$told" ]; then
      say 'It is not complete yet. In the SDK Manager, from the page that opens now:'
      say '1. Sign in with your Garmin account.'
      say '2. SDK: download the newest one, and say yes when it asks whether to use it.'
      say '3. Devices: download the Forerunner 570, in the size of your watch (47 or 42 mm).'
      say 'Leave this window open. It goes on by itself when they are here.'
      open "$PAGE" 2>/dev/null || say "$PAGE"
    fi
    if [ "$now" != "$told" ]; then
      if [ -n "$j" ]; then good 'The SDK is here. The Forerunner 570 is still missing (Devices).'
      elif [ -n "$s" ]; then good 'The Forerunner 570 is here. The SDK is still missing.'; fi
      told="$now"
    fi
    sleep 3
  done
}

# ---- whom the watch talks to. What is typed does not show, so that a picture of this window gives nothing away
line_ok() { printf '%s' "$L" | grep -Eq '^https://script\.google\.com/[A-Za-z0-9_./-]+/exec\|[0-9a-f]{40}$'; }
ask_line() {
  t=0
  while :; do
    printf '      In Ascend press "Copy the line", paste it here and press Enter (it does not show): '
    stty -echo 2>/dev/null; L=''; IFS= read -r L; e=$?; stty echo 2>/dev/null; printf '\n'
    L="$(printf '%s' "$L" | tr -d ' \r\t')"
    if [ -z "$L" ]; then L="$(pbpaste 2>/dev/null | tr -d ' \r\n\t')"; fi   # Enter alone: what was copied last
    if line_ok; then good 'That is it'; return 0; fi
    t=$((t + 1)); if [ "$e" -ne 0 ] || [ "$t" -ge 5 ]; then halt 'That was not the line. Run the command again when you have it.'; fi
    say 'That is not the line. It starts with https://script.google.com/ and ends in a long key.'
  done
}

# ---- the watch: macOS does not show its folders, so a tool has to. mtp-sendfile is part of libmtp, which knows this watch
try() {
  (cd "$W" && exec "$MTP" Ascend.prg /GARMIN/Apps) > "$W/mtp.txt" 2>&1 < /dev/null &
  p=$!; JOB=$p; i=0
  while kill -0 "$p" 2>/dev/null; do
    if [ "$i" -eq 5 ] && [ -z "$seen" ]; then seen=1; good 'It is there. Copying, this can take a minute ...'; fi
    if [ "$i" -ge 240 ]; then kill "$p" 2>/dev/null; break; fi
    sleep 1; i=$((i + 1))
  done
  wait "$p" 2>/dev/null; JOB=''
  grep -q 'New file ID:' "$W/mtp.txt"
}
send() {
  n=0; held=0; bad=0; seen=''
  while :; do
    if try; then return 0; fi
    n=$((n + 1))
    if grep -Eiq 'claim_interface|PANIC|open session' "$W/mtp.txt"; then
      held=$((held + 1))
      if [ "$held" -eq 1 ]; then
        say 'The watch is there, but another app holds it. Quit Garmin Express, also in the bar at the top of the screen,'
        say 'and OpenMTP or Android File Transfer if they are open. Then pull the cable out and plug it in again.'
      fi
    elif grep -Eq 'Parent folder|Error sending' "$W/mtp.txt"; then bad=$((bad + 1))
    elif [ "$n" -eq 1 ]; then
      say 'Plug it in with its cable, and leave it on. If the Mac asks whether to allow it, say yes.'
      say 'It can take half a minute until it is seen.'
    fi
    if [ "$held" -ge 20 ] || [ "$bad" -ge 3 ]; then
      say 'It did not go by itself. What the tool said:'
      grep -Eiv '^$|version|progress' "$W/mtp.txt" | tail -n 4 | cut -c1-150 | sed 's/^/        /'
      return 1
    fi
    if [ "$n" -eq 12 ]; then
      say 'If the watch shows a question, choose MTP. If it is not seen at all, try another cable or another USB port.'
      say 'To copy it by hand instead, press Enter here.'
    fi
    if [ "$n" -lt 12 ]; then sleep 3; elif read -r -t 3 x; then return 1; fi
  done
}
by_hand() {
  LAID="$HOME/Ascend.prg"; cp "$W/Ascend.prg" "$LAID"
  say 'By hand it goes like this:'
  say "1. Get the free app OpenMTP, from the page that opens now ($HAND), and open it."
  say '2. Quit Garmin Express if it is open, also in the bar at the top of the screen. Plug the watch in.'
  say '3. On the left is your home folder with Ascend.prg. On the right open GARMIN, then Apps. Drag it over.'
  open "$HAND" 2>/dev/null; open -R "$LAID" 2>/dev/null
  printf '      Press Enter when it is on the watch: '; IFS= read -r x
}

main() {
  printf '\n  Ascend on your watch\n'
  case "$HOME" in /?*) ;; *) halt 'This Mac does not say where your home folder is.' ;; esac
  if [ "$(uname -s)" != Darwin ]; then halt 'This one is for a Mac. On Linux use make.sh, beside it.'; fi
  trap tidy EXIT; trap 'printf "\n"; exit 130' INT TERM HUP
  W="$(mktemp -d "${TMPDIR:-/tmp}/ascend.XXXXXX")" || halt 'No room for the work. Is the disk full?'

  step 1/4 "Garmin's kit"
  wait_kit
  DEV="$(sizes | cut -d' ' -f2)"
  if many; then
    DEV=''
    while [ -z "$DEV" ]; do
      printf '      Which size is your watch, 47 or 42? '; x=''; read -r x || halt 'Run the command again.'
      case "$x" in *47*) DEV=fr57047mm ;; *42*) DEV=fr57042mm ;; esac
    done
    if [ ! -f "$KIT/Devices/$DEV/compiler.json" ]; then
      say 'That one is not here yet. It goes on by itself when it is (SDK Manager, Devices, Forerunner 570).'
      while [ ! -f "$KIT/Devices/$DEV/compiler.json" ]; do sleep 3; done
    fi
    settle
  fi
  JAR="$(jar)"
  good "Here, with the Forerunner 570 in $(printf '%s' "$DEV" | sed 's/fr570//; s/mm/ mm/')"

  step 2/4 'Your line'
  ask_line

  step 3/4 'Building the app'
  say 'Downloading Java for it, 42 MB ...'
  if [ "$(uname -m)" = arm64 ]; then JA=aarch64; JSUM=b37759cce74d3104da243c5a4ca1f8a73d6d8811b4a1711028744ec5559f7eb0
  else JA=x64; JSUM=0fe26252c258ec239ea6d39a6a1f42b75025bff0d237e9ab3acb4782cef29439; fi
  fetch "$JFROM${JA}_mac_hotspot_17.0.17_10.tar.gz" "$W/java.tgz"
  if [ "$(shasum -a 256 "$W/java.tgz" | cut -c1-64)" != "$JSUM" ]; then halt 'The download of Java arrived damaged. Run the command again.'; fi
  tar -xzf "$W/java.tgz" -C "$W" || halt 'Java could not be unpacked. Is the disk full?'
  fetch "$CODE" "$W/code.tgz"
  mkdir "$W/code" && tar -xzf "$W/code.tgz" -C "$W/code" --strip-components 1 || halt 'The code could not be unpacked. Is the disk full?'
  APP="$W/code/watch/app"
  printf '(:background, :glance)\nmodule Pair {\n    const URL = "%s";\n    const KEY = "%s";\n}\n' "${L%|*}" "${L##*|}" > "$APP/source/Pair.mc"
  # the watch wants every app signed: with your own signature if there is one here, or else with one for this time
  KEY="$HOME/.ascend-watch/key.der"
  if [ ! -s "$KEY" ]; then
    KEY="$W/key.der"
    openssl genrsa -out "$W/key.pem" 4096 2>/dev/null && openssl pkcs8 -topk8 -inform PEM -outform DER -in "$W/key.pem" -out "$KEY" -nocrypt || halt 'The signature could not be made. Send a picture of this.'
  fi
  "$W/$JNAME/Contents/Home/bin/java" -Xms256m -Dfile.encoding=UTF-8 -Duser.language=en -Duser.country=US -Dapple.awt.UIElement=true -jar "$JAR" -f "$APP/monkey.jungle" -o "$W/Ascend.prg" -y "$KEY" -d "$DEV" -l 0 -r -w < /dev/null \
    && [ -s "$W/Ascend.prg" ] || halt 'It did not build. Send a picture of the lines above.'
  good 'Built'

  step 4/4 'Your watch'
  MTP="$(command -v mtp-sendfile)"
  if [ -z "$MTP" ]; then
    for b in "$(command -v brew)" /opt/homebrew/bin/brew /usr/local/bin/brew; do if [ -z "$BREW" ] && [ -x "$b" ]; then BREW="$b"; fi; done
    if [ -n "$BREW" ]; then
      say 'Getting the tool that reaches the watch (libmtp, with Homebrew) ...'
      export HOMEBREW_NO_AUTO_UPDATE=1 HOMEBREW_NO_ENV_HINTS=1 HOMEBREW_NO_INSTALL_CLEANUP=1
      USB="$("$BREW" list --versions libusb 2>/dev/null)"
      if [ -z "$("$BREW" list --versions libmtp 2>/dev/null)" ]; then MINE=1; "$BREW" install libmtp > "$W/brew.txt" 2>&1 < /dev/null; fi
      MTP="$("$BREW" --prefix 2>/dev/null)/bin/mtp-sendfile"
      if [ ! -x "$MTP" ]; then MTP=''; fi
    fi
  fi
  if [ -n "$MTP" ] && send; then good 'Copied'; else by_hand; fi

  printf '\n  %sNow unplug the watch, and open Ascend on it once.%s\n' "$G" "$O"
  printf '  From then on it sends by itself. Ascend tells you when its first message is in.\n'
  tidy
  printf '\n  All that this command brought is gone again from this Mac.\n'
  m="$(du -sk "$KIT" 2>/dev/null | cut -f1)"; m=$(((${m:-0} + 512) / 1024))
  printf "  Garmin's kit is still here (%s MB). When the first message is in, type y and press Enter to remove it too.\n" "$m"
  printf '  Enter alone keeps it: '; x=''; IFS= read -r x
  case "$x" in
    y | Y | yes | Yes | YES) rm -rf "$KIT"; printf '  Gone.' ;;
    *) printf '  Kept.' ;;
  esac
  printf ' The SDK Manager itself: sign out in it, and move it to the Trash.\n\n'
}
main
