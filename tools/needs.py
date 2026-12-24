# every sound her moves and her drawings need: id | what it is, in words (the machine that matches sounds with words reads this) | searches in the free library (";" between them, all words of one must be there) | its kinds there | S one sound, M a few of them, L goes on (a loop) | the longest it may be, s | how many different ones
NEEDS = """
# ---- animals
meow | a cat meowing | meow;cat meow;kitten | Meow | S | 1.6 | 3
purr | a cat purring | purr;cat purr | Purr | L | 4 | 1
catangry | an angry cat hissing and yowling | cat hiss;cat fight;angry cat | Cat;Growling;Hiss | S | 2 | 1
bark | a dog barking | bark;dog bark;dog | Bark | S | 1.2 | 3
puppy | a small puppy yelping and barking | puppy;small dog;yelp | Bark;Dog | S | 1.5 | 1
pant | a dog panting | dog panting;panting;dog breath | Dog;Breathing | L | 3 | 1
whine | a dog whining | dog whine;whimper | Dog | S | 2 | 1
howl | a wolf howling | wolf howl;howl;howling | Dog;Wild_animals;Animal | S | 3.5 | 1
growl | a big animal growling | growl;growling | Growling | S | 2.5 | 2
roar | a lion roaring | roar;lion;tiger;beast;monster roar | Growling;Wild_animals;Animal | S | 3 | 2
elephant | an elephant trumpeting | elephant;rhinoceros trumpet | Wild_animals;Animal;Trumpet | S | 2.5 | 2
horse | a horse neighing | horse whinny;neigh;horse | Livestock_and_farm_animals_and_working_animals;Animal | S | 2.6 | 2
snort | a horse snorting | horse snort;horse blows;horse breathing | Livestock_and_farm_animals_and_working_animals;Animal | S | 1.6 | 1
gallop | a horse galloping | horse gallop;gallop;hooves;horse trot | Livestock_and_farm_animals_and_working_animals;Run;Walk_and_footsteps | L | 4 | 1
cow | a cow mooing | cow moo;moo;cow | Livestock_and_farm_animals_and_working_animals;Animal | S | 2.6 | 2
sheep | a sheep bleating | sheep;lamb;goat;bleat | Livestock_and_farm_animals_and_working_animals;Animal | S | 1.8 | 3
pig | a pig oinking and grunting | pig grunt;pig snort;pig | Livestock_and_farm_animals_and_working_animals;Animal | S | 1.6 | 2
rooster | a rooster crowing | rooster crow;cockerel;rooster | Chicken_and_rooster | S | 3 | 1
hen | a chicken clucking | chicken cluck;hen;chicken | Chicken_and_rooster | S | 2 | 2
chick | baby chicks peeping | chicks;baby chicken;chick;peep | Chicken_and_rooster;Chirp_and_tweet;Bird | S | 1.5 | 2
duck | a duck quacking | duck quack;duck;quack | Fowl;Bird | S | 1.6 | 3
goose | a goose honking | goose;geese | Fowl;Bird | S | 1.6 | 1
frog | a frog croaking | frog croak;frog | Frog | S | 1.8 | 2
frogs | many frogs croaking at a pond at night | frogs choir;frogs | Frog | L | 5 | 1
cricket | one cricket chirping at night | single cricket;cricket chirp;cricket | Cricket | L | 5 | 2
crickets | crickets in a field at night | crickets night;crickets;field crickets | Cricket;Insect | L | 6 | 1
cicada | cicadas in the summer heat | cicada;cicadas | Insect;Cricket | L | 5 | 1
bee | a bee buzzing | bee buzz;bee;bees;buzzing | Buzz;Insect | L | 3.5 | 1
fly | a fly buzzing around | fly buzz;fly;flies;mosquito | Buzz;Insect | S | 2.5 | 1
mouse | a mouse squeaking | mouse squeak;rat;mouse;guinea pig;squeak toy | Animal;Squeak;Wild_animals | S | 1 | 2
monkey | a monkey screeching and chattering | monkey;chimp;ape | Animal;Wild_animals;Screaming | S | 2.2 | 2
snake | a snake hissing | snake;hiss | Hiss | S | 1.8 | 1
rattle | a rattlesnake rattling | rattlesnake;rattle | Rattle;Rattle_(instrument) | S | 1.6 | 1
owl | an owl hooting | owl hoot;owl | Bird;Bird_vocalization_and_bird_call_and_bird_song;Wild_animals | S | 3 | 1
bird | one small bird singing | bird chirp;bird song;robin;blackbird;finch | Chirp_and_tweet;Bird_vocalization_and_bird_call_and_bird_song | S | 2 | 4
birds | many birds singing in the morning | morning birds;birds singing;forest birds;dawn chorus | Chirp_and_tweet;Bird_vocalization_and_bird_call_and_bird_song | L | 6 | 2
seagull | a seagull calling | seagull | Gull_and_seagull | S | 2.4 | 2
crow | a crow cawing | crow | Crow | S | 1.6 | 1
parrot | a parrot squawking | parrot;kea;macaw | Bird;Bird_vocalization_and_bird_call_and_bird_song | S | 1.8 | 1
penguin | a penguin or a bird squawking | penguin;squawk;bird call | Bird;Fowl;Wild_animals | S | 1.6 | 1
wings | a bird flapping its wings | wings flap;flapping;pigeon;wing | Bird;Wild_animals | S | 1.5 | 2
camel | a camel groaning | camel;alpaca;donkey;llama | Animal;Livestock_and_farm_animals_and_working_animals | S | 2.4 | 1
sniff | an animal sniffing | sniff;sniffing | Respiratory_sounds;Breathing;Dog | S | 1.3 | 1
# ---- people (no words)
giggle | a child giggling | child giggle;giggle;girl giggle;baby laugh | Giggle;Laughter | S | 2.2 | 4
laugh | children laughing | kids laugh;children laughing;child laugh | Laughter;Giggle | S | 2.8 | 2
cheer | children cheering | kids cheering;children cheer;boys cheering;crowd cheer | Cheering;Crowd | S | 3 | 2
crowd | a football crowd roaring for a goal | crowd goal;football crowd;stadium;crowd cheer | Cheering;Crowd | S | 4 | 1
applause | a small audience clapping | applause;clapping;audience clap | Applause;Clapping | S | 3 | 2
claps | a pair of hands clapping | hand clap;clap;hands clapping | Clapping;Hands | S | 2 | 2
clap1 | one single clap of two hands | single clap;clap one;hand clap | Clapping;Hands | S | .5 | 2
snap | fingers snapping | finger snap;snap | Finger_snapping | S | .5 | 2
yawn | a person yawning | yawn | Respiratory_sounds;Breathing;Human_voice;Sigh | S | 2.6 | 2
sneeze | a person sneezing | girl sneeze;sneeze female;sneeze | Sneeze | S | 1.6 | 2
snore | a person snoring | snore;snoring | Breathing;Respiratory_sounds | S | 2.8 | 2
hiccup | a hiccup | hiccup;hiccups | Respiratory_sounds;Human_voice | S | .8 | 1
burp | a small burp | burp | Burping_and_eructation | S | .9 | 1
gasp | a woman gasping in surprise | gasp female;gasp | Gasp | S | 1 | 2
sigh | a woman sighing | sigh female;sigh | Sigh | S | 1.6 | 1
cry | a cartoon baby crying | baby cry;crying;sobbing | Crying_and_sobbing | S | 2.6 | 1
blow | a person blowing out air | blow;blowing;exhale;breath out | Breathing;Respiratory_sounds | S | 1.4 | 2
raspberry | a raspberry, a tongue sticking out | raspberry;fart mouth;lips;tongue | Fart;Human_voice | S | 1.1 | 1
kiss | a kiss, smacking lips | kiss;kisses;smack lips;lip smack | Human_voice;Domestic_sounds_and_home_sounds | S | .8 | 2
whisper | a soft whisper, shh | shh;shush;whisper | Whispering;Hiss | S | 1.2 | 1
hum | a girl humming | humming;hum girl;hum female | Singing;Female_singing;Human_voice | S | 3 | 1
steps | footsteps on a floor | footsteps;walking | Walk_and_footsteps | M | 2.4 | 2
runsteps | running footsteps | running footsteps;run | Run;Walk_and_footsteps | M | 2.4 | 1
tiptoe | soft slow footsteps on wood | footsteps slow;creaky footsteps;soft footsteps | Walk_and_footsteps | M | 2.4 | 1
stomp | a heavy stomp of a giant | stomp;heavy thud;giant footstep;stomping | Thump_and_thud;Walk_and_footsteps;Boom | S | 1 | 2
heart | a heart beating | heartbeat;heart beat | Thump_and_thud | M | 2 | 1
teeth | teeth being brushed | brushing teeth;toothbrush;teeth | Domestic_sounds_and_home_sounds;Human_voice | L | 3 | 1
chatter | teeth chattering, a wooden rattle | teeth chatter;chattering;wood rattle | Rattle;Rattle_(instrument);Wood | S | 1.4 | 1
# ---- food
crunch | biting into a crunchy apple | apple crunch;biting apple;crunch;carrot | Chewing_and_mastication;Crushing;Crack | S | .9 | 3
chew | a person chewing | chewing;eating | Chewing_and_mastication | L | 2.6 | 1
slurp | slurping a drink through a straw | straw slurp;slurp;straw;sipping | Liquid;Water;Human_voice;Chewing_and_mastication | S | 1.6 | 2
gulp | a person gulping, swallowing | gulp;swallow;drinking | Liquid;Human_voice;Respiratory_sounds | S | 1.4 | 1
pour | water pouring into a glass | pouring glass;pour water;pour | Pour;Fill_(with_liquid) | S | 2.6 | 1
sizzle | food frying in a pan | frying;sizzle;fry | Frying_(food) | L | 3.5 | 1
popcorn | popcorn popping | popcorn | Domestic_sounds_and_home_sounds;Crackle;Crack | L | 3.5 | 1
chop | chopping vegetables with a knife | chopping;knife cut;cutting vegetables | Domestic_sounds_and_home_sounds;Wood | M | 1.8 | 1
clink | two glasses clinking | glasses clink;clink;glass cheers | Chink_and_clink;Glass | S | 1 | 2
cork | a cork popping out of a bottle | cork pop;cork;bottle pop | Domestic_sounds_and_home_sounds;Glass | S | .6 | 1
fizz | a fizzy drink | fizz;soda;carbonated | Hiss;Liquid;Crackle | S | 2.4 | 1
eggcrack | an egg cracking | egg crack;egg | Crack;Crushing;Domestic_sounds_and_home_sounds | S | .8 | 1
# ---- the house
knock | knocking on a wooden door | door knock;knock door;knocking | Knock | M | 1.6 | 3
creak | a door creaking open | door creak;creaky door;creak | Squeak;Door | S | 2.2 | 2
doorshut | a door closing | door close;door shut | Slam;Door | S | 1.2 | 1
doorbell | a doorbell, ding dong | doorbell;door bell | Doorbell | S | 2 | 1
switch | a light switch click | light switch;switch click;switch | Mechanisms;Tap;Domestic_sounds_and_home_sounds | S | .5 | 1
ticktock | a clock ticking | clock ticking;tick tock | Tick-tock;Tick;Clock | L | 4 | 1
cuckoo | a cuckoo clock | cuckoo clock;cuckoo | Clock;Bird | S | 2.6 | 1
alarm | an old alarm clock ringing | alarm clock ring;alarm clock | Alarm;Clock | S | 1.8 | 1
phone | an old telephone ringing | old telephone ring;telephone ring;phone ring | Telephone;Ringtone | S | 2 | 1
scissors | scissors cutting | scissors | Scissors | S | 1 | 1
paper | paper being torn, a gift opened | tearing paper;paper tear;wrapping paper;crumple | Tearing;Crumpling_and_crinkling | S | 1.5 | 2
zip | a zipper | zipper;zip | Zipper_(clothing) | S | .9 | 1
keys | keys jangling | keys | Keys_jangling | S | 1.2 | 1
coins | coins falling | coin drop;coins;coin | Coin_(dropping) | S | 1.4 | 1
camera | a camera taking a photo | camera shutter;shutter click | Camera | S | .8 | 1
pencil | a pencil writing on paper | pencil writing;writing;scribble | Writing | L | 2.4 | 1
type | typing on a typewriter | typewriter | Typewriter;Typing | M | 1.8 | 1
brush | a soft brush, sweeping | brush;sweep;brushing | Domestic_sounds_and_home_sounds | S | 1.4 | 1
spray | a spray can | spray can;spray;aerosol | Hiss | S | 1.2 | 1
kettle | a kettle whistling | kettle;tea kettle;whistling kettle | Boiling;Hiss | S | 2.6 | 1
steam | a burst of steam | steam;steam hiss;air release;pneumatic | Hiss | S | 1.6 | 2
glassbreak | glass breaking | glass break;glass smash;shatter | Shatter;Glass | S | 1.4 | 1
bonk | a comic bonk on the head, hitting wood | wood hit;bonk;wood block;knock head | Thump_and_thud;Wood;Knock | S | .5 | 2
thud | something soft falling on the floor | thud;fall;body fall;drop | Thump_and_thud | S | .8 | 2
squeaktoy | a rubber duck toy squeaking | squeaky toy;rubber duck;squeak duck;toy squeak | Squeak | S | .8 | 2
squeak | a small rubbery squeak | squeak;rubber squeak | Squeak | S | .7 | 2
vacuum | a vacuum cleaner | vacuum;hoover | Domestic_sounds_and_home_sounds;Mechanical_fan;Engine | L | 3 | 1
hammer | a hammer hitting a nail | hammer nail;hammering;hammer | Hammer | M | 1.4 | 1
saw | a hand saw cutting wood | hand saw;saw wood;sawing | Sawing | L | 2.4 | 1
anvil | a hammer on an anvil, metal ringing | anvil | Hammer;Tools | S | 1.4 | 1
drill | an electric drill | drill | Drill;Power_tool | S | 1.6 | 1
metal | heavy metal weights clanking | metal clank;weights;metal hit;barbell | Metal;Tools;Domestic_sounds_and_home_sounds;Chink_and_clink | S | 1.2 | 1
# ---- things that move
carstart | a car engine starting | car start;engine start | Engine_starting | S | 2.6 | 1
engine | a car engine idling | car engine idle;engine idle;idling | Idling;Engine | L | 4 | 1
rev | a car engine revving | car rev;engine rev;revving | Accelerating_and_revving_and_vroom | S | 2.6 | 2
carpass | a car passing by | car passing;car pass by;pass by | Car_passing_by | S | 3 | 1
horn | a car horn | car horn;honk | Vehicle_horn_and_car_horn_and_honking | S | 1.2 | 2
clownhorn | a funny clown horn | clown horn;bike horn;bulb horn;squeeze horn;horn toy | Vehicle_horn_and_car_horn_and_honking;Squeak;Bicycle_bell | S | .9 | 1
skid | car tires screeching | tire screech;skid;screech | Screech;Car | S | 1.6 | 1
race | a race car going by | race car;racing;formula | Race_car_and_auto_racing;Accelerating_and_revving_and_vroom | S | 3 | 1
truck | a truck driving | truck driving;truck engine;diesel | Truck;Engine | L | 4 | 1
truckhorn | a truck horn | truck horn;air horn | Vehicle_horn_and_car_horn_and_honking;Truck | S | 1.6 | 1
reverse | a truck reversing, beep beep beep | reverse beep;backing up;truck beep | Alarm;Truck | M | 2 | 1
bus | a bus engine and its doors | bus door;bus engine;bus | Bus | S | 3.4 | 1
tractor | an old tractor engine | tractor idle;tractor;old engine | Engine;Vehicle;Idling | L | 4 | 1
motor | a motorcycle | motorcycle | Motorcycle | S | 3 | 1
siren | a police siren | police siren;ambulance siren;siren | Siren | S | 3 | 1
traffic | traffic in a busy street | traffic;street traffic;city traffic | Traffic_noise_and_roadway_noise | L | 6 | 1
bikebell | a bicycle bell | bicycle bell;bike bell | Bicycle_bell | S | 1.2 | 2
bike | a bicycle's chain and wheel turning | bicycle wheel;bike chain;bicycle freewheel;bicycle | Bicycle;Ratchet_and_pawl | L | 3 | 1
skate | a skateboard rolling | skateboard | Skateboard | L | 3 | 1
trainwhistle | a steam train whistle | steam train whistle;train whistle | Train;Rail_transport | S | 2.6 | 1
train | a steam train chugging along | steam train;steam engine;train chug | Train;Rail_transport | L | 5 | 1
rails | a train going over the rails | train tracks;train pass;rails;train | Rail_transport;Train | L | 5 | 1
trainbell | the bell of a railway crossing | crossing bell;railroad crossing | Bell;Train;Rail_transport | M | 2.4 | 1
plane | a small propeller airplane | propeller plane;airplane flyby;small plane;propeller | Fixed-wing_aircraft_and_airplane;Aircraft | L | 5 | 1
jet | a jet airplane flying over | jet;airplane pass;jet flyover | Aircraft;Fixed-wing_aircraft_and_airplane | S | 4.5 | 1
copter | a helicopter | helicopter loop;helicopter | Aircraft;Vehicle | L | 4 | 1
rocket | a rocket taking off | rocket launch;large rocket engine;rocket;thruster | Explosion;Engine;Fireworks;Hiss;Whoosh_and_swoosh_and_swish;Vehicle | S | 4.5 | 1
boat | a small motor boat | motor boat;boat engine;outboard | Boat_and_Water_vehicle | L | 4 | 1
ship | a ship's horn | ship horn;boat horn;ferry horn;fog horn | Vehicle_horn_and_car_horn_and_honking;Boat_and_Water_vehicle | S | 2.8 | 1
sail | a wooden boat creaking on the water | boat creak;rope creak;ship creak;sailboat | Boat_and_Water_vehicle;Squeak;Wood | L | 4 | 1
sonar | a submarine sonar ping | sonar;submarine;ping | Bell;Alarm;Music | S | 2 | 1
# ---- weather, water, nature
wind | wind blowing | sound of the wind;wind;wind howling | Wind | L | 7 | 2
gust | a gust of wind | wind gust;gust;strong wind | Wind | S | 3.4 | 2
storm | a strong howling storm wind | storm wind;howling wind;wind storm;blizzard | Wind;Thunderstorm | L | 6 | 1
leaves | wind in the leaves of a tree | wind trees;rustling leaves;leaves rustle;wind in the trees | Wind;Crumpling_and_crinkling | L | 6 | 2
rustle | dry leaves rustling | leaves;rustle leaves;dry leaves;grass rustle | Crumpling_and_crinkling;Walk_and_footsteps | S | 1.6 | 2
rain | rain falling | rain;soft rain | Rain | L | 7 | 1
rainroof | rain drops on an umbrella | rain umbrella;rain tin roof;rain window;raindrops | Raindrop;Rain | L | 6 | 1
thunder | thunder | thunder;thunder clap | Thunder | S | 4.5 | 2
drip | one drop of water falling | water drop;drip;drop | Drip;Raindrop | S | .8 | 3
drips | water dripping | dripping;drips;water drops | Drip;Trickle_and_dribble | M | 2.6 | 1
splash | a splash in water | water splash;splash | Splash_and_splatter | S | 1.4 | 3
bubbles | bubbles under water | underwater bubbles;water bubbles;bubbles | Gurgling;Liquid;Water | S | 2.4 | 2
stream | a small stream of water | stream;creek;brook | Stream;Trickle_and_dribble | L | 6 | 1
waves | sea waves on a beach | beach waves;sea waves;ocean waves | Waves_and_surf;Ocean | L | 8 | 1
fire | a fire crackling | fire crackle;fireplace;campfire | Fire;Crackle | L | 5 | 1
whoof | a burst of flame | fire whoosh;flame;fireball;torch;match | Fire;Whoosh_and_swoosh_and_swish | S | 1.8 | 1
match | a match being lit | match;lighter | Fire | S | 1.4 | 1
snowstep | a footstep in the snow | snow footsteps;snow step;walking snow | Walk_and_footsteps;Crushing | M | 2 | 1
ice | ice cracking | ice crack;ice | Crack;Crushing;Glass | S | 1.2 | 1
rocks | stones falling, rubble | rocks falling;stones;rubble;rock slide;stone slide | Thump_and_thud;Crushing | S | 2.4 | 1
stoneslide | a heavy stone being dragged | stone drag;stone scrape;heavy stone;brick scrape | Sliding_door;Wood;Domestic_sounds_and_home_sounds | S | 2.6 | 1
explosion | an explosion | explosion;boom | Explosion;Boom | S | 2.6 | 1
# ---- play
kick | a football being kicked | ball kick;football kick;soccer ball;kick ball | Thump_and_thud;Tap | S | .6 | 1
bounce | a ball bouncing on the floor | ball bounce;bouncing ball;basketball;ball | Thump_and_thud;Tap | M | 2 | 1
bounce1 | one bounce of a rubber ball | ball bounce;basketball;ball tap;ball | Thump_and_thud;Tap | S | .5 | 2
punch | a punch on a boxing bag | punch;punching | Thump_and_thud | S | .6 | 2
ringbell | the bell of a boxing ring | boxing bell;ring bell;bell ding;hand bell | Bell | S | 1.8 | 1
whistle | a referee's whistle | referee;sports whistle;whistle blow;police whistle | Wind_instrument_and_woodwind_instrument;Alarm;Human_voice | S | 1.2 | 1
fireworks | fireworks | fireworks;firework explosion | Fireworks | S | 3.2 | 2
firework1 | one firework going up and bursting | single firework;firework single;firework launch | Fireworks | S | 2.6 | 1
popper | a party popper and confetti | party popper;popper;confetti;champagne | Explosion;Crack;Domestic_sounds_and_home_sounds | S | 1 | 1
partyhorn | a party horn blower | party horn;party blower;noisemaker;kazoo;vuvuzela | Wind_instrument_and_woodwind_instrument;Brass_instrument;Vehicle_horn_and_car_horn_and_honking | S | 1.4 | 1
balloonpop | a balloon popping | balloon pop;pop balloon;balloon burst | Explosion;Crack;Domestic_sounds_and_home_sounds | S | .5 | 2
balloonrub | a balloon being rubbed, squeaking | balloon squeak;balloon rub;balloon | Squeak | S | 1.2 | 1
inflate | a balloon being blown up | balloon inflate;inflating;blow up balloon;air pump;bicycle pump | Breathing;Hiss;Mechanisms | S | 1.8 | 1
swing | a playground swing creaking | swing creak;playground swing;swing;rusty swing | Squeak | M | 3 | 1
playground | children playing in a playground | children playing;playground;school yard;kids playing | Child_speech_and_kid_speaking;Chatter;Crowd | L | 6 | 1
swish | a quick swish through the air | swish;swoosh;whoosh short | Whoosh_and_swoosh_and_swish | S | .6 | 3
whoosh | a big whoosh | whoosh | Whoosh_and_swoosh_and_swish | S | 1.4 | 3
sword | a sword being drawn | sword draw;unsheath;sword | Whoosh_and_swoosh_and_swish;Chink_and_clink;Tools | S | 1.4 | 1
swords | swords clashing | sword clash;swords;sword fight | Chink_and_clink;Tools | M | 1.6 | 1
whip | a whip cracking | whip;whip crack | Crack;Whoosh_and_swoosh_and_swish | S | .8 | 1
cloth | a cloth flapping in the wind | flag flap;cloth flap;sheet flap;flapping | Wind;Domestic_sounds_and_home_sounds | L | 3.5 | 1
machine | a small robot's motor | servo;small motor;toy motor;electric motor | Mechanisms;Tools;Power_tool | S | 1.4 | 2
beeps | a computer or a robot beeping | robot beep;computer beep;sci fi beep;beeps | Alarm;Mechanisms;Speech_synthesizer | S | 1.2 | 2
radio | a radio crackling, static | radio static;static;walkie talkie;radio noise | Hiss;Crackle | S | 1.4 | 1
ecg | the beep of a heart monitor in a hospital | heart monitor;hospital beep;ekg;medical beep | Alarm | M | 2.4 | 1
# ---- music, one touch of it
harp | a harp glissando | harp glissando;harp run;magic harp | Harp | S | 3 | 2
chimes | wind chimes | wind chimes;wind chime | Wind_chime;Chime | S | 3.4 | 2
magic | a magic spell, sparkling | magic;magical;fairy;sparkle;fantasy | Music;Chime;Glockenspiel;Bell | S | 2.6 | 3
glock | one bright note of a glockenspiel | glockenspiel | Glockenspiel | S | 1.4 | 3
jingle | sleigh bells | sleigh bells;jingle bells;christmas bell | Bell | S | 2.4 | 1
bell | one clear bell | bell ding;small bell;hand bell;bell | Bell | S | 1.6 | 2
churchbell | a big church bell | church bell | Church_bell | S | 3 | 1
gong | a gong | gong | Gong | S | 3.4 | 1
fanfare | a trumpet fanfare | trumpet fanfare;fanfare;tada | Trumpet;Brass_instrument;Music | S | 2.6 | 2
trumpet | a trumpet | trumpet | Trumpet | S | 2 | 1
trombone | a sad trombone, wah wah | sad trombone;trombone;tuba | Brass_instrument | S | 2.6 | 1
drumroll | a drum roll | drum roll;snare roll | Snare_drum;Drum | S | 2.4 | 1
rimshot | a drum rimshot after a joke | rimshot;ba dum tss;drum fill;snare hit | Drum_kit;Snare_drum;Drum | S | 1.6 | 1
cymbal | a cymbal crash | crash cymbal;cymbal | Crash_cymbal;Cymbal | S | 2.2 | 1
tabla | an Egyptian hand drum rhythm | darbuka;tabla;tabla loop;bongo;hand drum | Tabla;Drum;Percussion | L | 4 | 2
tambourine | a tambourine | tambourine | Tambourine | S | 1.4 | 1
guitar | a guitar being strummed | guitar strum;strum | Strum;Acoustic_guitar | S | 2.6 | 2
eguitar | an electric guitar chord | electric guitar chord;electric guitar;power chord | Electric_guitar | S | 2.6 | 1
piano | a happy short piano run | piano;piano run | Piano | S | 2.2 | 1
accordion | an accordion | accordion | Accordion | S | 2.6 | 1
xylo | a xylophone going up | xylophone;marimba | Marimba_and_xylophone | S | 1.8 | 2
disco | a funky disco drum beat | drum loop;disco;funk beat;drum beat | Drum_kit;Music | L | 4.5 | 1
""".strip()
import re
def rows():
    out=[]
    for l in NEEDS.split("\n"):
        if not l.strip() or l.startswith("#"): continue
        p=[x.strip() for x in l.split("|")]; assert len(p)==7,l
        out.append(dict(id=p[0],text=p[1],q=[x.strip() for x in p[2].split(";") if x.strip()],cls=[x.strip() for x in p[3].split(";") if x.strip()],kind=p[4],max=float(p[5]),n=int(p[6])))
    assert len({r["id"] for r in out})==len(out); return out
if __name__=="__main__":
    r=rows(); print(len(r),"needs",sum(x["n"] for x in r),"sounds",sum(x["n"]*x["max"] for x in r),"s at most")
