# her biggest day of internet in his month (15 -> 15): what fills the ring on her screen (build 150, Dec 28)
import os, sys, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import agent
class Top(unittest.TestCase):
    def test_the_biggest_day_of_the_month(self):
        T = agent._farida_net_top; d = {"2026-12-14": 3000.0, "2026-12-15": 852.0, "2026-12-24": 1215.04, "2026-12-28": 5000.0, "2027-01-14": 900.0}
        self.assertEqual(T(d, "2026-12-28"), (1215.0, "2026-12-24"))   # not before the 15th, not today
        self.assertEqual(T(d, "2027-01-14"), (5000.0, "2026-12-28")); self.assertEqual(T(d, "2027-01-15"), (0.0, ""))   # over the new year; the 15th begins again
        self.assertEqual(T(d, "2026-12-14"), (0.0, "")); self.assertEqual(T({}, "2026-12-20"), (0.0, ""))
if __name__ == "__main__": unittest.main()
