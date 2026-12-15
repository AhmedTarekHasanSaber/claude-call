"""tv.sh against a pretend TV (a fake adb): the volume he sets from the app must really change (Dec 15: «زرار الصوت مش
بيعلي و يوطي، بيعرض بس الحاله»), by the set when the TV takes it, else by the remote's volume keys."""
import os, stat, subprocess, tempfile, unittest

TV = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "tv.sh")
FAKE = r'''#!/bin/sh
# a pretend TV: its volume is in $TVD/vol; MODE says what it listens to (set / keys / none)
[ "$1" = "-s" ] && shift 2
case "$*" in
  connect*) echo "connected to x" ;;
  get-state) echo device ;;
  *"volume --stream 3 --get"*) echo "[v] will control stream=3 (STREAM_MUSIC)"; echo "[v] will get volume"; echo "[v] volume is $(cat $TVD/vol) in range [0..100]" ;;
  *"volume --stream 3 --set "*) [ "$MODE" = set ] && echo "${*##* }" > $TVD/vol ;;
  *"input keyevent"*)
    echo "$*" >> $TVD/keys
    [ "$MODE" = keys ] && for k in "$@"; do v=$(cat $TVD/vol)
      [ "$k" = KEYCODE_VOLUME_UP ] && echo $((v+1)) > $TVD/vol; [ "$k" = KEYCODE_VOLUME_DOWN ] && echo $((v-1)) > $TVD/vol; done ;;
  *"pm list packages"*) printf 'package:com.plexapp.android\npackage:com.google.android.youtube.tv\n' ;;
esac
exit 0
'''

class TvVolume(unittest.TestCase):
    def run_tv(self, mode, start, *args):
        d = tempfile.mkdtemp()
        open(os.path.join(d, "tv_ip"), "w").write("10.0.0.9")
        open(os.path.join(d, "vol"), "w").write(str(start))
        adb = os.path.join(d, "adb"); open(adb, "w").write(FAKE); os.chmod(adb, os.stat(adb).st_mode | stat.S_IEXEC)
        env = dict(os.environ, PATH=d + ":" + os.environ["PATH"], TV_DATA=d, TVD=d, MODE=mode)
        out = subprocess.run(["sh", TV, *args], env=env, capture_output=True, text=True, timeout=60).stdout
        keys = open(os.path.join(d, "keys")).read() if os.path.exists(os.path.join(d, "keys")) else ""
        return out, int(open(os.path.join(d, "vol")).read()), keys.count("KEYCODE_VOLUME_")

    def test_the_tv_takes_the_set(self):
        out, vol, keys = self.run_tv("set", 35, "vol", "20")
        self.assertEqual(vol, 20); self.assertEqual(keys, 0)
        self.assertIn("volume is 20", out); self.assertNotIn("volume keys", out)

    def test_a_tv_that_ignores_the_set_gets_the_remote_keys(self):
        out, vol, keys = self.run_tv("keys", 35, "vol", "20")
        self.assertEqual(vol, 20); self.assertEqual(keys, 15)
        self.assertIn("volume is 20", out); self.assertIn("15 volume keys", out)
        out, vol, keys = self.run_tv("keys", 20, "vol", "23")
        self.assertEqual(vol, 23); self.assertEqual(keys, 3)

    def test_keys_that_move_nothing_are_not_flooded(self):
        out, vol, keys = self.run_tv("none", 35, "vol", "80")
        self.assertEqual(vol, 35); self.assertEqual(keys, 4)   # a few to try, never the other 41
        self.assertIn("don't move", out)

    def test_just_reading_presses_nothing(self):
        out, vol, keys = self.run_tv("keys", 35, "vol")
        self.assertEqual((vol, keys), (35, 0)); self.assertIn("volume is 35", out)

    def test_every_package_is_listed(self):
        out, _, _ = self.run_tv("set", 1, "pkgs")
        self.assertEqual(out.split(), ["com.google.android.youtube.tv", "com.plexapp.android"])

if __name__ == "__main__":
    unittest.main()
