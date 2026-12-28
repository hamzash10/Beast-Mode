using Toybox.Activity;
using Toybox.ActivityMonitor;
using Toybox.Lang;
using Toybox.SensorHistory;
using Toybox.System;
using Toybox.Time;
using Toybox.UserProfile;

//! What the watch knows about its wearer at this moment.
(:background, :glance)
module Body {

    //! A history as one flat list, the newest first: a minute (since 1970), the value then, a minute, a value, and so on.
    //! One point every `step` minutes is enough for a line. Nothing older than minute `from`.
    function line(history, from as Lang.Number, step as Lang.Number) as Lang.Array {
        var out = [];
        if (history == null) {
            return out;
        }
        var last = 0;
        var s = history.next();
        while (s != null && out.size() < 120) {
            if (s.data != null && s.when != null) {
                var m = s.when.value() / 60;
                if (m < from) {
                    break;
                }
                if (last == 0 || last - m >= step) {
                    out.add(m);
                    out.add(s.data.toNumber());
                    last = m;
                }
            }
            s = history.next();
        }
        return out;
    }

    //! The level of the last three hours that is nearest to now, or null.
    function energy() {
        var l = line(SensorHistory.getBodyBatteryHistory({}), Time.now().value() / 60 - 180, 1440);
        return l.size() > 1 ? l[1] : null;
    }

    //! Everything that is sent, the lines from minute `from` on.
    function all(from as Lang.Number) as Lang.Dictionary {
        var w = {
            "t" => Time.now().value(),
            "b" => line(SensorHistory.getBodyBatteryHistory({}), from, 14),
            "s" => line(SensorHistory.getStressHistory({}), from, 14),
            "h" => line(SensorHistory.getHeartRateHistory({}), from, 14)
        };
        var i = ActivityMonitor.getInfo();
        put(w, "st", i.steps);
        put(w, "sg", i.stepGoal);
        put(w, "cl", i.calories);
        put(w, "ds", i.distance);
        if (i has :activeMinutesDay && i.activeMinutesDay != null) {
            put(w, "im", i.activeMinutesDay.total);
        }
        if (i has :respirationRate) {
            put(w, "rr", i.respirationRate);
        }
        if (i has :timeToRecovery) {
            put(w, "rc", i.timeToRecovery);
        }
        var a = Activity.getActivityInfo();
        if (a != null) {
            put(w, "hn", a.currentHeartRate);
        }
        put(w, "wb", System.getSystemStats().battery.toNumber());
        var done = workouts();
        if (done.size() > 0) {
            w["a"] = done;
        }
        return w;
    }

    function put(w as Lang.Dictionary, k as Lang.String, v) as Void {
        if (v != null) {
            w[k] = v;
        }
    }

    //! The workouts of the last two days, one after another: which sport, the minute it began (since 1970), its seconds, its metres.
    function workouts() as Lang.Array {
        var out = [];
        if (!(UserProfile has :getUserActivityHistory)) {
            return out;
        }
        var history = UserProfile.getUserActivityHistory();
        if (history == null) {
            return out;
        }
        var now = Time.now().value();
        var a = history.next();
        for (var n = 0; a != null && n < 60 && out.size() < 24; n += 1) {
            if (a.type != null && a.startTime != null && a.duration != null) {
                var at = a.startTime.value();
                // some watches count these from the last day of 1989
                if (at < now - 315360000) {
                    at += 631065600;
                }
                if (at > now - 172800 && at <= now) {
                    out.add(a.type);
                    out.add(at / 60);
                    out.add(a.duration.value());
                    out.add(a.distance == null ? 0 : a.distance.toNumber());
                }
            }
            a = history.next();
        }
        return out;
    }
}
