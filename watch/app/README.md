# Ascend on the watch

A small app for the Forerunner 570. Every five minutes, with the app closed, the watch sends your energy, strain, pulse, steps and
the workouts of the last two days to your own script (`watch/Code.gs`), and Ascend shows them. You never have to open Garmin
Connect for them. It has to stay installed on your phone and be allowed to run in the background, because that is how a Garmin
watch reaches the internet.

It also shows your day. The first screen and the glance say what is on now or comes next. The button at the top on the right (or a tap,
or turning the page) opens the list of today, the next one in front: choosing a time ticks it, choosing it again takes the tick back. A
tick is sent at once, or with the next numbers when the phone is away, and is in Ascend within a minute. The list comes from your script
too, where Ascend leaves today and tomorrow, so it is there after midnight as well. What you change in the app later counts more than an
older tick. Holding the middle button on the left sends everything again.

It talks to your script and to nobody else. The key it carries opens two things: putting numbers and ticks in, and, with its first half
alone, reading the list of the day.

## Putting it on your watch, once

Ascend guides you through the same steps: Watch, "Let your watch send by itself". For a newer version it is the same command once more
(Watch, "Your day on the watch"); the watch keeps its settings, and Ascend has to be opened on it once.

1. **The script.** Paste the new `watch/Code.gs` over the old one in your Apps Script project and save. Deploy, Manage
   deployments, the pencil, Version: New version, Deploy. The address stays the same.
2. **Garmin's kit.** Get the SDK Manager from [Garmin](https://developer.garmin.com/connect-iq/sdk/), sign in, download the newest
   SDK, and under Devices the Forerunner 570 in the size of your watch.
3. **Build it, and put it on the watch.**

   *On Windows* one command does all of it. Plug the watch in with its cable, let Ascend copy the command (your line is already in
   it), paste it into PowerShell and press Enter. It is [`windows.ps1`](windows.ps1): it says what is missing and goes on by itself
   when it is there, gets a Java of its own, builds the app and copies it onto the watch. It asks for no rights as an administrator.
   What it keeps is in `AppData\Local\Ascend`, and your signature in `.ascend-watch`.

   *On a Mac* it is one command, too. Plug the watch in, let Ascend copy the command, paste it into Terminal, and paste your line
   when it asks for it. It is [`mac.sh`](mac.sh). macOS does not show the watch's folders, so it reaches them with the `mtp-sendfile`
   of [libmtp](https://github.com/libmtp/libmtp), which it gets with Homebrew. Without Homebrew, or when the watch does not answer, it
   says how to copy the file by hand with OpenMTP. Garmin Express has to be closed. It takes away again all that it brought, and at
   the end it asks whether Garmin's kit should go as well: the watch needs none of it any more.

   *On Linux*, with Java 17 or newer:

   ```bash
   git clone https://github.com/hamzash10/Beast-Mode.git
   cd Beast-Mode/watch/app
   ./make.sh
   ```

   It asks for a line that Ascend copies for you, and builds `bin/Ascend.prg`. The line holds your address and key. It stays in
   `bin/`, which Git leaves out. Then plug the watch in and copy `Ascend.prg` into `GARMIN/Apps`.

   The file vanishes from there once the watch has taken it; that is how it should be.
4. **Open Ascend once on the watch.** Garmin lets no app arm itself, so nothing is sent before that.

## When something is not right

| On the watch | What it means |
|---|---|
| Sent just now, Sent 4 min ago | All is well |
| No phone nearby | Bluetooth is off, or the phone is away. What was missed is sent when it is back, up to twelve hours |
| Set it up again | The key is not the script's any more. Copy the line again and build again |
| Not sent (-104) | The phone is there, but Garmin Connect on it is not running. Open it once, and let it run in the background |
| Not sent (another number) | Send a picture of it |
| No list opens | The script is an old one, or Ascend was not opened since the newer app is on the watch. Open it once on the phone, then press the button again |
| The names are boxes or read backwards | In Ascend: Watch, "Names in English on the watch" |

## How it is made

`source/Body.mc` reads the watch, `Sender.mc` sends, `Service.mc` is what runs while the app is closed, `Arm.mc` arms it, and
`MainView.mc`, `DayMenu.mc` and `SmallView.mc` are what you see, and `Day.mc` keeps the list of the day and what was ticked. Between midnight
and six it sends every fifteen minutes; by day every five, or every ten or fifteen as set in Ascend, without a cable. How events are armed
and a request is repeated follows two open projects, both under the MIT licence:
[Backhaul](https://github.com/tallekene/backhaul) and [GarminHomeAssistant](https://github.com/house-of-abbey/GarminHomeAssistant).
