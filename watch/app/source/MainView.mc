using Toybox.Application.Storage;
using Toybox.Graphics;
using Toybox.Lang;
using Toybox.Time;
using Toybox.WatchUi;

//! The first screen: his energy in a ring, what is on now or next, and when it was last sent. Opening it sends at once, and so does
//! coming back from the list with something ticked.
class MainView extends WatchUi.View {

    hidden var mSender;

    function initialize() {
        View.initialize();
        mSender = null;
    }

    function onShow() as Void {
        var at = Storage.getValue("at");
        if (at == null || Time.now().value() - at > 60 || Day.ticks("x").size() > 0 || Day.today() == null) {
            send();
        }
    }

    function send() as Void {
        if (mSender != null) {
            return;
        }
        mSender = new Sender(method(:onSent));
        WatchUi.requestUpdate();
        mSender.go();
    }

    function onSent(ok as Lang.Boolean) as Void {
        mSender = null;
        WatchUi.requestUpdate();
    }

    function onUpdate(dc as Graphics.Dc) as Void {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var r = w * 0.44;
        var e = Body.energy();
        dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_BLACK);
        dc.clear();
        if (dc has :setAntiAlias) {
            dc.setAntiAlias(true);
        }
        dc.setPenWidth(w / 24);
        dc.setColor(0x2a2466, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(w / 2, h / 2, r);
        dc.setColor(Say.colour(e), Graphics.COLOR_TRANSPARENT);
        if (e != null && e >= 100) {
            dc.drawCircle(w / 2, h / 2, r);
        } else if (e != null && e > 0) {
            dc.drawArc(w / 2, h / 2, r, Graphics.ARC_CLOCKWISE, 90, (450 - (e * 36) / 10) % 360);
        }
        // the two chevrons of Ascend
        dc.setPenWidth(w / 64);
        dc.setColor(0x25d69a, Graphics.COLOR_TRANSPARENT);
        chevron(dc, w / 2, h * 0.20, w * 0.045);
        chevron(dc, w / 2, h * 0.25, w * 0.045);
        var both = Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER;
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(w / 2, h * 0.44, Graphics.FONT_NUMBER_HOT, e == null ? "--" : e.toString(), both);
        var next = Day.line();
        if (next != null) {
            dc.drawText(w / 2, h * 0.66, Graphics.FONT_TINY, Say.fit(dc, next, Graphics.FONT_TINY, w * 0.74), both);
        }
        dc.setColor(0xb9b3ea, Graphics.COLOR_TRANSPARENT);
        if (next == null) {
            dc.drawText(w / 2, h * 0.66, Graphics.FONT_TINY, Day.today() == null ? "Energy" : "Nothing ahead", both);
        }
        dc.drawText(w / 2, h * 0.78, Graphics.FONT_XTINY, mSender != null ? "Sending" : Say.state(), both);
    }

    hidden function chevron(dc as Graphics.Dc, x, y, s) as Void {
        dc.drawLine(x - s, y + s * 0.8, x, y);
        dc.drawLine(x, y, x + s, y + s * 0.8);
    }
}

//! The button in the corner, a tap, or turning the page: his day. Holding the middle button on the left: send again.
class MainInput extends WatchUi.BehaviorDelegate {

    hidden var mView;

    function initialize(view) {
        BehaviorDelegate.initialize();
        mView = view;
    }

    function onSelect() as Lang.Boolean {
        if (!DayMenu.open()) {
            Storage.deleteValue("askAt");
            mView.send();
        }
        return true;
    }

    function onNextPage() as Lang.Boolean {
        return DayMenu.open();
    }

    function onPreviousPage() as Lang.Boolean {
        return DayMenu.open();
    }

    function onMenu() as Lang.Boolean {
        Storage.deleteValue("askAt");
        mView.send();
        return true;
    }
}
