# الكاميرات: مين اللي باين

## من «Cameras and clips on the TV» في الدفتر القديم
- **«شخص مش معروف» is named from his phone with a tap** (he asked Dec 26, through the cameras thread): an event's faces that
  match nobody in Farida's one people list are kept in RAM only (128 bytes + a 96 px picture, 3 days, 40 at most;
  `cam_strangers.py`, `cam_eyes.who_faces`, `_frame_crop`); «الكليبات» shows them as a purple «+ شخص مش معروف»
  (`sids` in the clip list, `strangerView`); his tap shows the face (devices ops `cam_stranger`, `cam_stranger_name`
  {sid, id | name}, `cam_stranger_forget`, the home Wi-Fi only) and never sends the event to the TV. A name he gives lends
  that face to the person for the cameras (`/data/cam_named.json`, mode 600, written only on his tap; `with_named`); a new
  name is made as a person with no face yet, like the album's; her list is never changed otherwise. Names and pictures never
  in git, logs or ntfy. UGREEN Photos' «People» can't be read without the NAS password, so the album faces stand in for it
  (the album page shows the named + the 40 biggest groups first, «اعرض الباقي»). Tests `AStrangerIsNamedWithATap`, `stranger_ui.js`.
- **Person or not, decided at home** (Dec 22 «ابدأ في تطوير كشف الأشخاص بإنذارات غلط أقل»): `cam_eyes.py`, a YOLOv4-tiny on
  OpenCV in its own container `cam-eyes` (like Farida's ears: 127.0.0.1:8978, 600 MB, never swaps, cpu-shares 256; the
  model fetched once and checked by sha256; ~100 MB once on volume1, nothing per event). Each new event clip: 12 frames (960 wide) over the event itself (its json's event..event_end, not the 30 s before / after) in
  RAM → «person check …: a person / no person / couldn't tell · today: N with, M without» in the camera log. Step 1 only
  WATCHES (nothing held back) so the false alerts are measured first; holding back a no-person event (still in «الكليبات»)
  comes only with his OK. Eyes down = everything as before (fail open). Test `PersonCheck`.
- **Faces from his album** (Dec 22, he chose «ابدأ بصور الألبوم» after the probe found UGREEN Photos' people in its
  own Postgres, open only with the NAS's password, which is never asked): `album_faces.py`. At night (01:00–06:00; a
  first 400 photos at once the very first time) each album photo is read once over `ssh nas` into RAM at 1280 px, the
  cameras' eyes find its faces (Farida's YuNet + SFace, `/faces` gives boxes now), each good face (≥ 48 px, sure ≥ 0.8)
  kept as 128 int8 bytes in `/data/album_faces.json` (mode 600, written once a batch and on his taps); the eyes group
  them (`/cluster`, cosine 0.45); a group with < 4 faces or < 3 photos is not shown. His phone, «الكاميرات» →
  «وشوش من الألبوم» (home Wi-Fi only): each group's picture (a 96 px crop of its best face), «مين ده؟» or the NAS's guess
  («فلان؟», a group like someone Farida knows ≥ 0.45: one tap «أيوه»), a typed name (a name she knows, else a new
  person `ph` as her «ضيف شخص»), «اخفيه», and an on / off switch. A named group lends the cameras its 24 newest faces
  (`with_album`, a copy: her list is never changed). Photos is only read: never written, renamed or merged. Counts only
  in logs. Tests: `test_album_faces.py`, `web/tests/album_ui.js`. Still to come: the tablet using the album's faces
  (asked of the farida-tablet thread).
- **Her event still shows the person** (Dec 22 «حطلي اللحظه اللي فيها الشخص مش الصوره فاضيه», a photo of her
  «الكاميرا شافت حد» on the empty door): the still is the frame of the event where the cameras' eyes see the person best
  (`person_moment`, 20 frames over its from..till); eyes down or nobody sure (< 0.3) = the old moment (a second in).
  Test `test_her_still_is_the_moment_with_the_person`.
- **The cameras know Farida's people** (Dec 22 «فريده phone لما تشوف حد فالكاميرا تتعرف علي شخصيته… تشارك فريده تابلت
  فقائمه الاشخاص»): the event's frames go through Farida's OWN YuNet + SFace (taken out of `/data/farida.apk`,
  `cam_eyes.face_models_from_apk`, written only when they change), matched to HER list `/data/farida_people.json` with
  her threshold (cosine ≥ 0.363, best over each person's looks: `cam_eyes.who`): one list, a name learned on either
  side is known on both. Only the ids go into the clip's own json (`who`, `strangers` = unknown faces, the same one
  once); the name is looked up when shown (a rename follows): «الكليبات» rows and the logbook («سلمى على Outdoor»,
  «شخص مش معروف»). Logs say counts only («faces in …: N seen, K known, M not known»), never a name. Tests
  `CameraFacesAreFaridasPeople`, `clips_ui.js`. Still to come: the name in the phone's فريدة call context (voice-core,
  farida-mobile) and «add this face» with one tap from the phone.
