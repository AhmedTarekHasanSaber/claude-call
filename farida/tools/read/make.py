# What the reading game shows and says (assets/game-read.js): one list of the letters, the numbers and the short words of a five-year-old → assets/read/book.js, with the pictures in it.
#   python3 -I make.py PICTURES [OUT]      PICTURES = icons.json of npm's @iconify-json/fluent-emoji-flat (Microsoft's Fluent Emoji, MIT)
#   python3 -I make.py --say               her sentences, {id: what she says}: for the bench on the house's NAS (farida/tests/bench/) and kept.py
# The fonts beside it are whole and as they come from npm: @fontsource/noto-naskh-arabic (arabic, 700) and @fontsource/andika (latin, 700), both SIL OFL 1.1.
import json, os, sys

WORDS = [  # id, written plainly, as it stands on the card (light tashkeel), how hard, what she says when it isn't what is written, the picture (shown only after the answer)
 # 1 = two or three letters: all of them from the first day (he said, Dec 25: «كلمات بسيطه من ٣ حروف زي ملح . اب . ام . اخت . باب . نمل»: his six first)
 ("malh","ملح","مِلْح",1,"مِلْح","salt"), ("ab","أب","أَب",1,"أَب","man"), ("omm","أم","أُمّ",1,"أُمّ","woman"), ("okht","أخت","أُخْت",1,"أُخْت","girl"), ("bab","باب","بَاب",1,"","door"), ("naml","نمل","نَمْل",1,"نَمْل","ant"),
 ("fil","فيل","فِيل",1,"","elephant"), ("dobb","دب","دُبّ",1,"دُبّ","bear"), ("beit","بيت","بَيْت",1,"","house"), ("dik","ديك","دِيك",1,"","rooster"), ("moz","موز","مَوْز",1,"","banana"), ("tag","تاج","تَاج",1,"","crown"),
 ("nar","نار","نَار",1,"","fire"), ("hout","حوت","حُوت",1,"","spouting-whale"), ("yad","يد","يَد",1,"يَد","raised-hand"), ("ein","عين","عَيْن",1,"","eye"), ("rozz","رز","رُزّ",1,"رُزّ","cooked-rice"), ("shams","شمس","شَمْس",1,"","sun"),
 ("amar","قمر","قَمَر",1,"","crescent-moon"), ("samak","سمك","سَمَك",1,"","fish"), ("kalb","كلب","كَلْب",1,"","dog"), ("asad","أسد","أَسَد",1,"","lion"), ("batta","بطة","بَطَّة",1,"","duck"), ("otta","قطة","قُطَّة",1,"","cat"),
 ("ward","ورد","وَرْد",1,"","rose"), ("bent","بنت","بِنْت",1,"","girl"), ("walad","ولد","وَلَد",1,"","boy"), ("gamal","جمل","جَمَل",1,"جَمَل","camel"), ("erd","قرد","قِرْد",1,"","monkey"), ("alb","قلب","قَلْب",1,"","red-heart"),
 ("alam","قلم","قَلَم",1,"","pencil"), ("enab","عنب","عِنَب",1,"","grapes"), ("laban","لبن","لَبَن",1,"","glass-of-milk"), ("gazar","جزر","جَزَر",1,"جَزَر","carrot"), ("bahr","بحر","بَحْر",1,"","water-wave"), ("matar","مطر","مَطَر",1,"","cloud-with-rain"),
 ("garas","جرس","جَرَس",1,"","bell"), ("eish","عيش","عِيش",1,"","flatbread"), ("kora","كرة","كُرَة",1,"كورة","soccer-ball"),
 # 2 = four letters and more: they wait in the book till she has read every short one right
 ("baba","بابا","بَابَا",2,"","man"), ("mama","ماما","مَامَا",2,"","woman"), ("namla","نملة","نَمْلَة",2,"","ant"), ("nahla","نحلة","نَحْلَة",2,"","honeybee"), ("arnab","أرنب","أَرْنَب",2,"","rabbit"), ("baara","بقرة","بَقَرَة",2,"","cow"),
 ("toffaha","تفاحة","تُفَّاحَة",2,"","red-apple"), ("negma","نجمة","نَجْمَة",2,"","star"), ("shagara","شجرة","شَجَرَة",2,"","deciduous-tree"), ("saa","ساعة","سَاعَة",2,"","alarm-clock"), ("kharouf","خروف","خَرُوف",2,"","ewe"), ("hosan","حصان","حُصَان",2,"","horse"),
 ("zarafa","زرافة","زَرَافَة",2,"","giraffe"), ("farasha","فراشة","فَرَاشَة",2,"","butterfly"), ("asfour","عصفور","عُصْفُور",2,"","bird"), ("dofda","ضفدع","ضُفْدَع",2,"","frog"), ("lamoun","ليمون","لَيْمُون",2,"","lemon"), ("battikh","بطيخ","بَطِّيخ",2,"","watermelon"),
 ("beida","بيضة","بَيْضَة",2,"","egg"), ("gebna","جبنة","جِبْنَة",2,"","cheese-wedge"), ("ketab","كتاب","كِتَاب",2,"","open-book"), ("korsi","كرسي","كُرْسِي",2,"","chair"), ("serir","سرير","سَرِير",2,"","bed"), ("moftah","مفتاح","مُفْتَاح",2,"","key"),
 ("arabeya","عربية","عَرَبِيَّة",2,"","automobile"), ("tayara","طيارة","طَيَّارَة",2,"","airplane"),
]
LETTERS = [  # the easy ones first. id, the letter, its name at school, the same alone, the word it is known by, that word's picture
 ("alef","أ","الألف","ألف","أرنب","rabbit"), ("beh","ب","الباء","باء","بطة","duck"), ("mim","م","الميم","ميم","موز","banana"), ("dal","د","الدال","دال","ديك","rooster"), ("reh","ر","الراء","راء","ريشة","feather"), ("sin","س","السين","سين","سمك","fish"), ("nun","ن","النون","نون","نملة","ant"),
 ("lam","ل","اللام","لام","ليمون","lemon"), ("feh","ف","الفاء","فاء","فيل","elephant"), ("kaf","ك","الكاف","كاف","كلب","dog"), ("waw","و","الواو","واو","ورد","rose"), ("teh","ت","التاء","تاء","تفاحة","red-apple"), ("yeh","ي","الياء","ياء","يد","raised-hand"), ("heh","ه","الهاء","هاء","هدية","wrapped-gift"),
 ("ain","ع","العين","عين","عصفور","bird"), ("hah","ح","الحاء","حاء","حصان","horse"), ("gim","ج","الجيم","جيم","جمل","camel"), ("shin","ش","الشين","شين","شمس","sun"), ("qaf","ق","القاف","قاف","قمر","crescent-moon"), ("zein","ز","الزين","زين","زرافة","giraffe"), ("khah","خ","الخاء","خاء","خروف","ewe"),
 ("sad","ص","الصاد","صاد","صاروخ","rocket"), ("tah","ط","الطاء","طاء","طيارة","airplane"), ("theh","ث","الثاء","ثاء","ثعلب","fox"), ("zal","ذ","الذال","ذال","ذرة","ear-of-corn"), ("dad","ض","الضاد","ضاد","ضفدع","frog"), ("ghain","غ","الغين","غين","غزالة","deer"), ("zah","ظ","الظاء","ظاء","ظرف","envelope"),
]
NUMBERS = "واحد اتنين تلاتة أربعة خمسة ستة سبعة تمانية تسعة عشرة حداشر اتناشر تلتاشر أربعتاشر خمستاشر ستاشر سبعتاشر تمنتاشر تسعتاشر عشرين".split()
ENGLISH = "A B O C E S T M X D P K L F R N H I J G Y U V W Z Q".split()   # the easy ones first (he said, Dec 24: «حروف انجليزي فقط من غير كلمات»)
SAY = {  # what she says every time: to anybody, or to a girl (-f) / a boy (-m)
 "yes": ["هييه! صح كده!","أيوه! برافو!","يا سلام! صح!","الله! صح الصح!","أيوه بقى! هي دي!"],
 "yes-f": ["برافو عليكي!","شاطرة أوي!","الله عليكي!","إنتي بتقري حلو أوي!","يا سلام عليكي!"], "yes-m": ["برافو عليك!","شاطر أوي!","الله عليك!"],
 "q-w": ["دي كلمة إيه؟","طب ودي؟ كلمة إيه؟","مكتوب هنا إيه؟"], "q-l": ["ده حرف إيه؟","والحرف ده؟ اسمه إيه؟"], "q-n": ["ده رقم كام؟","والرقم ده؟ يبقى كام؟"], "q-e": ["والحرف الإنجليزي ده؟ اسمه إيه؟","ده حرف إيه بالإنجليزي؟"],
 # (Dec 25, «اهم حاجه متديهاش hints»: «نبص على أول حرف», «الصورة دي بتبدأ بالحرف ده», «نعدّهم سوا», «نقولها سوا», «نشاور عليها بصباعنا» are gone: nothing of hers helps before the answer)
 "hear": ["ماسمعتش كويس، تاني كده؟","إيه؟ ماسمعتش! كمان مرة؟"], "other": ["ماسمعتش كويس! ناخد سؤال تاني!"], "then": ["حلو أوي كده!","أيوه كده! جميل!"], "ok": ["مش مشكلة خالص!"],
 "nudge-f": ["مستنياكي يا بطلة!"], "nudge-m": ["مستنيك يا بطل!"], "late-ok": ["الوقت خلص! مش مشكلة خالص!"],   # the clock of a question (60 s): half of it gone, all of it gone
 "fix": ["لأ مش دي! هقولك الصح!","لأ يا قمر، هقولك الصح!"], "tell": ["هقولك الصح!","تعالوا أقولكم الصح!"], "again": ["كمان مرة عشان نفتكرها!","تاني، عشان نحفظها!"],   # build 133: a mistake is put right first, twice
 "lost": ["يا خسارة! النجمة طارت!","أوبا! النجمة طارت مننا!"], "restart": ["يلا نبدأ من الأول ونجيبها!","يلا من الأول، والمرة دي هنجيبها!"], "redo": ["يلا نبدأ من الأول!"],
 "half": ["عشرة صح! فاضل عشرة على النجمة!"], "one": ["فاضل واحد بس على النجمة!"], "won": ["عشرين من عشرين! كسبنا النجمة!","هيييه! عشرين صح ورا بعض! النجمة بتاعتنا!"], "ten": ["عشرين من عشرين! إيه الشطارة دي!"],
 "q-a": ["الحرف الإنجليزي ده بقى؟ يلا!"],   # (for A, E and I: a question with no «إيه» in it. For 2.6 s after her sentence its own words are taken out of what is written, and a child's «إيه» was one of them)
 "name-is-f": ["ده اسمك إنتي!"], "name-is-m": ["ده اسمك إنت!"], "find-me-f": ["فين اسمك إنتي؟"], "find-me-m": ["فين اسمك إنت؟"], "name-f": ["أيوه! ده اسمك إنتي!"], "name-m": ["أيوه! ده اسمك إنت!"],
 "added-f": ["النجمة نزلت على لوحتِك!"], "added-m": ["النجمة نزلت على لوحتَك!"], "mine-f": ["كسبتي نجمة معايا!"], "mine-m": ["كسبت نجمة معايا!"], "tell-f": ["قولي لبابا إنك كسبتي نجمة، عشان يحطها على اللوحة!"], "tell-m": ["قول لبابا إنك كسبت نجمة، عشان يحطها على اللوحة!"],
 # her hello with no help of Google (build 106: its line broke seven times running on «شغلي لعبة الحروف»): said when that line is unwell, or no child's name belongs in it
 "hello": ["يلا نلعب على النجمة! عشرين سؤال، عربي وإنجليزي!","عندي لعبة حلوة أوي! عشرين سؤال، وكلهم صح يبقى كسبنا نجمة!","هييه! لعبة الحروف! عشرين سؤال ورا بعض، والنجمة مستنية!"],
 "only-w": ["يلا نقرا كلمات سوا! عشرين كلمة ورا بعض!"], "only-l": ["يلا نتعلم الحروف العربي! عشرين حرف ورا بعض!"], "only-n": ["يلا نتعلم الأرقام! رقم ورا رقم!"], "only-e": ["يلا نتعلم الحروف الإنجليزي! عشرين حرف ورا بعض!"],
 "starnote": ["والنجمة في اللعبة الكبيرة، العربي والإنجليزي مع بعض!"],
 "end": ["نلعب كمان ولا لعبة تانية؟","نلعبها تاني ولا لعبة غيرها؟"],
}

