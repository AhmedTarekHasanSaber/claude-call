PHONE CALL (the owner's rule, 2026-12-05: every Claude program also rings his phone through his Claude Call app):
Whenever this run sends the owner a message, also ring his phone with the same news, said short (max ~500 characters, Egyptian Arabic, plain text: no markdown, links or emoji).
1. Write this JSON (UTF-8) to a file call.json:
   {"id":"<32 random hex chars>","title":"<CALLER>","caller":"<CALLER>","source":"<SOURCE>","icon":"<ICON>","topic":"<TOPIC>","question":"<the short summary>","options":[]}
   TOPIC: "alert" if something is broken/down or was fixed after a failure, "decision" if he must decide something, "report" for a normal report, "info" for a routine all-good line.
2. POST it to https://ntfy.sh/<CHANNEL>-q
   - Linux/Mac shell: curl -fsS --data-binary @call.json https://ntfy.sh/<CHANNEL>-q
   - Windows PowerShell: Invoke-RestMethod -Method Post -Uri https://ntfy.sh/<CHANNEL>-q -InFile call.json -ContentType 'application/json; charset=utf-8'
   Try your own shell first; if it has no internet, send it from the computer you are already using. Do not wait for an answer. If both fail, add one line about it to your message and carry on.
