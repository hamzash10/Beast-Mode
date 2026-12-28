using Toybox.Application;
using Toybox.Lang;
using Toybox.System;

//! Ascend on the watch. Opening it once is what arms it (Garmin lets nothing arm itself). From then on the watch sends
//! its numbers by itself, with the app closed.
//!
//! How the events are armed and a request is repeated follows two open projects, both under the MIT licence:
//! github.com/tallekene/backhaul and github.com/house-of-abbey/GarminHomeAssistant.
class AscendApp extends Application.AppBase {

    function initialize() {
        AppBase.initialize();
    }

    function onStart(state as Lang.Dictionary or Null) as Void {
    }

    function onStop(state as Lang.Dictionary or Null) as Void {
    }

    function getInitialView() {
        Arm.all();
        var view = new MainView();
        return [view, new MainInput(view)];
    }

    function getGlanceView() {
        return [new SmallView()];
    }

    function getServiceDelegate() as [System.ServiceDelegate] {
        return [new Service()];
    }
}