def say():
    b = {"w-" + w[0]: f"دي كلمة {w[4] or w[1]}!" for w in WORDS}; b.update({"fw-" + w[0]: f"فين كلمة {w[4] or w[1]}؟" for w in WORDS})
    for l in LETTERS: b["l-" + l[0]] = f"ده حرف {l[2]}!"; b["lz-" + l[0]] = f"{l[3]}، زي {l[4]}!"; b["fl-" + l[0]] = f"فين حرف {l[2]}؟"
    for i, t in enumerate(NUMBERS): b[f"n-{i + 1}"] = f"ده رقم {t}!"; b[f"fn-{i + 1}"] = f"فين رقم {t}؟"
    for c in ENGLISH: b["e-" + c.lower()] = f"ده حرف الـ {c}!"; b["fe-" + c.lower()] = f"فين حرف الـ {c}؟"
    for k, v in SAY.items(): b.update({f"rd-{k}-{i + 1}": t for i, t in enumerate(v)})
    return b

if __name__ == "__main__":
    if sys.argv[1:2] == ["--say"]: print(json.dumps(say(), ensure_ascii=False, indent=0)); sys.exit()
    I = json.load(open(sys.argv[1], encoding="utf-8"))["icons"]; out = sys.argv[2] if len(sys.argv) > 2 else os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../app/src/main/assets/read/book.js")
    pics = {}
    for k in [w[5] for w in WORDS] + [l[5] for l in LETTERS]: pics.setdefault(k, I[k]["body"])
    j = lambda x: json.dumps(x, ensure_ascii=False, separators=(",", ":"))
    with open(out, "w", encoding="utf-8") as f:
        f.write("// made by farida/tools/read/make.py: what the reading game shows (game-read.js). The pictures: Fluent Emoji by Microsoft (MIT), read/CREDITS.txt\nwindow.FaridaReadBook = {\n")
        f.write(" words: [\n  " + ",\n  ".join(j([w[0], w[1], w[2], w[3], w[4] or w[1], w[5]]) for w in WORDS) + "\n ],\n letters: [\n  " + ",\n  ".join(j(list(l)) for l in LETTERS) + "\n ],\n")
        f.write(" numbers: " + j(NUMBERS) + ",\n english: " + j(ENGLISH) + ",\n say: " + j(SAY) + ",\n pics: {\n  " + ",\n  ".join(j(k) + ":" + j(v) for k, v in pics.items()) + "\n }\n};\n")
    print(len(WORDS), "words", len(LETTERS), "letters", len(NUMBERS), "numbers", len(ENGLISH), "English letters", len(pics), "pictures", len(say()), "sentences", os.path.getsize(out), "bytes")
