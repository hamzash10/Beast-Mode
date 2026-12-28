using Toybox.Application.Storage;
using Toybox.Lang;
using Toybox.Time;

//! In a few words: when something last arrived, or what is in the way.
(:glance)
module Say {

    function state() as Lang.String {
        var code = Storage.getValue("code");
        var at = Storage.getValue("at");
        if (code == null) {
            return "Not sent yet";
        }
        if (code == -1 || code == -2) {
            return "Set it up again";
        }
        if (at == null) {
            return code == 0 ? "No phone nearby" : "Not sent (" + code.toString() + ")";
        }
        return "Sent " + ago(Time.now().value() - at);
    }

    function ago(s as Lang.Number) as Lang.String {
        if (s < 90) {
            return "just now";
        }
        if (s < 3600) {
            return (s / 60).toString() + " min ago";
        }
        if (s < 172800) {
            return (s / 3600).toString() + " h ago";
        }
        return (s / 86400).toString() + " days ago";
    }

    //! his energy in the colours the app gives it
    function colour(e) as Lang.Number {
        if (e == null) {
            return 0x8a83c9;
        }
        if (e >= 62) {
            return 0x25d69a;
        }
        return e >= 35 ? 0x4fc3ff : 0xffb14a;
    }
}
