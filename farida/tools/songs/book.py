# The songs فريدة sings with the children (he said Dec 23: «تتعلم تغني مقاطع من اغاني زي if you haby and you know it و حجات كده للاطفال»).
# Tunes: traditional ones, nobody's property any more. The Egyptian words are ours, written for these tunes; the English ones are the old verses.
#
# A TUNE is a list of lines, a line is «note/beats» one after the other, | = a bar (for the eye only):
#   G3/.5 = the G below middle C for half a beat;  _/1 = a rest;  x/1 = a clap (cue) on a rest of one beat
# THE WORDS of a verse: one text line for each line of the tune. Words are split by blanks, a word's syllables by «-»: one syllable per note (never a
#   rest). What is written on her screen is the second text, word for word the same number of words. «*» in place of a line = that line of the tune with the words it had before
#   («*1» = the first line's own take again, on this line's notes).
# CUES: what her screen does on the beat: x in the tune takes the verse's own cue (clap, stomp, cheer …).

TUNES = {
    "happy": {"beats": 4, "bpm": 112, "swing": .56, "lines": [
        "G3/.5 G3/.5 | C4/.5 C4/.5 C4/.5 C4/.5 C4/.5 C4/.5 B3/.5 C4/.5 | D4/1 x/1 x/1",
        "G3/.5 G3/.5 | D4/.5 D4/.5 D4/.5 D4/.5 D4/.5 D4/.5 C4/.5 D4/.5 | E4/1 x/1 x/1",
        "E4/.5 E4/.5 | F4/.5 F4/.5 F4/.5 F4/.5 A4/.5 A4/.5 F4/.5 F4/.5 | E4/.5 E4/.5 E4/.5 D4/.5 C4/.5 C4/.5",
        "E4/.5 E4/.5 | D4/.5 D4/.5 D4/.5 C4/.5 B3/.5 B3/.5 A3/.5 B3/.5 | C4/1 x/1 x/1"],
        "chords": ["C", "C", "G", "G", "G", "G", "C", "C", "F", "F", "C", "C", "G", "G", "C", "C"]},   # two beats each, from the first whole bar
    "star": {"beats": 4, "bpm": 96, "lines": [
        "C4/1 C4/1 G4/1 G4/1 | A4/1 A4/1 G4/2",
        "F4/1 F4/1 E4/1 E4/1 | D4/1 D4/1 C4/2",
        "G4/1 G4/1 F4/1 F4/1 | E4/1 E4/1 D4/2",
        "G4/1 G4/1 F4/1 F4/1 | E4/1 E4/1 D4/2",
        "C4/1 C4/1 G4/1 G4/1 | A4/1 A4/1 G4/2",
        "F4/1 F4/1 E4/1 E4/1 | D4/1 D4/1 C4/2"],
        "chords": ["C", "C", "F", "C", "F", "C", "G", "C", "C", "F", "C", "G", "C", "F", "C", "G", "C", "C", "F", "C", "F", "C", "G", "C"]},
    "farm": {"beats": 4, "bpm": 132, "lines": [
        "C4/1 C4/1 C4/1 G3/1 | A3/1 A3/1 G3/2 | E4/1 E4/1 D4/1 D4/1 | C4/3",
        "G3/1 | C4/1 C4/1 C4/1 G3/1 | A3/1 A3/1 G3/2 | E4/1 E4/1 D4/1 D4/1 | C4/3",
        "G3/.5 G3/.5 | C4/1 C4/1 C4/1 G3/.5 G3/.5 | C4/1 C4/1 C4/2",
        "C4/.5 C4/.5 C4/1 C4/.5 C4/.5 C4/1 | C4/.5 C4/.5 C4/.5 C4/.5 C4/1 C4/1",
        "C4/1 C4/1 C4/1 G3/1 | A3/1 A3/1 G3/2 | E4/1 E4/1 D4/1 D4/1 | C4/4"],
        "chords": ["C", "C", "F", "C", "C", "G", "C", "C", "C", "C", "F", "C", "C", "G", "C", "C", "C", "C", "C", "C", "C", "C", "C", "C", "C", "C", "F", "C", "C", "G", "C", "C"]},
    "jacques": {"beats": 4, "bpm": 116, "lines": [
        "C4/1 D4/1 E4/1 C4/1 | C4/1 D4/1 E4/1 C4/1",
        "E4/1 F4/1 G4/2 | E4/1 F4/1 G4/2",
        "G4/.5 A4/.5 G4/.5 F4/.5 E4/1 C4/1 | G4/.5 A4/.5 G4/.5 F4/.5 E4/1 C4/1",
        "C4/1 G3/1 C4/2 | C4/1 G3/1 C4/2"],
        "chords": ["C"] * 16},
    "bridge": {"beats": 4, "bpm": 120, "lines": [
        "G4/1.5 A4/.5 G4/1 F4/1 | E4/1 F4/1 G4/2",
        "D4/1 E4/1 F4/2 | E4/1 F4/1 G4/2",
        "G4/1.5 A4/.5 G4/1 F4/1 | E4/1 F4/1 G4/2",
        "D4/2 G4/2 | E4/1 C4/3"],
        "chords": ["C", "C", "C", "C", "G", "G", "C", "C", "C", "C", "C", "C", "G", "G", "C", "C"]},
    "birthday": {"beats": 3, "bpm": 108, "lines": [
        "G3/.75 G3/.25 | A3/1 G3/1 C4/1 | B3/2",
        "G3/.75 G3/.25 | A3/1 G3/1 D4/1 | C4/2",
        "G3/.75 G3/.25 | G4/1 E4/1 C4/1 | B3/1 A3/1",
        "F4/.75 F4/.25 | E4/1 C4/1 D4/1 | C4/2"],
        "chords": ["C", "G", "G", "C", "C", "F", "C", "C"]},   # a bar each
    "row": {"beats": 2, "bpm": 88, "triple": True, "lines": [   # 6/8: a beat is three quavers, written here in thirds: 1t = a third of a beat
        "C4/3t C4/3t | C4/2t D4/1t E4/3t",
        "E4/2t D4/1t E4/2t F4/1t | G4/6t",
        "C5/1t C5/1t C5/1t G4/1t G4/1t G4/1t | E4/1t E4/1t E4/1t C4/1t C4/1t C4/1t",
        "G4/2t F4/1t E4/2t D4/1t | C4/6t"],
        "chords": ["C", "C", "C", "C", "C", "C", "G", "C"]},   # a bar each
    "spider": {"beats": 2, "bpm": 92, "triple": True, "lines": [
        "G3/1t | C4/2t C4/1t C4/2t D4/1t | E4/3t E4/2t E4/1t | D4/2t C4/1t D4/2t E4/1t | C4/3t _/3t",
        "E4/3t E4/2t F4/1t | G4/3t _/2t G4/1t | F4/2t E4/1t F4/2t G4/1t | E4/3t _/3t",
        "C4/3t C4/2t D4/1t | E4/3t _/2t E4/1t | D4/2t C4/1t D4/2t E4/1t | C4/3t _/1t",
        "G3/1t G3/1t | C4/2t C4/1t C4/2t D4/1t | E4/3t E4/2t E4/1t | D4/2t C4/1t D4/2t E4/1t | C4/5t"],
        "chords": ["C", "C", "G", "C", "C", "C", "G", "C", "C", "C", "G", "C", "C", "C", "G", "C"]},
    "abc": {"beats": 4, "bpm": 104, "lines": [
        "C4/1 C4/1 G4/1 G4/1 | A4/1 A4/1 G4/2",
        "F4/1 F4/1 E4/1 E4/1 | D4/.5 D4/.5 D4/.5 D4/.5 C4/2",
        "G4/1 G4/1 F4/2 | E4/1 E4/1 D4/2",
        "G4/.5 G4/.5 G4/1 F4/2 | E4/1 E4/1 D4/2",
        "C4/1 C4/1 G4/1 G4/1 | A4/1 A4/1 G4/2",
        "F4/1 F4/1 E4/1 E4/1 | D4/1 D4/1 C4/2"],
        "chords": ["C", "C", "F", "C", "F", "C", "G", "C", "C", "F", "C", "G", "C", "F", "C", "G", "C", "C", "F", "C", "F", "C", "G", "C"]},
    "fox": {"beats": 4, "bpm": 112, "lines": [   # the playground chant (no written tune: the falling third every child sings)
        "G4/.5 G4/.5 E4/1 A4/1 G4/1 | G4/.5 G4/.5 E4/.5 A4/.5 G4/.5 G4/.5 E4/1",
        "G4/.5 G4/.5 E4/.5 A4/.5 G4/.5 G4/.5 E4/1 | G4/.5 G4/.5 E4/.5 A4/.5 G4/.5 E4/.5 C4/1"],
        "chords": ["C", "C", "C", "C", "C", "C", "C", "C"]},
}

