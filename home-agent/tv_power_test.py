"""Try what happens to the TV after a power cut, without a real cut: unplug the TV, plug it back (don't turn it on),
then run: python3 /app/tv_power_test.py   → it should come on, then go back to sleep, and stay on the network."""
import sys
sys.path.insert(0, "/app")
import agent as A
A.cam_log = lambda s: None
print("before:", A.tv("status"), flush=True)
print(A.tv_after_power())
