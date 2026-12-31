using Toybox.Attention;
using Toybox.Lang;
using Toybox.WatchUi;

//! His day as a list, the one that is on now or next in front. Choosing one ticks it, choosing it again takes the tick back.
module DayMenu {

    function open() as Lang.Boolean {
        var l = Day.today();
        if (l == null || l.size() == 0) {
            return false;
        }
        var i = Day.next(l);
        var menu = new WatchUi.CheckboxMenu({ :title => "Today", :focus => i < 0 ? 0 : i });
        for (var n = 0; n < l.size(); n += 1) {
            menu.addItem(new WatchUi.CheckboxMenuItem(
                l[n][4],
                l[n][2] == 0 ? "Any time" : Day.clock(l[n][1]) + " - " + Day.clock(l[n][2]),
                l[n][0],
                l[n][3] == 1,
                null
            ));
        }
        WatchUi.pushView(menu, new DayInput(), WatchUi.SLIDE_UP);
        return true;
    }
}

class DayInput extends WatchUi.Menu2InputDelegate {

    function initialize() {
        Menu2InputDelegate.initialize();
    }

    function onSelect(item) as Void {
        var v = Day.done(item.getId()) ? 0 : 1;
        Day.tick(item.getId(), v);
        item.setChecked(v == 1);
        if (Attention has :vibrate) {
            Attention.vibrate([new Attention.VibeProfile(50, 80)]);
        }
    }

    // the first screen sends what was ticked as soon as it is back
    function onBack() as Void {
        WatchUi.popView(WatchUi.SLIDE_DOWN);
    }

    function onDone() as Void {
        WatchUi.popView(WatchUi.SLIDE_DOWN);
    }
}