SONGS = [
    # ---------------------------------------------------------------- Egyptian words, ours
    {"id": "happy-ar", "lang": "ar", "tune": "happy", "title": "لو مبسوطة وفرحانة", "ask": ["مبسوطه", "مبسوط", "فرحانه", "صقفي", "صقف"], "verses": [
        {"cue": "clap", "lines": [
            ["لو مب-سو-طة وِ-فر-حا-نة صق-قَ-في", "لو مبسوطة وفرحانة صقّفي!"], ["*1", ""],
            ["لو مب-سو-طة وِ-فر-حا-نة وِب-تِ-سام-تِك تبان ع-لي-نا", "لو مبسوطة وفرحانة وابتسامتك تبان علينا"], ["لو مب-سو-طة وِ-فر-حا-نة صق-قَ-في", "لو مبسوطة وفرحانة صقّفي!"]]},
        {"cue": "stomp", "lines": [
            ["لو مب-سو-طة وِ-فر-حا-نة دب-دِ-بي", "لو مبسوطة وفرحانة دبدبي!"], ["*1", ""],
            ["*v1.3", ""], ["لو مب-سو-طة وِ-فر-حا-نة دب-دِ-بي", "لو مبسوطة وفرحانة دبدبي!"]]},
        {"cue": "cheer", "lines": [
            ["لو مب-سو-طة وِ-فر-حا-نة قو-لي هيه", "لو مبسوطة وفرحانة قولي هيه!"], ["*1", ""],
            ["*v1.3", ""], ["لو مب-سو-طة وِ-فر-حا-نة قو-لي هيه", "لو مبسوطة وفرحانة قولي هيه!"]]}]},
    {"id": "star-ar", "lang": "ar", "tune": "star", "title": "نجمة نجمة إنتي إيه", "ask": ["نجمه", "النجمه", "نجوم"], "verses": [
        {"cue": "star", "lines": [
            ["نج-مة نج-مة إن-تي إيه", "نجمة نجمة إنتي إيه؟"], ["فوق لِ-وح-دك قع-دة ليه", "فوق لوحدك قاعدة ليه؟"],
            ["زي-يِ فص-صِ مِن أل-ماظ", "زي فصّ من ألماظ"], ["نو-ره حل-وِ في الس-ما", "نوره حلو في السما"], ["*1", ""], ["*2", ""]]},
        {"cue": "moon", "lines": [
            ["نج-مة تس-هر وال-قَ-مر", "نجمة تسهر والقمر"], ["عل-بِ-يوت وِ-عش-شَ-جر", "عالبيوت وعالشجر"],
            ["نا-موا نا-موا يا و-لاد", "ناموا ناموا يا ولاد"], ["بك-رة نل-عب من جِ-ديد", "بكره نلعب من جديد"], ["*1", ""], ["*2", ""]]}]},
    {"id": "farm-ar", "lang": "ar", "tune": "farm", "title": "عمو سالم عنده غيط", "ask": ["سالم", "غيط", "الغيط", "المزرعه", "الحيوانات"], "verses": [
        {"cue": "cow", "lines": [
            ["عم-مو سا-لم عن-ده غيط إي-يا إي-يا أو", "عمو سالم عنده غيط، إيا إيا أو!"], ["و-جو-وه غي-طه فيه بَ-قر إي-يا إي-يا أو", "وجوه غيطه فيه بقر، إيا إيا أو!"],
            ["هِ-نا موو موو موو وه-ناك موو موو موو", "هنا موو موو موو، وهناك موو موو موو"], ["هِ-نا موو هِ-ناك موو كل-لِ حت-تة موو موو", "هنا موو، هناك موو، كل حتة موو موو!"], ["*1", ""]]},
        {"cue": "dog", "lines": [
            ["*v1.1", ""], ["و-جو-وه غي-طه فيه كِ-لاب إي-يا إي-يا أو", "وجوه غيطه فيه كلاب، إيا إيا أو!"],
            ["هِ-نا هاو هاو هاو وه-ناك هاو هاو هاو", "هنا هاو هاو هاو، وهناك هاو هاو هاو"], ["هِ-نا هاو هِ-ناك هاو كل-لِ حت-تة هاو هاو", "هنا هاو، هناك هاو، كل حتة هاو هاو!"], ["*v1.1", ""]]},
        {"cue": "chicken", "lines": [
            ["*v1.1", ""], ["و-جو-وه غي-طه فيه فِ-راخ إي-يا إي-يا أو", "وجوه غيطه فيه فراخ، إيا إيا أو!"],
            ["هِ-نا كاك كاك كاك وه-ناك كاك كاك كاك", "هنا كاك كاك كاك، وهناك كاك كاك كاك"], ["هِ-نا كاك هِ-ناك كاك كل-لِ حت-تة كاك كاك", "هنا كاك، هناك كاك، كل حتة كاك كاك!"], ["*v1.1", ""]]}]},
    {"id": "wake-ar", "lang": "ar", "tune": "jacques", "title": "قومي يلا يا قمر", "ask": ["قومي", "يا قمر", "الديك", "سنان", "السنان", "اصحي"], "verses": [
        {"cue": "sun", "lines": [
            ["قو-مي يل-لا قو-مي يل-لا", "قومي يلا، قومي يلا"], ["يا قَ-مر يا قَ-مر", "يا قمر، يا قمر!"],
            ["ديك إص-صبح بي-يد-دن ديك إص-صبح بي-يد-دن", "ديك الصبح بيدّن، ديك الصبح بيدّن"], ["كو-كو كو كو-كو كو", "كوكو كو، كوكو كو!"]]},
        {"cue": "teeth", "lines": [
            ["يل-لا نغ-سل يل-لا نغ-سل", "يلا نغسل، يلا نغسل"], ["كل لِس-نان كل لِس-نان", "كل السنان، كل السنان!"],
            ["فوق وِ-تحت وِ-جو-وه فوق وِ-تحت وِ-جو-وه", "فوق وتحت وجوه، فوق وتحت وجوه"], ["شي-كا شيك شي-كا شيك", "شيكا شيك، شيكا شيك!"]]}]},
    {"id": "baba-ar", "lang": "ar", "tune": "bridge", "title": "بابا جه من الشغل جه", "ask": ["بابا جه", "بابا", "الشغل", "كيك", "ماما"], "verses": [
        {"cue": "heart", "lines": [
            ["با-با جه مِش-شغ-لِ جه", "بابا جه مالشغل جه"], ["يا هَ-لا يا هَ-لا", "يا هلا، يا هلا!"], ["*1", ""], ["هات-لي بو-سة", "هاتلي بوسة!"]]},
        {"cue": "cake", "lines": [
            ["ما-ما عم-لت لي-نا كيك", "ماما عملت لينا كيك"], ["يا سَ-لام يا سَ-لام", "يا سلام، يا سلام!"], ["*1", ""], ["نا-كل حت-تة", "ناكل حتة!"]]}]},
    {"id": "birthday-ar", "lang": "ar", "tune": "birthday", "title": "سنة حلوة يا جميل", "ask": ["عيد ميلاد", "سنه حلوه"], "verses": [
        {"cue": "cake", "lines": [
            ["سَ-نة حل-وة يا جميل", "سنة حلوة يا جميل"], ["*1", ""], ["سَ-نة حل-وة يا حباي-بي", "سنة حلوة يا حبايبي"], ["*1", ""]]}]},
    {"id": "fox-ar", "lang": "ar", "tune": "fox", "title": "التعلب فات فات", "ask": ["التعلب", "تعلب", "فات فات"], "verses": [
        {"cue": "fox", "lines": [
            ["إت-تع-لب فات فات وف-دي-له سب-عِ لف-فات", "التعلب فات فات، وفديله سبع لفات"], ["وِد-دب-بة وِق-عت فِل-بير طل-لع-هل عص-فو-رِل كبير", "والدبة وقعت فالبير، طلّعها العصفور الكبير"]]}]},
    # ---------------------------------------------------------------- the old English verses
    {"id": "happy-en", "lang": "en", "tune": "happy", "title": "If you're happy and you know it", "ask": ["happy", "هابي", "if you", "اف يو"], "verses": [
        {"cue": "clap", "lines": [
            ["If you're hap-py and you know it clap your hands", "If you're happy and you know it, clap your hands!"], ["*1", ""],
            ["If you're hap-py and you know it then your face will sure-ly show it", "If you're happy and you know it, then your face will surely show it"], ["If you're hap-py and you know it clap your hands", "If you're happy and you know it, clap your hands!"]]},
        {"cue": "stomp", "lines": [
            ["If you're hap-py and you know it stomp your feet", "If you're happy and you know it, stomp your feet!"], ["*1", ""], ["*v1.3", ""], ["If you're hap-py and you know it stomp your feet", "If you're happy and you know it, stomp your feet!"]]},
        {"cue": "cheer", "lines": [
            ["If you're hap-py and you know it shout hoo-ray", "If you're happy and you know it, shout hooray!"], ["*1", ""], ["*v1.3", ""], ["If you're hap-py and you know it shout hoo-ray", "If you're happy and you know it, shout hooray!"]]}]},
    {"id": "star-en", "lang": "en", "tune": "star", "title": "Twinkle twinkle little star", "ask": ["twinkle", "توينكل", "تونكل", "star"], "verses": [
        {"cue": "star", "lines": [
            ["Twin-kle twin-kle lit-tle star", "Twinkle, twinkle, little star"], ["How I won-der what you are", "How I wonder what you are"],
            ["Up a-bove the world so high", "Up above the world so high"], ["Like a dia-mond in the sky", "Like a diamond in the sky"], ["*1", ""], ["*2", ""]]}]},
    {"id": "farm-en", "lang": "en", "tune": "farm", "title": "Old MacDonald had a farm", "ask": ["macdonald", "ماكدونالد", "farm", "فارم"], "verses": [
        {"cue": "cow", "lines": [
            ["Old Mac-Don-ald had a farm E I E I O", "Old MacDonald had a farm, E I E I O!"], ["And on his farm he had a cow E I E I O", "And on his farm he had a cow, E I E I O!"],
            ["With a moo moo here and a moo moo there", "With a moo moo here, and a moo moo there"], ["Here a moo there a moo ev-ery where a moo moo", "Here a moo, there a moo, every where a moo moo!"], ["*1", ""]]},
        {"cue": "duck", "lines": [
            ["*v1.1", ""], ["And on his farm he had a duck E I E I O", "And on his farm he had a duck, E I E I O!"],
            ["With a quack quack here and a quack quack there", "With a quack quack here, and a quack quack there"], ["Here a quack there a quack ev-ery where a quack quack", "Here a quack, there a quack, every where a quack quack!"], ["*v1.1", ""]]}]},
    {"id": "row-en", "lang": "en", "tune": "row", "title": "Row, row, row your boat", "ask": ["row", "رو رو", "boat", "المركب", "مركب"], "twice": True, "verses": [
        {"cue": "boat", "lines": [
            ["Row row row your boat", "Row, row, row your boat"], ["Gent-ly down the stream", "Gently down the stream"],
            ["Mer-ri-ly mer-ri-ly mer-ri-ly mer-ri-ly", "Merrily, merrily, merrily, merrily"], ["Life is but a dream", "Life is but a dream"]]}]},
    {"id": "abc-en", "lang": "en", "tune": "abc", "title": "A B C", "ask": ["abc", "ايه بي سي", "الحروف", "alphabet"], "verses": [
        {"cue": "star", "lines": [
            ["A B C D E F G", "A B C D E F G"], ["H I J K L M N O P", "H I J K L M N O P"], ["Q R S T U V", "Q R S, T U V"], ["dou-ble-u X Y and Z", "W, X, Y and Z"],
            ["Now I know my A B Cs", "Now I know my A B Cs"], ["Next time won't you sing with me", "Next time won't you sing with me?"]]}]},
    {"id": "spider-en", "lang": "en", "tune": "spider", "title": "The itsy bitsy spider", "ask": ["spider", "سبايدر", "itsy", "العنكبوت", "عنكبوت"], "verses": [
        {"cue": "spider", "lines": [
            ["The it-sy bit-sy spi-der went up the wa-ter spout", "The itsy bitsy spider went up the water spout"], ["Down came the rain and washed the spi-der out", "Down came the rain and washed the spider out"],
            ["Out came the sun and dried up all the rain", "Out came the sun and dried up all the rain"], ["And the it-sy bit-sy spi-der went up the spout a-gain", "And the itsy bitsy spider went up the spout again"]]}]},
]


