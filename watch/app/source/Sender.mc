using Toybox.Application.Storage;
using Toybox.Communications;
using Toybox.Lang;
using Toybox.PersistedContent;
using Toybox.System;
using Toybox.Time;

//! One delivery: read, send, and note what came of it. "at" is when something last arrived (seconds), "code" how the last try
//! ended: -1 it was never told where to, 0 there was no phone, else what the answer said.
//! What was ticked on the watch goes along. The answer may bring his day with it; when it does not, and the list here is an old one, it
//! is asked for by itself: a question that a phone follows to where Google keeps the answer.
(:background)
class Sender {

    hidden var mDone;
    hidden var mBody;
    hidden var mTries;
    hidden var mTicks;
    hidden var mOk;

    function initialize(done) {
        mDone = done;
        mBody = null;
        mTries = 0;
        mTicks = [];
        mOk = false;
    }

    function go() as Void {
        if (Pair.URL.length() < 12 || Pair.KEY.length() < 12) {
            note(-1, null);
            return;
        }
        if (!online()) {
            note(0, null);
            return;
        }
        // back to when something last arrived, and half an hour more: what comes twice does no harm, what is missing would.
        // Never more than twelve hours
        var from = Time.now().value() / 60 - 720;
        var at = Storage.getValue("at");
        if (at != null && at / 60 - 30 > from) {
            from = at / 60 - 30;
        }
        var w = Body.all(from);
        w["av"] = 2;
        mTicks = Day.ticks("x");
        if (mTicks.size() > 0) {
            w["x"] = mTicks;
        }
        mBody = { "k" => Pair.KEY, "w" => w, "d" => 1 };
        post();
    }

    hidden function post() as Void {
        Communications.makeWebRequest(
            Pair.URL,
            mBody,
            {
                :method       => Communications.HTTP_REQUEST_METHOD_POST,
                :headers      => { "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON },
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            },
            method(:onAnswer)
        );
    }

    function onAnswer(
        code as Lang.Number,
        data as Lang.Dictionary or Lang.String or PersistedContent.Iterator or Null
    ) as Void {
        // the radio is busy now and then (-1 to -104), and lets the same request through a moment later
        if (code < 0 && code >= -104 && mTries < 2) {
            mTries += 1;
            post();
            return;
        }
        note(code, data);
    }

    hidden function online() as Lang.Boolean {
        var s = System.getDeviceSettings();
        if ((s has :connectionAvailable) && s.connectionAvailable != null) {
            return s.connectionAvailable;
        }
        return s.phoneConnected;
    }

    hidden function note(code as Lang.Number, data) as Void {
        var ok = false;
        var said = code;
        if (code == 200) {
            // the script says so itself: {"ok": 1}, or {"e": "key"} when the key is an old one
            ok = !(data instanceof Lang.Dictionary) || data["e"] == null;
            if (!ok) {
                said = "key".equals(data["e"]) ? -2 : -3;
            }
        } else if (code == 302 || code == 405 || code == 411) {
            // Google's script answers with a signpost to where its answer lies, and not every phone finds its way there.
            // By then the numbers are in
            ok = true;
        }
        if (ok) {
            Storage.setValue("at", Time.now().value());
            if (mTicks.size() > 0) {
                Day.sent(mTicks);
            }
        }
        Storage.setValue("code", said);
        mBody = null;
        mOk = ok;
        if (ok && data instanceof Lang.Dictionary && data["day"] != null) {
            Day.keep(data["day"]);
        } else if (ok && Day.stale() && !asked()) {
            ask();
            return;
        }
        end();
    }

    // a script from before does not know the question: it is not asked every five minutes
    hidden function asked() as Lang.Boolean {
        var at = Storage.getValue("askAt");
        return at != null && Time.now().value() - at < 600;
    }

    // the first half of the key opens the list, and nothing else
    hidden function ask() as Void {
        Storage.setValue("askAt", Time.now().value());
        Communications.makeWebRequest(
            Pair.URL,
            { "r" => Pair.KEY.substring(0, 20) },
            {
                :method       => Communications.HTTP_REQUEST_METHOD_GET,
                :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
            },
            method(:onDay)
        );
    }

    function onDay(
        code as Lang.Number,
        data as Lang.Dictionary or Lang.String or PersistedContent.Iterator or Null
    ) as Void {
        Storage.setValue("dcode", code);
        if (code == 200) {
            Day.keep(data);
        }
        end();
    }

    hidden function end() as Void {
        if (mDone != null) {
            mDone.invoke(mOk);
        }
    }
}
