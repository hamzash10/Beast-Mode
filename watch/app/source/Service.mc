using Toybox.Activity;
using Toybox.Application.Storage;
using Toybox.Background;
using Toybox.Lang;
using Toybox.System;
using Toybox.Time;

//! What runs while the app is closed. It has half a minute, and ends with Background.exit(), once the answer is there.
(:background)
class Service extends System.ServiceDelegate {

    hidden var mSender;

    function initialize() {
        ServiceDelegate.initialize();
        mSender = null;
    }

    function onTemporalEvent() as Void {
        // at night once in a quarter of an hour is plenty
        var at = Storage.getValue("at");
        if (System.getClockTime().hour < 6 && at != null && Time.now().value() - at < 840) {
            Background.exit(null);
            return;
        }
        send();
    }

    function onActivityCompleted(activity as { :sport as Activity.Sport, :subSport as Activity.SubSport }) as Void {
        send();
    }

    function onWakeTime() as Void {
        send();
    }

    hidden function send() as Void {
        mSender = new Sender(method(:done));
        mSender.go();
    }

    function done(ok as Lang.Boolean) as Void {
        Background.exit(null);
    }
}
