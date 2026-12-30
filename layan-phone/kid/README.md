# Layan's own parts for `farida/ -Playan` (he asked Dec 30)

His words: «المايك يكون شغال على طول … الشاشة تكون بالعرض … نفس الإمكانيات اللي موجودة على التابلت … متشال منها بس الحاجات اللي تحت على اليمين
(الطقس والأخبار والكاميرا) … زرار واحد بس اللي هو لوحة النجوم تتفرج عليه». The flavor is the tablet thread's (farida/); these files are layan-phone 163's
own, taken whole into one package so nothing she has is lost when it updates over 163: compiled here against android-34 + tsn.aar.

- Package `com.claudecall.farida.kid` (no name clashes with the tablet's Nas / Ts / Updater). Copy the folder into the flavor's source set
  (e.g. `farida/app/src/layan/java/com/claudecall/farida/kid/`). Entry: `Kid.java` (its header says what the host calls).
- SAME prefs file ("board") and key as 163: her link, her place's yes and her Tailscale survive the update. applicationId stays
  `com.claudecall.layan`, the same signing key, targetSdk 34 (silent self-update), versionCode = the release N.
- The launcher entry today is the alias `.Farida`; the flavor's own launcher activity replaces it (one entry: rule 4).
- Her place's notice opens the host activity (`Kid.onCreate` remembers it); its icon is the app's own.

Manifest (the flavor's), beside the tablet's own:
```xml
<uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" />
<uses-permission android:name="android.permission.UPDATE_PACKAGES_WITHOUT_USER_ACTION" />
<uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_BACKGROUND_LOCATION" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
<uses-permission android:name="android.permission.WAKE_LOCK" />
<application android:usesCleartextTraffic="true" …>
  <receiver android:name="com.claudecall.farida.kid.Installed" android:exported="false" />
  <service android:name="com.claudecall.farida.kid.TsService" android:exported="false" android:process=":ts" />
  <service android:name="com.claudecall.farida.kid.Place" android:foregroundServiceType="location" android:exported="false" />
  <service android:name="com.claudecall.farida.kid.UpJob" android:permission="android.permission.BIND_JOB_SERVICE" android:exported="false" />
  <receiver android:name="com.claudecall.farida.kid.UpJob$Boot" android:exported="true">
    <intent-filter><action android:name="android.intent.action.BOOT_COMPLETED" /><action android:name="android.intent.action.MY_PACKAGE_REPLACED" /></intent-filter>
  </receiver>
</application>
```
Gradle: `implementation files('../../android/app/libs/tsn.aar')` (Tailscale node «farida-layan», control port 47259; the tablet's own Ts must not
start in this flavor). No camera permission (decided: none until he says otherwise).

The page: linking with the «أماكني» code of her row (`Kid.req("POST","/board/pair",{code})`; an answer without `only:"place"` → `Kid.newKey()` and
refused), her place's ONE yes (`agree()` + `mapSet(true)`), his Tailscale QR from `ts()`, «الإصدار N» + «✓ آخر نسخة» / «فيه أحدث: M» from
`version()` / `newest()`, a tap on it = `upNow()`; the stars board read with `GET /board/v.json` (403 or `mine:false` = hidden). See
`layan-phone/app/src/main/assets/index.html` for each of them working today.
