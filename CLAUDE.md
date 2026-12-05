# Claude Call: notes for Claude

The owner talks Egyptian Arabic. Reply in Egyptian colloquial, not فصحى.

## Shipping a new APK to the owner's phone (always do it this way)
Links to GitHub, ntfy or anywhere else do NOT download on the owner's phone.
1. Build with a higher `-PversionCode` and update `dist/claude-call.apk` and `dist/version.json` (commit + push).
2. Copy the APK to a versioned name in the repo root, e.g. `ClaudeCall-10.apk` (ignored by git).
3. Send that file **in the chat** as an attachment (SendUserFile, display "attach").
   The owner downloads it from the Claude app and taps «تحديث». Don't send download links.
4. From APK 13 the app updates itself (OTA-style): run `CLAUDE_CALL_CHANNEL=<channel> ./tools-push-update.sh`
   after pushing (waits 5 min for the GitHub cache, then pings the phone). The app also checks every hour.
   Still send the attachment as a fallback.

Prefer web UI changes (`web/` + `./release-ui.sh`): they reach the phone by themselves.
Only build an APK when the change needs native code.

## Secrets: never commit
The ntfy channel, the Gemini key, the home secret, and the keystore password.
