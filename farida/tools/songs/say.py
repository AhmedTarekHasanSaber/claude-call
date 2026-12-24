# How each syllable of the book is said, sound by sound: it tells the machine what to look for in a take (a hiss, a hum, a closed mouth, an open vowel)
# and where a syllable's vowel begins, which is what has to land on the beat.
#   vowels  a e i o u @     two together = one that slides (ai in «my»)
#   ' a catch in the throat (ء, and ق the way Cairo says it) · b d g p t k · f s S(sh) T(th) x(خ) H(ح) h · v z D(the) J(j) G(غ) 3(ع) · m n l r w y · C(ch)
VOWELS = "aeiou@"

EN = {k: v for w in """
if:'if you're:yor hap:hap py:pi and:'and you:yu know:nou it:'it clap:klap your:yor hands:handz then:Den face:feis will:wil sure:Sur ly:li show:Sou stomp:stomp feet:fit
shout:Saut hoo:hu ray:rei twin:twin kle:k@l lit:lit tle:t@l star:star how:hau i:'ai won:wan der:d@r what:wat are:'ar up:'ap a:'@ bove:bav the:D@ world:w@rld so:sou high:hai
like:laik dia:dai mond:m@nd in:'in sky:skai old:'old mac:mak don:don ald:'ald had:had farm:farm e:'i o:'ou on:'on his:hiz he:hi cow:kau with:wiT moo:mu here:hir there:Der
ev:'ev ery:ri where:wer duck:dak quack:kwak row:rou boat:bout gent:Jent down:daun stream:strim mer:mer ri:ri life:laif is:'iz but:bat dream:drim
b:bi c:si d:di f:'ef g:Ji h:'eiC j:Jei k:kei l:'el m:'em n:'en p:pi q:kyu r:'ar s:'es t:ti u:yu v:vi dou:da ble:b@l x:'eks y:wai z:zi now:nau my:mai cs:siz next:nekst
time:taim won't:wount sing:sin me:mi sy:si bit:bit spi:spai went:went wa:wo ter:t@r spout:spaut came:keim rain:rein washed:woSt out:'aut sun:san dried:draid all:'ol gain:gen
""".split() for k, v in [w.split(":")]}

# Arabic is written nearly as it is said; only these are not
AR = {"لو": "lau", "إيه": "'eh", "ليه": "leh", "هيه": "heh", "فيه": "fih", "زي": "zay", "ره": "ruh", "له": "luh", "ده": "du", "طه": "tuh", "موا": "mu", "وه": "wah", "جه": "geh", "الس": "sa", "وال": "wil", "وف": "wif",
      "أو": "'o", "كيك": "kek", "غيط": "Get", "غي": "Ge", "بو": "bo", "فوق": "fo'", "و": "wi", "صبح": "sobH", "هل": "hal", "دي": "de"}
AR.update({k: k2 for k, k2 in (x.split(":") for x in "نج:nig حل:Hil تس:tis نل:nil من:min لم:lim حت:Hit نغ:niG سل:sil لت:lit عت:3it يد:yid دن:din بك:buk دك:dik كل:kul شغ:SuG".split())})   # a short vowel that isn't «a» and isn't written
LET = dict(zip("بتثجحخدذرزسشصضطظعغفقكلمنهةءأإئؤ", "btsgHxdzrzsSsdtz3Gf'klmnh_'''''"))
MARK = {"\u064e": "a", "\u064f": "u", "\u0650": "i"}

def _ar(w):
    if w in AR: return AR[w]
    out = ""; i = 0
    while i < len(w):
        c = w[i]; seen = any(p in VOWELS for p in out)
        if c in MARK: out += MARK[c]
        elif c in "اىآ": out += "" if seen else ("a" if i else "'a")
        elif c == "ة": out += "" if seen else "a"
        elif c in "وي": out += {"و": "w", "ي": "y"}[c] if (i == 0 or seen or w[i + 1:i + 2] in tuple(MARK) + ("ا",)) else {"و": "u", "ي": "i"}[c]
        elif c in LET: out += LET[c]
        elif c not in "\u0651\u0652": raise ValueError(f"how is «{w}» said?")
        i += 1
    if not any(p in VOWELS for p in out): out = out[:1] + ("i" if out[:1] == "'" and w[0] == "إ" else "a") + out[1:]   # its short vowel isn't written: after the first letter
    elif w[0] in "أإ" and out[1:2] not in tuple(VOWELS): out = out[0] + ("i" if w[0] == "إ" else "a") + out[1:]
    return out

def said(syl, lang):
    """«Twin» → ("tw", "i", "n"): what comes before its vowel, the vowel, what comes after"""
    p = ("'ei" if syl == "A" else EN[syl.lower()]) if lang == "en" else _ar(syl)   # («A» the letter, «a» the word)
    a = next(i for i, c in enumerate(p) if c in VOWELS); b = a
    while b < len(p) and p[b] in VOWELS: b += 1
    return p[:a], p[a:b], p[b:]

if __name__ == "__main__":
    import book
    for lang in ("ar", "en"):
        seen = {}
        for s in book.SONGS:
            if s["lang"] == lang:
                for v in s["verses"]:
                    for l in v["lines"]:
                        if not l[0].startswith("*"):
                            for w in l[0].split():
                                for y in w.split("-"): seen.setdefault(y, "·".join(said(y, lang)))
        print(lang, len(seen), "  ".join(f"{k} {v}" for k, v in seen.items()))
