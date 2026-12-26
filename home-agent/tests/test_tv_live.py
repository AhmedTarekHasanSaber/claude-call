"""Dec 26 23:10-23:15 he filmed the TV's live view 4 times: of 4 cameras only 2 showed, a different 2 each time (the
Haier TV has two hardware video decoders). At most HW_MAX tiles take the hardware decoder, the rest decode in software."""
import os, unittest

SRC = os.path.join(os.path.dirname(__file__), "..", "..", "tv", "app", "src", "main", "java", "com", "claudecall", "tv", "LiveActivity.java")


class LiveDecoders(unittest.TestCase):
    def test_at_most_two_hardware_decoders(self):
        s = open(SRC, encoding="utf-8").read()
        self.assertIn("static final int HW_MAX = 2;", s)
        self.assertIn("hw = fails < 2 && hwUsed < HW_MAX;", s)
        self.assertIn("m.setHWDecoderEnabled(false, false);", s)          # the others: software, not «HW if it can»
        self.assertNotIn("setHWDecoderEnabled(true, fails < 2)", s)


if __name__ == "__main__":
    unittest.main()
