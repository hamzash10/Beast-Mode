using Toybox.Graphics;
using Toybox.Lang;
using Toybox.WatchUi;

//! The line in the list of glances: his energy, and what is on now or next. With nothing ahead, when it was last sent.
(:glance)
class SmallView extends WatchUi.GlanceView {

    function initialize() {
        GlanceView.initialize();
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        var h = dc.getHeight();
        var e = Body.energy();
        var left = Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER;
        dc.setColor(Graphics.COLOR_TRANSPARENT, Graphics.COLOR_BLACK);
        dc.clear();
        dc.setColor(Say.colour(e), Graphics.COLOR_TRANSPARENT);
        dc.drawText(0, h * 0.28, Graphics.FONT_TINY, "Ascend " + (e == null ? "" : e.toString()), left);
        dc.setColor(Graphics.COLOR_LT_GRAY, Graphics.COLOR_TRANSPARENT);
        var next = Day.line();
        dc.drawText(0, h * 0.72, Graphics.FONT_XTINY, next == null ? Say.state() : next, left);
    }
}
