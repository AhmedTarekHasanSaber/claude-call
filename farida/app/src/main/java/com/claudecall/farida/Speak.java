package com.claudecall.farida;

import android.content.Context;
import android.speech.tts.TextToSpeech;
import android.speech.tts.Voice;
import android.util.Log;
import java.util.Locale;

/** Build 24 part 3 (he said Dec 21 «كمّل الجزء التالت: تفهم وترد من غير نت»): her voice with NO internet: the tablet's own
 *  speech engine (Android TextToSpeech, offline voices only), Arabic when it has it. Used only for her answers from the
 *  house (talk.js houseAsk) while Gemini can't be reached. state(): "ar" (an Arabic offline voice), "ar-net" (Arabic
 *  only online), "other:<lang>", "none", "wait". Nothing is recorded or sent. */
final class Speak {
    private static TextToSpeech tts;
    private static volatile String state = "wait";
    private static Locale lang = null;

    static synchronized void init(Context c) {
        if (tts != null) return;
        tts = new TextToSpeech(c.getApplicationContext(), (st) -> {
            if (st != TextToSpeech.SUCCESS) { state = "none"; return; }
            try {
                for (Locale l : new Locale[]{ new Locale("ar", "EG"), new Locale("ar", "SA"), new Locale("ar") }) {
                    int r = tts.isLanguageAvailable(l);
                    if (r >= TextToSpeech.LANG_AVAILABLE) { lang = l; break; }
                }
                if (lang == null) { Locale d = tts.getDefaultVoice() != null ? tts.getDefaultVoice().getLocale() : Locale.getDefault(); state = "other:" + d.getLanguage(); return; }
                tts.setLanguage(lang);
                boolean offline = false;
                try { for (Voice v : tts.getVoices()) if ("ar".equals(v.getLocale().getLanguage()) && !v.isNetworkConnectionRequired()) { offline = true; if (v.getName().toLowerCase(Locale.ROOT).contains("female") || v.getName().contains("-x-")) tts.setVoice(v); } }
                catch (Throwable t) { offline = true; }
                state = offline ? "ar" : "ar-net";
                tts.setSpeechRate(1.0f); tts.setPitch(1.1f);
            } catch (Throwable t) { state = "none"; Log.w("Farida", "tts: " + t); }
        });
    }
    static String state() { return state + (tts != null && tts.getDefaultEngine() != null ? "@" + tts.getDefaultEngine() : ""); }
    static boolean say(String text) {
        if (tts == null || lang == null || text == null || text.isEmpty() || Meet.on()) return false;   // (build 85: not a word in a meeting)
        return tts.speak(text, TextToSpeech.QUEUE_ADD, null, "farida" + System.nanoTime()) == TextToSpeech.SUCCESS;
    }
    static void stop() { try { if (tts != null) tts.stop(); } catch (Throwable t) {} }
}
