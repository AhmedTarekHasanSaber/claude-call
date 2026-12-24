# What does somebody who never saw the words hear? Whisper, if it is on this machine (nothing is fetched): the words it writes by itself, how sure it is of the words we
# know, and about when each one starts. Used to choose between two takes and to say honestly whether the singing is still understood; the notes don't depend on it.
import difflib, glob, os, re
import numpy as np
from scipy.signal import resample_poly

HUB = os.path.join(os.environ.get("HF_HOME", os.path.expanduser("~/.cache/huggingface")), "hub")
_ears = {}

def which(lang):
    """the listener for a language among those on this machine: for Arabic an Egyptian one (the plain small one writes «سأف بقديك» for «صقّف بإيديك»), for English the small one"""
    here = [d for d in glob.glob(os.path.join(HUB, "models--*whisper*", "snapshots", "*")) if os.path.exists(os.path.join(d, "model.bin"))]
    size = lambda d: os.path.getsize(os.path.join(d, "model.bin")); egypt = [d for d in here if "egypt" in d.lower()]; big = [d for d in egypt if "large" in d.lower()]; small = [d for d in here if "small" in d.lower() and d not in egypt]
    return min((big or egypt or small or here) if lang == "ar" else (small or here), key=size, default=None)

def ear(lang):
    """the listener, or None when there is none here"""
    d = os.environ.get("SONGS_WHISPER") or which(lang)
    if d not in _ears:
        try:
            if not d: raise FileNotFoundError("none in " + HUB)
            from faster_whisper import WhisperModel; _ears[d] = WhisperModel(d, device="cpu", compute_type="int8", cpu_threads=int(os.environ.get("SONGS_THREADS", "4")), local_files_only=True)
        except Exception as e: print(f"(no Whisper here: {type(e).__name__}: {str(e)[:80]}; the words are not checked)"); _ears[d] = None
    return _ears[d]

def plain(t):
    """the letters that matter: no dots, no vowel marks, one kind of alef"""
    t = re.sub("[\u064b-\u0652\u0640]", "", t.lower()); t = re.sub("[أإآا]", "ا", t).replace("ة", "ه").replace("ى", "ي"); return re.sub(r"[^\w]+", " ", t).strip()

def same(said, heard):
    """how much of the known words is in what was heard (0-1), letter by letter: «اي اي او» and «E-I-E-I-O» are a spelling, not a mistake. Read up to where it fits the best: Whisper stutters, and wrote «سنة حلوة يا جميل» six times for one"""
    a, w = plain(said).replace(" ", ""), plain(heard).split(); share = lambda b: sum(m.size for m in difflib.SequenceMatcher(None, a, b, False).get_matching_blocks()) / max(1, len(a), .8 * len(b))
    return max([share(b) for b in ("".join(w[:n]) for n in range(1, len(w) + 1)) if 2 * len(b) >= len(a)] or [share("".join(w))])

def listen(x, sr, text, lang):
    """→ {"heard": what it writes, "sure": how sure it is of each known word (0-1), "at": when each starts (s)}; None when nobody listens here"""
    m = ear(lang)
    if m is None: return None
    from faster_whisper.tokenizer import Tokenizer; from faster_whisper.audio import pad_or_trim
    y = resample_poly(x, 2, sr // 8000).astype(np.float32); f = m.feature_extractor(np.concatenate([y, np.zeros(8000, np.float32)]))[..., :-1]; n = f.shape[-1]
    size = int(np.clip(np.ceil(n / 100) * 100 + 100, 600, 3000)); e = m.encode(pad_or_trim(f, size))   # (only as much time as there is sound: a whole half minute costs four times more)
    tok = Tokenizer(m.hf_tokenizer, True, task="transcribe", language=lang); r = m.model.generate(e, [list(tok.sot_sequence) + [tok.no_timestamps]], beam_size=5, max_length=120, suppress_blank=True)[0]
    heard = tok.decode([t for t in r.sequences_ids[0] if t < tok.eot]).strip(); w = [q for q in m.find_alignment(tok, [tok.encode(" " + text)], e, min(n, size))[0] if re.search(r"\w", q["word"])]; k = len(text.split())
    if len(w) == k: return {"heard": heard, "sure": [float(q["probability"]) for q in w], "at": [float(q["start"]) for q in w]}
    return {"heard": heard, "sure": [float(np.mean([q["probability"] for q in w] or [0]))] * k, "at": [None] * k}   # (its pieces don't make our words)