def notes(line):
    """«G3/.5 | x/1 …» → [(name or "_" or "x", beats)]; «2t» = two thirds of a beat"""
    out = []
    for t in line.split():
        if t == "|": continue
        n, b = t.split("/"); out.append((n, float(b[:-1]) / 3 if b.endswith("t") else float(b)))
    return out

def source(song, v, i):
    """the verse and the line whose words (and take) this line sings: «*1» = line 1 of this verse, «*v1.3» = line 3 of verse 1"""
    w = song["verses"][v]["lines"][i][0]
    while w.startswith("*"):
        a = w[1:]; v, i = (int(a[1:].split(".")[0]) - 1, int(a.split(".")[1]) - 1) if a[0] == "v" else (v, int(a) - 1)
        w = song["verses"][v]["lines"][i][0]
    return v, i

def problems():
    """what doesn't fit: a syllable without a note, a word without its text, a bar that isn't whole, a chord too few"""
    bad = []
    for k, t in TUNES.items():
        beats = sum(b for l in t["lines"] for _, b in notes(l)); up = 0.0
        for n in t["lines"][0].split("|")[0].split():
            m, b = n.split("/"); up += float(b[:-1]) / 3 if b.endswith("t") else float(b)
        if up >= t["beats"] - 1e-6: up = 0.0
        bars = beats / t["beats"]; per = 1 if t["beats"] == 3 or t.get("triple") else 2
        if abs(bars - round(bars)) > 1e-6 and abs((beats - up) / t["beats"] - round((beats - up) / t["beats"])) > 1e-6: bad.append(f"{k}: {beats} beats, pickup {up}")
        if len(t["chords"]) != round((beats if abs(bars - round(bars)) < 1e-6 else beats - up) / t["beats"]) * per: bad.append(f"{k}: {len(t['chords'])} chords for {beats} beats (pickup {up})")
    for s in SONGS:
        t = TUNES[s["tune"]]["lines"]
        for v, x in enumerate(s["verses"]):
            if len(x["lines"]) != len(t): bad.append(f"{s['id']} v{v + 1}: {len(x['lines'])} lines, the tune has {len(t)}"); continue
            for i in range(len(t)):
                a, b = source(s, v, i); syl, txt = s["verses"][a]["lines"][b]; n = sum(m not in "_x" for m, _ in notes(t[i])); k = sum(len(w.split("-")) for w in syl.split())
                if n != k: bad.append(f"{s['id']} v{v + 1} line {i + 1}: {k} syllables on {n} notes")
                if len(syl.split()) != len(txt.split()): bad.append(f"{s['id']} v{v + 1} line {i + 1}: {len(syl.split())} words sung, {len(txt.split())} written")
    return bad

if __name__ == "__main__":
    for b in problems(): print(" - " + b)
    print(len(SONGS), "songs,", sum(len(s["verses"]) for s in SONGS), "verses,", sum(1 for s in SONGS for v in s["verses"] for l in v["lines"] if not l[0].startswith("*")), "lines to sing;", "no errors" if not problems() else "ERRORS")
