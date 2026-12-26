import sys, os, unittest
sys.path.insert(0, os.path.join(os.path.dirname(__file__), ".."))
import agent

class CamVol(unittest.TestCase):
    def tearDown(self): agent.CAM_LOUD.clear()

    def test_loud_cameras_are_lowered_to_the_others(self):
        agent.CAM_LOUD.update({"Cam2": [-50], "Cam3": [-48], "Car Cam": [-18], "Car Cam 2": [-20]})
        self.assertTrue(100 <= agent.cam_vol("Cam2") <= 130)   # the quietest is raised a little at most
        self.assertLess(agent.cam_vol("Car Cam"), 60)
        self.assertLess(agent.cam_vol("Car Cam 2"), 60)
        self.assertLessEqual(agent.cam_vol("Cam3"), 130)

    def test_nothing_measured_is_as_is(self):
        self.assertEqual(agent.cam_vol("Cam2"), 100)
        agent.CAM_LOUD["Cam2"] = [-40]
        self.assertEqual(agent.cam_vol("Cam2"), 100)

    def test_one_loud_moment_is_not_the_usual(self):
        agent.CAM_LOUD.update({"Cam2": [-50, -50, -10], "Cam3": [-50]})
        self.assertEqual(agent.cam_vol("Cam2"), 100)

    def test_alike_cameras_are_left_as_they_are(self):
        agent.CAM_LOUD.update({"Cam2": [-50], "Cam3": [-48]})
        self.assertEqual(agent.cam_vol("Cam2"), 100); self.assertEqual(agent.cam_vol("Cam3"), 100)

if __name__ == "__main__": unittest.main()
