using Toybox.Background;
using Toybox.System;
using Toybox.Time;

//! What wakes the closed app: the clock, every five minutes (the least Garmin allows), the end of a workout, and waking up.
module Arm {

    const EVERY = 300;

    function all() as Void {
        // asking again would start the five minutes over, so it is only asked for when it is not there yet
        var have = Background.getTemporalEventRegisteredTime();
        if (have == null || !(have instanceof Time.Duration) || have.value() != EVERY) {
            Background.registerForTemporalEvent(new Time.Duration(EVERY));
        }
        if ((Background has :registerForActivityCompletedEvent) && !Background.getActivityCompletedEventRegistered()) {
            Background.registerForActivityCompletedEvent();
        }
        if ((Background has :registerForWakeEvent) && !Background.getWakeEventRegistered()) {
            Background.registerForWakeEvent();
        }
    }
}
