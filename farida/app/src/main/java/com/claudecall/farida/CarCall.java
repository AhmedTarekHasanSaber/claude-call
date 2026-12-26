package com.claudecall.farida;

import android.content.Context;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.ContactsContract;
import android.telecom.TelecomManager;

/**
 * Calls from the car's box, on ITS OWN SIM (he chose it Dec 26): «كلّمي ماما» = the contact named so on the box. The names and numbers
 * live in the box's contacts only (never in git, logs or the NAS); he names them the way he calls them (بابا، ماما، مراتي …).
 */
final class CarCall {
    private CarCall() { }

    private static String norm(String s) {
        return s == null ? "" : s.replaceAll("[\\u064B-\\u0652\\u0640]", "").replaceAll("[أإآ]", "ا").replace('ة', 'ه').replace('ى', 'ي')
                .replaceAll("^(ال|يا )", "").replaceAll("\\s+", " ").trim().toLowerCase();
    }

    /** the number of the one contact whose name is what he said (whole name first, then a name that holds it); null = none or more than one */
    static String find(Context c, String who) {
        String w = norm(who); if (w.isEmpty()) return null;
        String exact = null, part = null; int parts = 0;
        try (Cursor k = c.getContentResolver().query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                new String[]{ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER}, null, null, null)) {
            while (k != null && k.moveToNext()) {
                String n = norm(k.getString(0)), num = k.getString(1);
                if (num == null) continue;
                if (n.equals(w)) { if (exact == null) exact = num; }
                else if (n.contains(w) || w.contains(n) && n.length() > 2) { if (part == null || !part.equals(num)) parts++; part = num; }
            }
        } catch (SecurityException e) { return null; }
        return exact != null ? exact : parts == 1 ? part : null;
    }

    /** → null, or why not */
    static String call(Context c, String who) {
        String num = who != null && who.replaceAll("[^0-9+]", "").length() >= 6 ? who.replaceAll("[^0-9+]", "") : find(c, who);
        if (num == null) return "no one called that in the box's contacts";
        try { c.startActivity(new Intent(Intent.ACTION_CALL, Uri.parse("tel:" + Uri.encode(num))).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return null; }
        catch (SecurityException e) { return "no permission to call"; }
        catch (Exception e) { return "the call didn't start"; }
    }

    static String hangUp(Context c) {
        try {
            TelecomManager t = (TelecomManager) c.getSystemService(Context.TELECOM_SERVICE);
            return t != null && t.endCall() ? null : "no call to end";
        } catch (SecurityException e) { return "no permission"; }
    }
}
