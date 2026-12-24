"""What a finger may draw on her screen: the names she knows a drawing by (build 90, his words of Dec 24: «لما حد يرسملها حاجه عالشاشه تخدها تحركها كانها حيه … اتطبق عليها قوانين الفيزيا»).
id: (family = how it lives, living.js · its name in Egyptian · «f» when the word is feminine · the classes of Google's «Quick, Draw!» set (CC BY 4.0) it is learned from; "*x" = made up by train.py)
"python3 -I -S labels.py" checks it and prints the families; "labels.py js" prints the table for the page."""
import json, sys

L = {
    # rooted in the ground, moved by the wind
    "palm": ("plant", "نخلة", "f", ["palm tree"]), "tree": ("plant", "شجرة", "f", ["tree", "bush"]), "flower": ("plant", "وردة", "f", ["flower", "house plant"]), "cactus": ("plant", "صبارة", "f", ["cactus"]),
    "grass": ("plant", "حشيش", "", ["grass"]), "mushroom": ("jelly", "مشروم", "", ["mushroom"]), "leaf": ("leaf", "ورقة شجر", "f", ["leaf", "feather"]),
    # wheels, an engine, smoke
    "car": ("wheels", "عربية", "f", ["car", "police car", "van", "ambulance"]), "truck": ("wheels", "عربية نقل", "f", ["truck", "pickup truck", "firetruck"]), "bus": ("wheels", "أتوبيس", "", ["bus", "school bus"]),
    "train": ("wheels", "قطر", "", ["train"]), "tractor": ("wheels", "جرار", "", ["tractor", "bulldozer"]), "bike": ("wheels", "عجلة", "f", ["bicycle", "motorbike"]),
    # legs
    "cat": ("walk", "قطة", "f", ["cat"]), "dog": ("walk", "كلب", "", ["dog"]), "horse": ("walk", "حصان", "", ["horse", "zebra"]), "cow": ("walk", "بقرة", "f", ["cow"]), "sheep": ("walk", "خروف", "", ["sheep"]), "pig": ("walk", "خنزير صغير", "", ["pig"]),
    "camel": ("walk", "جمل", "", ["camel"]), "elephant": ("walk", "فيل", "", ["elephant", "rhinoceros"]), "lion": ("walk", "أسد", "", ["lion", "tiger"]), "giraffe": ("walk", "زرافة", "f", ["giraffe"]), "bear": ("walk", "دبدوب", "", ["bear", "panda", "teddy-bear"]),
    "monkey": ("walk", "قرد", "", ["monkey"]), "mouse": ("walk", "فار", "", ["mouse", "raccoon", "squirrel"]), "hedgehog": ("walk", "قنفد", "", ["hedgehog"]), "crocodile": ("walk", "تمساح", "", ["crocodile"]), "dragon": ("walk", "تنين", "", ["dragon"]),
    "turtle": ("walk", "سلحفة", "f", ["sea turtle"]), "penguin": ("waddle", "بطريق", "", ["penguin"]), "duck": ("waddle", "بطة", "f", ["duck", "swan", "flamingo"]), "rabbit": ("hop", "أرنب", "", ["rabbit"]), "kangaroo": ("hop", "كنجارو", "", ["kangaroo"]), "frog": ("hop", "ضفدعة", "f", ["frog"]),
    "spider": ("bugs", "عنكبوت", "", ["spider"]), "ant": ("bugs", "نملة", "f", ["ant"]), "crab": ("bugs", "كابوريا", "f", ["crab", "lobster", "scorpion"]), "person": ("person", "حد", "", ["yoga", "*stickman", "angel"]), "snowman": ("jelly", "راجل تلج", "", ["snowman"]),
    # no legs
    "snake": ("crawl", "تعبان", "", ["snake", "*worm"]), "snail": ("slow", "حلزون", "", ["snail"]),
    # wings
    "bird": ("fly", "عصفورة", "f", ["bird", "parrot", "owl"]), "butterfly": ("flutter", "فراشة", "f", ["butterfly"]), "bee": ("flutter", "نحلة", "f", ["bee", "mosquito"]), "bat": ("flutter", "خفاش", "", ["bat"]),
    # water
    "fish": ("swim", "سمكة", "f", ["fish"]), "whale": ("swim", "حوت", "", ["whale", "shark", "dolphin"]), "octopus": ("pulse", "أخطبوط", "", ["octopus"]), "boat": ("float", "مركب", "f", ["sailboat", "cruise ship", "canoe", "speedboat"]), "submarine": ("swim", "غواصة", "f", ["submarine"]),
    # machines in the air
    "plane": ("plane", "طيارة", "f", ["airplane"]), "helicopter": ("copter", "هليكوبتر", "f", ["helicopter"]), "rocket": ("rocket", "صاروخ", "", ["*rocket"]), "balloon": ("balloon", "بالونة", "f", ["hot air balloon", "*balloon", "parachute"]), "kite": ("balloon", "طيارة ورق", "f", ["*kite"]), "ufo": ("copter", "طبق طاير", "", ["flying saucer"]),
    # the sky
    "sun": ("sun", "شمس", "f", ["sun"]), "moon": ("sky", "قمر", "", ["moon"]), "star": ("star", "نجمة", "f", ["star"]), "cloud": ("cloud", "سحابة", "f", ["cloud"]), "rain": ("cloud", "سحابة بتمطر", "f", ["rain"]), "rainbow": ("jelly", "قوس قزح", "", ["rainbow"]), "snowflake": ("leaf", "ندفة تلج", "f", ["snowflake"]),
    "lightning": ("jelly", "برق", "", ["lightning"]), "tornado": ("tornado", "إعصار", "", ["tornado", "hurricane"]),
    # what rolls, bounces and wobbles
    "ball": ("ball", "كورة", "f", ["circle", "basketball", "baseball", "soccer ball", "*ball"]), "heart": ("heart", "قلب", "", ["*heart"]), "face": ("ball", "وش بيضحك", "", ["face", "smiley face"]), "square": ("jelly", "مربع", "", ["square", "hexagon", "octagon"]), "triangle": ("jelly", "مثلث", "", ["triangle"]),
    "house": ("house", "بيت", "", ["house", "barn", "church", "hospital"]), "castle": ("house", "قلعة", "f", ["castle"]), "tent": ("jelly", "خيمة", "f", ["tent"]), "cake": ("candle", "تورتة", "f", ["birthday cake", "cake"]), "candle": ("candle", "شمعة", "f", ["candle"]), "fire": ("fire", "نار", "f", ["campfire"]),
    "icecream": ("jelly", "آيس كريم", "", ["ice cream", "popsicle", "lollipop"]), "fruit": ("jelly", "فاكهة", "f", ["apple", "pear", "strawberry", "pineapple", "watermelon", "grapes", "banana"]), "umbrella": ("leaf", "شمسية", "f", ["umbrella"]), "hat": ("jelly", "تاج", "", ["crown", "hat"]), "clock": ("clock", "ساعة", "f", ["clock", "wristwatch", "alarm clock"]),
    "guitar": ("jelly", "جيتار", "", ["guitar", "violin", "cello"]), "cup": ("steam", "كوباية", "f", ["cup", "mug", "coffee cup", "teapot"]), "windmill": ("spin", "مروحة", "f", ["windmill", "ceiling fan", "fan"]), "glasses": ("jelly", "نضارة", "f", ["eyeglasses"]), "bulb": ("jelly", "لمبة", "f", ["light bulb"]), "hand": ("person", "إيد", "f", ["hand"]),
    # nothing with a name
    "scribble": ("jelly", "شخبطة", "f", ["squiggle", "zigzag", "*scribble"]), "line": ("rope", "خط", "", ["line"]), "writing": ("rope", "كلام مكتوب", "", ["*writing"]),
    "thing": ("jelly", "حاجة حلوة", "f", ["television", "table", "chair", "bed", "couch", "shoe", "t-shirt", "pants", "key", "hammer", "scissors", "fork", "spoon", "knife", "sword", "pizza", "hamburger", "donut", "cookie", "ladder", "door", "envelope", "book", "laptop", "telephone", "cell phone", "camera", "toothbrush", "tooth", "eye", "nose", "ear", "foot", "skull", "stairs", "fence", "bridge", "mountain", "swing set", "drums", "piano", "lollipop", "backpack", "bucket", "broom", "vase", "bread", "carrot", "string bean", "asparagus", "microphone", "hourglass", "traffic light", "skateboard", "bench", "picture frame", "The Eiffel Tower", "skyscraper", "lighthouse"]),
}


def check():
    bad = [k for k, v in L.items() if len(v) != 4 or not v[1] or not v[3]]
    fam = {}
    for k, v in L.items():
        fam.setdefault(v[0], []).append(k)
    return bad, fam


if __name__ == "__main__":
    bad, fam = check()
    if bad:
        raise SystemExit("bad: %s" % bad)
    if sys.argv[1:] == ["js"]:
        print(json.dumps({k: [v[0], v[1], v[2]] for k, v in L.items()}, ensure_ascii=False))
    else:
        for f, ks in fam.items():
            print(f, len(ks), " ".join(ks))
        print(len(L), "names,", len(fam), "ways to live,", len({c for v in L.values() for c in v[3] if c[0] != "*"}), "classes")
