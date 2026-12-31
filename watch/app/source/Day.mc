using Toybox.Application.Storage;
using Toybox.Lang;
using Toybox.System;
using Toybox.Time;
using Toybox.Time.Gregorian;

//! What is on today, as Ascend has left it with his script. One time is a list: its id, the minutes of the day it begins and
//! ends at (both 0: any time), 1 when it is done, and its name.
//! In the storage: "day" the last answer, "dayAt" when it came, "x" what was ticked here and still has to be sent, "y" what was
//! ticked here at all. A tick is four things in a row: the time's id, its day, when he ticked it, 1 for done and 0 for not.
(:background, :glance)
module Day {

    //! A day as the app names it, 2027-01-05: today, or so many days ahead.
    function key(ahead as Lang.Number) as Lang.String {
        var d = Gregorian.info(Time.now().add(new Time.Duration(ahead * 86400)), Time.FORMAT_SHORT);
        return d.year.format("%04d") + "-" + d.month.format("%02d") + "-" + d.day.format("%02d");
    }

    function minute() as Lang.Number {
        var t = System.getClockTime();
        return t.hour * 60 + t.min;
    }

    function clock(m as Lang.Number) as Lang.String {
        var n = m % 1440;
        return (n / 60).format("%02d") + ":" + (n % 60).format("%02d");
    }

    //! The times of a day out of an answer, or null.
    function times(day, d as Lang.String) {
        if (!(day instanceof Lang.Dictionary) || !(day["D"] instanceof Lang.Dictionary)) {
            return null;
        }
        var l = day["D"][d];
        return l instanceof Lang.Array ? l : null;
    }

    function today() {
        return times(Storage.getValue("day"), key(0));
    }

    //! The first that is not done and not over yet: what is on now, or what comes next. -1 when nothing does.
    function next(l) as Lang.Number {
        var m = minute();
        for (var i = 0; l != null && i < l.size(); i += 1) {
            if (l[i][3] != 1 && l[i][2] > m) {
                return i;
            }
        }
        return -1;
    }

    //! In one line: "18:00 Strength", or null when there is nothing to say.
    function line() {
        var l = today();
        var i = next(l);
        return i < 0 ? null : clock(l[i][1]) + " " + l[i][4];
    }

    //! Is it time to ask for the list again?
    function stale() as Lang.Boolean {
        var at = Storage.getValue("dayAt");
        return at == null || Time.now().value() - at > 1500 || today() == null;
    }

    //! How many minutes apart it sends: a number the app can change without a cable.
    function every() as Lang.Number {
        var day = Storage.getValue("day");
        if (day instanceof Lang.Dictionary && day["c"] instanceof Lang.Dictionary && day["c"]["iv"] instanceof Lang.Number) {
            return day["c"]["iv"];
        }
        return 5;
    }

    function mark(day, id, d, v) as Void {
        var l = times(day, d);
        for (var i = 0; l != null && i < l.size(); i += 1) {
            if (id.equals(l[i][0])) {
                l[i][3] = v;
            }
        }
    }

    //! A fresh list. What he ticked here after the app wrote it is not in it yet, and still counts.
    function keep(day) as Void {
        if (!(day instanceof Lang.Dictionary) || !(day["D"] instanceof Lang.Dictionary) || day["at"] == null) {
            return;
        }
        var y = ticks("y");
        var left = [];
        for (var i = 0; i + 3 < y.size(); i += 4) {
            if (y[i + 2] > day["at"] && y[i + 2] > Time.now().value() - 172800) {
                mark(day, y[i], y[i + 1], y[i + 3]);
                left.addAll(y.slice(i, i + 4));
            }
        }
        Storage.setValue("y", left);
        Storage.setValue("day", day);
        Storage.setValue("dayAt", Time.now().value());
    }

    function ticks(k as Lang.String) as Lang.Array {
        var l = Storage.getValue(k);
        return l instanceof Lang.Array ? l : [];
    }

    //! Done, or not done after all, from the wrist.
    function tick(id, v as Lang.Number) as Void {
        var day = Storage.getValue("day");
        mark(day, id, key(0), v);
        Storage.setValue("day", day);
        var t = [id, key(0), Time.now().value(), v];
        add("x", t);
        add("y", t);
    }

    function add(k as Lang.String, t as Lang.Array) as Void {
        var l = ticks(k);
        l.addAll(t);
        // more than forty that never got through are too many to keep
        Storage.setValue(k, l.size() > 160 ? l.slice(l.size() - 160, l.size()) : l);
    }

    //! These have arrived. What was ticked in the meantime still has to go.
    function sent(these as Lang.Array) as Void {
        var l = ticks("x");
        var left = [];
        for (var i = 0; i + 3 < l.size(); i += 4) {
            var gone = false;
            for (var n = 0; n + 3 < these.size() && !gone; n += 4) {
                gone = these[n + 2] == l[i + 2] && l[i].equals(these[n]);
            }
            if (!gone) {
                left.addAll(l.slice(i, i + 4));
            }
        }
        Storage.setValue("x", left);
    }

    function done(id) as Lang.Boolean {
        var l = today();
        for (var i = 0; l != null && i < l.size(); i += 1) {
            if (id.equals(l[i][0])) {
                return l[i][3] == 1;
            }
        }
        return false;
    }
}
