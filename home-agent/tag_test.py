"""Try the tag → speaker flow now, as a notice from the phone would run it:
python3 /app/tag_test.py "Detected movement by <tag>"   (with no text: the last notice in /data/tags.log)"""
import sys
sys.path.insert(0, "/app")
import agent as A

notice = " ".join(sys.argv[1:]).strip()
if not notice:
    try: notice = [l for l in open(A.TAG_LOG, encoding="utf-8") if " -> said" not in l][-1][20:].strip()
    except (OSError, IndexError): sys.exit("no notice yet: give one, e.g. \"Detected movement by <tag>\"")
print("notice:", notice)
print("will say:", A.tag_phrase(notice))
A.tag_last.clear()
A.on_tag(notice)
print(open(A.TAG_LOG, encoding="utf-8").read().splitlines()[-1])
