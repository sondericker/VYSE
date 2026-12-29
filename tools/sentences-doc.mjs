// Builds docs/sentences.html from the harvest (tools/sentences-harvest.ts -> tools/out/sentences.json, merged.json,
// room-names.json): the beams, every sentence seen in play, the clashes that show the order, and the effects.
// It also writes docs/sentences_summary.html and the notebook's Rules pages, src/ui/rules-data.ts.
//   npx tsx tools/sentences-harvest.ts 0/8 ... 7/8   (in parallel; slow rooms take a quarter of an hour)
//   npx tsx tools/sentences-harvest.ts merge          tools/out/sentences.json
//   npx tsx tools/sentences-merge.mjs                 tools/out/merged.json, tools/out/room-names.json
//   npx tsx tools/rules-crystals.ts                   tools/out/crystals.json
//   node tools/sentences-doc.mjs
import { readFileSync, writeFileSync } from "node:fs";

const H = JSON.parse(readFileSync("tools/out/sentences.json", "utf8"));
const M = JSON.parse(readFileSync("tools/out/merged.json", "utf8"));
const NAMES = JSON.parse(readFileSync("tools/out/room-names.json", "utf8"));
const ORDER = Object.keys(NAMES);
const S = "../sprites";

// ---------------------------------------------------------------- pictures
const NOUN_TAB = new Set(["APEX","BARQUE","BRAZIER","CAT","COAL","CROCODILE","CRYSTAL","DOOR","GLASS","ICE","LIGHT","MIRROR","ROCK","SAND","SCARAB","SHADOW","SLEEPER","STAIR","STATUE","STEAM","STONE","TABLET","TORCH","VYSE","WATER","WOOD"]);
const PIECE = { VYSE: "vyse", ROCK: "rock", STAIR: "stair-open", SCARAB: "scarab", DOOR: "door-shut", STATUE: "statue", MIRROR: "mirror",
  WATER: "water", COAL: "coal", WOOD: "wood", STEAM: "steam", BRAZIER: "brazier", TORCH: "torch-red", BARQUE: "barque", ICE: "ice",
  FLOE: "floe", SLEEPER: "sleeper", SAND: "sand", APEX: "apex", STONE: "stone", GATE: "gate-shut", WALKER: "walker", PRISM: "prism",
  SPLITTER: "splitter", PLATE: "plate", PORTAL: "portal", EYE: "eye", CAT: "cat", CROCODILE: "croc", GLASS: "glass", SHAFT: "shaft" };
const img = (src, alt, cls = "") => `<img class="${cls}" src="${src}" alt="${alt}" title="${alt}">`;
const tab = (w) => img(`${S}/tablets/${w}.png`, w, "tab");
const piece = (w, v) => {
  if (w === "CRYSTAL") return img(`${S}/crystals/red.png`, "crystal", "pc");
  if (w === "TABLET") return img(`${S}/tablets/I.png`, "tablet", "pc");
  if (w === "SHADOW") return img(`${S}/nouns/SHADOW.png`, "shadow", "pc");
  return img(`${S}/pieces/${v ?? PIECE[w] ?? w.toLowerCase()}.png`, w.toLowerCase(), "pc");
};
const word = (w) => (NOUN_TAB.has(w) || /^[A-Z]+$/.test(w) && !PIECE[w] ? tab(w) : piece(w));
const crystal = (c) => img(`${S}/crystals/${c}.png`, c, "cr");
const VERB_COLOR = { "IS": "red", "IS NOT": "green", "BECOMES": "blue", "GIVES": "magenta", "PULSES": "yellow", "TAKES": "cyan", "MUST": "white" };
const vtag = (v) => `<span class="v ${VERB_COLOR[v]}">${v}</span>`;
const room = (id) => id ? `<span class="room">${id} ${NAMES[id] ?? ""}</span>` : "";

// ---------------------------------------------------------------- part 1: the beams
const BEAMS = [
  ["red", "IS", "Gives the thing the sign while the light holds. Cut the beam and it is gone again. My first and plainest colour.", "0-2"],
  ["green", "IS NOT", "Takes the sign away while the light holds: even a sign cut in stone, even what the thing is by nature. Green beats red.", "2-4"],
  ["yellow", "PULSES", "Red and green at once: IS on one step, IS NOT the next, on and off like a clock.", "6-3"],
  ["blue", "BECOMES", "At the end of the step the thing turns into the other thing, and stays so after the light has gone. Not a sign but a change for good.", "4-5"],
  ["magenta", "GIVES", "One thing hands what it is to another: VYSE GIVES ICE, and the ice obeys me.", "5-1"],
  ["cyan", "TAKES", "The reverse of GIVES: one thing strips another and keeps what it took.", "7-2"],
  ["white", "MUST", "The ship's command. It beats every other word, green included. Left standing in a floor's map room, it holds in every room of that floor.", "8-1"],
];
// [key, title, note]; the rooms come from tools/out/crystals.json. (Daylight and tinted glass are with the effects: a
// row more here and the colours would run over onto a page of their own.)
const OTHER_LIGHT = [
  ["night", "Darkness", "A night crystal throws a beam of dark. Any sentence it crosses is cut where they meet."],
  ["sleeping", "Asleep", "A sleeping crystal says nothing until plain light falls on it: a torch, a lit brazier, the sun boat."],
  ["clear", "Clear crystal", "A clear crystal speaks in whatever colour of plain light wakes it. Coloured glass and prisms decide the verb."],
];
const STACK = [
  ["", "What it is by nature", "A rock is tall and solid, a plate lies flat, a stair is open."],
  ["red", "IS, and carvings", "Red light and carved sentences add signs (and PULSES, on its IS steps)."],
  ["", "ECHO", "Keeps what red and white light said for three steps after it goes."],
  ["green", "IS NOT", "Green takes away (and PULSES, on its IS NOT steps)."],
  ["magenta", "GIVES and TAKES", "Handed over after IS NOT, all at once; passing does not chain."],
  ["white", "MUST", "Read last, so it wins over everything below."],
];
const STEP = [   // what a line speaks of (a pattern in a finished room's own words), if it is not true of every room; the line
  ["I move (everything that is I steps together)."],
  ["The light is read, again and again until nothing changes.", "crystal"],
  ["Things that TURN turn.", "\\bTURN\\b"],
  ["A watching Eye turns toward the nearest I.", "\\beye\\b.*watch"],
  ["Everything that walks looks first, then all step together.", "\\bWALK\\b|walker|sleeper"],
  ["The boat sails.", "barque"],
  ["Ice slides.", "\\bice\\b"],
  ["If anything moved, the light is read again.", "crystal"],
  ["Heat: hot things boil, melt, char and kindle around them; cold freezes.", "coal|brazier|\\bHOT\\b|\\bCOLD\\b"],
  ["The crocodile eats.", "DEVOURS"],
  ["The cobra kills.", "DEADLY"],
  ["The Eye burns.", "\\beye\\b"],
  ["BECOMES changes things.", "crystal blue"],
  ["Anything that is I and an open stair on one hex: the room is done."],
];

// ---------------------------------------------------------------- part 2: sentences, with notes
// key: "SUBJ VERB OBJ" (as merged; * stripped). Notes in Vyse's plain voice.
const N = {
  // I
  "VYSE IS I": "That is me: whatever I tell it to do, it does. The very first sentence, cut in stone in every room.",
  "ROCK IS I": "The rock is me now. When I step, the rock steps.",
  "SCARAB IS I": "The beetle is me. It goes where I would go, and it is low enough to slip under things.",
  "GATE IS I": "Even a gate can be me. It walks off with the light.",
  "DOOR IS I": "The door is me and walks out of its own doorway.",
  "CRYSTAL IS I": "The crystal is me, so the crystal walks, and its beam swings with it.",
  "STAIR IS I": "The stair is me. A stair that follows you about.",
  "TABLET IS I": "The tablet is me: I walk the word itself about the room.",
  "WALKER IS I": "The jackal is me. It goes where I would go.",
  "SLEEPER IS I": "The sleeper is me: it moves only on every other step, half awake.",
  "VYSE IS NOT I": "I am not me any more. VYSE stands like a statue and something else must do the walking.",
  "ROCK IS NOT I": "Green takes I from the rock, even though the carving says it.",
  "CRYSTAL IS NOT I": "The crystal stops answering to me.",
  "STEAM IS NOT I": "Steam named by green: whatever I it had is taken.",
  // OPEN
  "STAIR IS OPEN": "A chained stair opens while the light says so, and is the way out. Cut the beam and the chain is back.",
  "APEX MUST OPEN": "The capstone MUST be open: nothing can shut it again.",
  "STAIR IS NOT OPEN": "Green puts the chain across the stair. Climb it and nothing happens.",
  // PUSH
  "ROCK IS PUSH": "Walk into any rock and it slides one hex. Without PUSH not one of them will budge.",
  "SCARAB IS PUSH": "The beetle can be shoved along like a rock.",
  "STATUE IS PUSH": "The statue can be shoved.",
  "STEAM IS PUSH": "Even a cloud of steam can be shoved about.",
  "TORCH IS PUSH": "The torch can be shoved, and its light swings with it.",
  "VYSE IS PUSH": "I can be shoved, by whatever else is I, or by a walker.",
  "ROCK IS NOT PUSH": "The rock will not move: green has taken its PUSH.",
  "STATUE IS NOT PUSH": "Cut in stone: the statue cannot be shoved.",
  "STATUE MUST PUSH": "MUST beats the carving: the statue can be shoved after all.",
  "VYSE MUST PUSH": "I MUST be shoveable.",
  // STOP
  "STAIR IS STOP": "The stair stays where it is, whatever else I am.",
  "SHADOW IS STOP": "Every shadow is a wall on dry floor and a bridge over water, and the crocodile in shadow eats nothing. Light makes shadows behind tall things, so moving the light moves the walls.",
  "STONE IS STOP": "The casing stones are walls, as cut in the stone.",
  "STONE IS NOT STOP": "Take STOP from the casing stone and it cracks away for good.",
  "VYSE IS NOT STOP": "Nothing solid about me.",
  "WALKER IS NOT STOP": "The jackal stops being solid.",
  "CRYSTAL IS NOT STOP": "The crystal stops being solid.",
  // CLOSED
  "DOOR IS CLOSED": "The door closes and nothing gets through, not me, not light. Cut the beam and it opens. It cannot close on someone standing in it.",
  "STAIR IS CLOSED": "The chain hangs across the stair, and it is no way out. Cut the beam and the chain is gone.",
  "DOOR IS NOT CLOSED": "The door stands open, even though the carving says CLOSED. Green wins.",
  "ROCK IS CLOSED": "A rock that is CLOSED stands like a closed door: solid, and tall to the light.",
  "VYSE IS CLOSED": "CLOSED on me: I count as a closed door, solid in the way.",
  "STEAM IS CLOSED": "Steam that is CLOSED stands solid like a closed door.",
  "ROCK IS NOT CLOSED": "Green on a rock that was never CLOSED: nothing to see.",
  "VYSE IS NOT CLOSED": "Green on me: I was never CLOSED, so nothing changes.",
  // TALL
  "SCARAB IS TALL": "The beetle stands tall: it stops light and cannot pass under bars.",
  "VYSE IS TALL": "I am tall anyway, so nothing to see.",
  // CLEAR
  "VYSE IS CLEAR": "Light goes straight through me. I cannot cut a beam or be named by one while I am CLEAR.",
  // FLOAT
  "VYSE IS FLOAT": "I float. I walk out on the water and nothing eats me.",
  "ROCK IS FLOAT": "The rock floats: it rides the river instead of being eaten by it.",
  "CRYSTAL IS FLOAT": "The crystal floats on the water.",
  "VYSE PULSES FLOAT": "Floating on one step, not the next. Time the crossing.",
  "CRYSTAL PULSES FLOAT": "The crystal floats on one step and not the next.",
  // DEVOURS
  "WATER IS DEVOURS": "The river is the crocodile: whatever goes in is eaten, and the water there is used up by the meal. Cut in stone wherever there is water.",
  "WATER IS NOT DEVOURS": "Green on the river: the crocodile is gone and the water is shallow. I wade straight through.",
  "VYSE IS NOT DEVOURS": "I was never the crocodile; nothing changes.",
  // WALK
  "STATUE IS WALK": "The statue walks by itself, one hex each step, and turns round when it meets a wall.",
  "VYSE IS WALK": "I walk on by myself every step, whether I like it or not.",
  "TABLET IS WALK": "The tablet walks, carrying its word about the room.",
  "STATUE IS NOT WALK": "Cut in stone: the statues stand still.",
  "STATUE MUST WALK": "MUST beats the carving: the statue walks after all.",
  "SAND MUST WALK": "The sand MUST walk, so the dunes creep about the room.",
  "VYSE MUST WALK": "I MUST walk: no standing still for me.",
  "SLEEPER PULSES WALK": "The sleeper walks on one step and stands still the next.",
  "VYSE PULSES WALK": "I walk on by myself on one step, and not the next.",
  // HOT
  "ROCK IS HOT": "A hot rock: it boils the water it stands in, melts ice and chars wood beside it.",
  "VYSE IS HOT": "I am hot: water I stand in boils away, wood beside me chars.",
  "STATUE IS HOT": "A hot statue: it boils the river where it walks in.",
  "STEAM IS HOT": "Hot steam.",
  "BRAZIER IS HOT": "The brazier is hot and lights things beside it.",
  "COAL IS NOT HOT": "Cold coal: it no longer boils water or chars wood.",
  // COLD
  "ROCK IS COLD": "A cold rock: water beside it freezes into floes, and cold puts out heat.",
  // GLOW
  "ROCK IS GLOW": "The rock glows like the sun: sleeping crystals beside it wake.",
  "VYSE IS GLOW": "I glow: sleeping crystals next to me wake and speak.",
  // ECHO
  "VYSE IS ECHO": "What red or white light tells me goes on being true for three steps after it is gone. The rings count down.",
  // TURN
  "TORCH IS TURN": "The torch turns round one notch every step, and its beam sweeps round with it.",
  // BECOMES
  "ROCK BECOMES TORCH": "At the end of the step the rock is a torch, for good.",
  "ROCK BECOMES WATER": "The rock is water now, and stays water: a river where there was none.",
  "ROCK BECOMES STAIR": "The rock becomes a stair, and stays one after the light is gone.",
  "WALKER BECOMES ROCK": "The jackal is turned to stone. For good.",
  "VYSE BECOMES ICE": "Step into it and I become ice. For good. (Undo.)",
  // GIVES
  "VYSE GIVES ICE": "I hand what I am to the ice: the ice is I now and does my walking.",
  // TAKES
  "SCARAB TAKES VYSE": "The beetle takes what I am and keeps it: it becomes me, and I am left standing.",
  "SHADOW TAKES VYSE": "The shadows take what I am: I stand still, and everything that casts a shadow moves as I would.",
  "ROCK TAKES VYSE": "The rock takes I from me and keeps it.",
  "WALKER TAKES VYSE": "The jackal takes what I am.",
  "STATUE TAKES VYSE": "The statue takes I from me: now the statue is me.",
  "SHADOW TAKES ROCK": "The shadows take what the rock is.",
  "SCARAB TAKES WALKER": "The beetle takes the jackal's WALK, STOP and DEADLY and keeps them: the jackal stands harmless.",
  "ROCK TAKES WALKER": "The rock takes what the jackal is.",
  "STATUE TAKES WALKER": "The statue takes what the jackal is: its bite and all.",
  "VYSE TAKES WALKER": "I take what the jackal is, bite and all.",
  "WALKER TAKES ROCK": "The jackal takes what the rock is.",
  // the deeper world
  "WOOD IS FLOAT": "A crate floats by nature, so the word changes nothing for it; but standing in the beam, it is what the sentence names.",
  "ICE IS NOT PUSH": "The ice will not budge while the green holds.",
  "WATER PULSES DEVOURS": "The river is the crocodile on one step and shallow the next.",
  "WALKER IS STOP": "The jackal stands where it is until the sentence ends.",
  "VYSE IS STOP": "I cannot move, whatever I try, until the light is off me.",
  "LIGHT IS STOP": "Every lit hex is a wall on dry floor and a bridge over water. Move the light and the walls move with it.",
  "LIGHT IS HOT": "Every lit hex is hot: ice there melts and wood chars. It does not boil the water, though.",
  "SHADOW IS COLD": "Every shadow is cold: the water it falls on freezes, and stays frozen after the shade moves on, unless something warms it.",
  "DOOR IS ECHO": "What red light tells the door stays true three steps after: cut DOOR IS CLOSED and the door opens three steps later.",
};
const SKIP = new Set(["TORCH BECOMES TORCH", "ROCK BECOMES ROCK"]);   // (the two below, seen after the change)
const evRooms = (key) => H.event?.[key]?.rooms ?? [];
const EXTRA = [ // real sentences the harvest saw only after the change had happened (named by touch, the thing was already changed)
  { k: "ROCK BECOMES TORCH", src: ["light"], touch: true, rooms: evRooms("ROCK becomes TORCH"), wander: false },
  { k: "WALKER BECOMES ROCK", src: ["light"], touch: true, rooms: evRooms("WALKER becomes ROCK"), wander: false },
].filter((x) => x.rooms.length && !M.some((m) => m.k === x.k));
const SIGN_ORDER = ["I","OPEN","PUSH","STOP","CLOSED","TALL","CLEAR","FLOAT","DEVOURS","WALK","HOT","COLD","GLOW","ECHO","TURN"];
const sentences = [...M.filter((m) => !SKIP.has(m.k)), ...EXTRA].map((m) => {
  const parts = m.k.split(" ");
  const subj = parts[0], obj = parts[parts.length - 1], verb = parts.slice(1, -1).join(" ");
  m.rooms.sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
  return { ...m, subj, verb, obj };
});
const groupOf = (s) => (s.verb === "BECOMES" || s.verb === "GIVES" || s.verb === "TAKES" ? s.verb : s.obj);
const GROUPS = [...SIGN_ORDER, "BECOMES", "GIVES", "TAKES"];
const VERB_RANK = { "IS": 0, "PULSES": 1, "IS NOT": 2, "MUST": 3, "BECOMES": 4, "GIVES": 5, "TAKES": 6 };
const subjPic = (s) => (s.touch && !s.src.includes("carved") && !s.src.includes("law") && !NOUN_TAB.has(s.subj)) || !NOUN_TAB.has(s.subj) ? piece(s.subj) : tab(s.subj);
const objPic = (s) => (s.verb === "TAKES" || s.verb === "GIVES") && !NOUN_TAB.has(s.obj) ? piece(s.obj) : tab(s.obj);
const how = (s) => [s.src.includes("carved") ? "cut in stone" : "", s.src.includes("law") ? "floor law" : "", s.src.includes("light") ? (s.touch ? "light (the beam touching it)" : "light") : ""].filter(Boolean).join(", ");

function sentenceRow(s) {
  const note = N[s.k] ?? "<b>(note to write)</b>";
  return `<div class="row${s.wander ? " off" : ""}"><div class="pic">${subjPic(s)}${crystal(VERB_COLOR[s.verb])}${objPic(s)}</div>
<div class="txt"><div class="say">${s.subj} ${vtag(s.verb)} ${s.obj}</div><div class="note">${note}</div>
<div class="meta">${how(s)} · first ${room(s.rooms[0])}${s.rooms.length > 1 ? ` · ${s.rooms.length} rooms` : ""}${s.wander ? " · <i>only seen off the solution path</i>" : ""}</div></div></div>`;
}

// ---------------------------------------------------------------- part 3: clashes
const CLASH = [
  { first: "2-4", icons: ["DOOR", "red", "CLOSED", "green", "CLOSED"], say: "DOOR IS CLOSED (cut in stone) + DOOR IS NOT CLOSED (green)", res: "door-open", note: "The stone says CLOSED, the green light says NOT. Green is read after: the door stands open. Cut the green and it shuts again." },
  { first: "2-4", icons: ["STAIR", "green", "OPEN"], say: "an open stair + STAIR IS NOT OPEN (green)", res: "stair", note: "Green beats nature too: an open stair is chained until the green beam is broken." },
  { first: "2-6", icons: ["VYSE", "red", "I", "green", "I"], say: "VYSE IS I (stone) + VYSE IS NOT I (green)", res: "vyse-asleep", note: "Even the first carving gives way to green: I am not me while the light holds, so something else has to walk." },
  { first: "6-3", icons: ["WATER", "red", "DEVOURS", "green", "DEVOURS"], say: "WATER IS DEVOURS (stone) + WATER IS NOT DEVOURS (green)", res: "water", note: "Green on the river beats the carving: the crocodile is gone and the water is safe to wade." },
  { first: "F-1", icons: ["STONE", "red", "STOP", "green", "STOP"], say: "STONE IS STOP (stone) + STONE IS NOT STOP (green)", res: "stone", note: "Green beats the carving, and a casing stone without STOP cracks away." },
  { first: "6-5", icons: ["VYSE", "red", "FLOAT", "yellow", "FLOAT"], say: "VYSE IS FLOAT (red) + VYSE PULSES FLOAT (yellow)", res: "vyse", note: "On its IS steps the yellow agrees with the red: I float. On its IS NOT steps it is read after the red and wins: I sink. So I float only every other step." },
  { first: "8-1", icons: ["STATUE", "green", "WALK", "white", "WALK"], say: "STATUE IS NOT WALK (stone) + STATUE MUST WALK (white)", res: "statue", note: "MUST is read last of all, so it beats IS NOT, carved or lit: the statue walks." },
  { first: "8-4", icons: ["STATUE", "green", "PUSH", "white", "PUSH"], say: "STATUE IS NOT PUSH (stone) + STATUE MUST PUSH (white)", res: "statue", note: "The same again: MUST beats the carved NOT, and the statue can be shoved." },
  { first: "8-2", icons: ["STAIR", "green", "OPEN"], say: "an open stair + STAIR IS NOT OPEN (stone)", res: "stair", note: "The floor says NOT, so the stair is chained. Bury the NOT under sand and it is open again." },
  { first: "2-5", icons: ["DOOR", "red", "CLOSED", "green", "CLOSED"], say: "DOOR IS CLOSED (stone) + DOOR IS NOT CLOSED (green, through the doorway)", res: "door-shut", note: "The green beam runs through the door itself. Open, the beam passes and says NOT CLOSED… so the door shuts, blocks the beam, and opens again. Light and words never agree, so the door flips every step." },
];
const clashSeen = (first) => Object.entries(H.clash).filter(([, h]) => h.rooms.includes(first)).length > 0;

// ---------------------------------------------------------------- part 4: effects
// keys are harvest event / gain keys (without " ~"); icons; note
const FX = [
  ["R:light.touchMe", ["vyse", "C:red-speaking"], "Stepped into the beam: the sentence is about me now."],
  ["R:light.touch", ["rock", "C:red-speaking"], "A rock itself in the light means that one rock and no other. The same goes for any thing standing there."],
  ["R:light.cut", ["C:red-speaking", "vyse", "T:PUSH"], "Something standing between the crystal and its word cuts the sentence: it says nothing."],
  ["R:light.mirror", ["mirror"], "Mirrors bend beams; a beam running along a mirror passes by."],
  ["R:turn.chain", ["vyse", "rock", "rock"], "A push goes through a whole row: the front one moves first."],
  ["R:matter.hotHands", ["vyse", "coal"], "Tried to shove something hot with my bare hands: I cannot. A walker can."],
  ["R:grammar.socket", ["vyse", "C:red-socket"], "A crystal in a socket cannot be pushed or turned, whatever the light says of it."],
  ["R:turn.cog", ["vyse", "T:TURN"], "Shove a coil tablet and the two things beside its path turn a notch."],
  ["R:turn.barque", ["barque"], "The sun boat sails its rail on its own beat, carrying whatever rides it."],
  ["R:turn.slideFloe", ["vyse", "floe"], "Step onto a floe and you slide on until the ice ends or something stops you. So does anything else that moves onto it."],
  ["R:turn.well", ["vyse", "well", "well"], "Step into a star-well and you come out past its twin, still going the same way."],
  ["R:turn.deadlyAhead", ["vyse", "walker"], "Walked into something DEADLY and solid: dead before the step was taken. (Undo.)"],
  ["R:light.apex", ["apex"], "A beam can name the capstone, but otherwise light passes straight over it."],
  ["won: I reached an open stair", ["vyse", "stair-open"], "Anything that is I and an open stair come to one hex: the room is done, even if that step shuts the stair."],
  ["STAIR opens", ["stair", "stair-open"], "A chained stair goes nowhere. It is a way out only while something says it is OPEN.", "e:open"],
  ["ROCK is pushed", ["vyse", "rock"], "Walked into a rock that is PUSH: it slid one hex ahead of me. A row of them goes together."],
  ["TABLET is pushed", ["vyse", "T:ROCK"], "A tablet needs no such leave: it can always be pushed, unless it is pinned to the floor. Move the word and the crystal reads a different one."],
  ["CRYSTAL is pushed", ["vyse", "C:red"], "Shoved the crystal, and its whole sentence swung round with it."],
  ["GATE opens", ["plate-held", "gate-open"], "Something standing on the plate holds the gate open. Step off and it shuts."],
  ["GATE closes", ["plate", "gate-shut"], "Nothing on the plate: the gate shuts."],
  ["DOOR opens", ["door-shut", "door-open"], "Cut the beam that says CLOSED and the door opens at once."],
  ["DOOR closes", ["door-open", "door-shut"], "Light says CLOSED and the door closes, unless someone is standing in the doorway."],
  ["grille smashed under SCARAB", ["scarab", "G:TALL", "floor"], "Got TALL while under the grating, so it broke it. The bars are gone for good."],
  ["grille smashed under COAL+STEAM", ["water", "steam", "floor"], "Water in a grating boiled to steam, which is tall, and burst the bars."],
  ["MIRROR is pushed", ["vyse", "mirror"], "Shoved a mirror: the light now bends somewhere else."],
  ["MIRROR turns", ["T:TURN", "mirror"], "A coil tablet shoved past the mirror turned it a notch."],
  ["PRISM is pushed", ["vyse", "prism"], "A prism splits a beam in two; shoving it moves both."],
  ["SPLITTER is pushed", ["vyse", "splitter"], "The splitting prism fans plain white light into red, green and blue."],
  ["STATUE turns", ["statue"], "A walking statue met a wall and turned round."],
  ["WALKER turns", ["walker"], "The jackal walks until something stops it, then turns round."],
  ["ROCK dies (devour)", ["rock", "water", "floor"], "Pushed the rock into the crocodile water: the rock is eaten, the water is used up, and there is dry floor."],
  ["VYSE dies (devour)", ["vyse", "water"], "Walked into the crocodile water and was eaten. (Undo.)"],
  ["TABLET dies (devour)", ["T:ROCK", "water"], "A tablet shoved into the river is eaten, and its word with it."],
  ["CRYSTAL dies (devour)", ["C:red", "water"], "A crystal shoved into the river is eaten too."],
  ["STATUE dies (devour)", ["statue", "water"], "The walking statue walked into the river and was eaten."],
  ["WALKER dies (devour)", ["walker", "water"], "The jackal walked into the river and was eaten."],
  ["SCARAB dies (devour)", ["scarab", "water"], "The beetle went into the river and was eaten."],
  ["SLEEPER dies (devour)", ["sleeper", "water"], "The sleeper walked into the river and was eaten."],
  ["SAND dies (devour)", ["sand", "water", "floor"], "Sand walked into the river and filled it."],
  ["WATER becomes STEAM", ["rock-hot", "water", "steam"], "Something hot in the water boils it to steam. Steam is tall: it stops light, and it can hide me from the Eye."],
  ["WOOD becomes COAL", ["brazier-burning", "wood", "coal"], "Wood next to something hot chars to coal, and the coal is hot in its turn."],
  ["BRAZIER lights", ["coal", "brazier-burning"], "A brazier next to something hot catches. A lit brazier glows and wakes the crystals around it."],
  ["CRYSTAL wakes (red)", ["torch-red", "C:sleeping", "C:red-speaking"], "Torchlight fell on a sleeping crystal and it spoke. Shade the torch and it falls silent again."],
  ["CRYSTAL wakes (white)", ["torch-white", "C:clear", "C:white-speaking"], "A clear crystal speaks in the colour of the light that wakes it."],
  ["ICE is pushed", ["vyse", "ice"], "Shoved ice slides on until something stops it."],
  ["WATER becomes FLOE", ["ice", "water", "floe"], "Shoved the ice into the water: it froze into a floe."],
  ["ICE passes through to its twin", ["ice", "portal", "portal"], "Into one portal, out of its twin."],
  ["VYSE passes through to its twin", ["vyse", "portal", "portal"], "I stepped into a portal and came out of its twin."],
  ["VYSE is pushed", ["ice", "vyse"], "When something else is I, VYSE is just a thing in the way, and can be shoved."],
  ["ROCK becomes TORCH", ["rock", "C:blue", "torch-red"], "Blue light: at the end of the step the rock is a torch, for good."],
  ["ROCK becomes WATER", ["rock", "C:blue", "water"], "Blue light turned the rock to water, and it stays water."],
  ["ROCK becomes STAIR", ["rock", "C:blue", "stair"], "Blue light: the rock is a stair now, for good."],
  ["WALKER becomes ROCK", ["walker", "C:blue", "rock"], "Blue light turned the jackal to stone."],
  ["VYSE becomes TORCH", ["vyse", "C:blue", "torch-red"], "Stood in a blue beam that names me: I became a torch. (Undo.)"],
  ["VYSE becomes ROCK", ["vyse", "C:blue", "rock"], "Stood in a blue beam that names me: I became a rock. (Undo.)"],
  ["VYSE becomes ICE", ["vyse", "C:blue", "ice"], "Stood in a blue beam that names me: I became ice. (Undo.)"],
  ["VYSE dies (burn)", ["eye", "vyse"], "Stood up in the Eye's beam and was burned. Steam in the way would have hidden me."],
  ["VYSE dies (deadly)", ["walker", "vyse"], "Shared a hex with something DEADLY while I was I. (Undo.)"],
  ["STONE dies (peel)", ["stone", "floor"], "A casing stone that is not STOP cracks away for good."],
  ["SAND turns", ["sand"], "Walking sand turns round at walls like any walker."],
  ["TORCH turns", ["torch-red"], "TORCH IS TURN: the torch turns a notch every step, and its light sweeps round."],
  ["CRYSTAL turns", ["T:TURN", "C:red"], "A coil tablet moving past the crystal turned it a notch, and its sentence with it."],
  ["TABLET turns", ["T:TURN", "T:ROCK"], "A coil tablet moving past turned its neighbour."],
  ["SCARAB gains STOP", ["scarab", "C:cyan", "walker"], "The beetle TAKES the jackal: the jackal's WALK, STOP and DEADLY are the beetle's now."],
  ["ICE gains I", ["vyse", "C:magenta", "ice"], "VYSE GIVES ICE: the ice is I now. I stand still while the ice does the walking."],
  ["COAL loses HOT", ["coal", "G:HOT"], "Green on the coal took its HOT. Cold coal boils nothing."],
  ["BRAZIER gains GLOW", ["brazier-burning", "G:GLOW"], "A lit brazier is HOT and glows: crystals around it wake."],
  // the deeper world (src/core/rules.ts); "R:deeper.<rule>" is a step that rule changed, "S:<sentence>" a sentence seen
  ["R:deeper.sun", ["shaft", "scarab"], "Daylight, from a shaft or the sun boat, wakes crystals like lamplight. But a beetle standing in it walks toward the sun until it is shaded."],
  ["R:deeper.filter", ["C:white", "filter-yellow", "C:yellow"], "Tinted glass lets only its own colours through, a crystal's beam too: white MUST through yellow glass says PULSES. If none gets through, the sentence is cut."],
  ["R:deeper.fair", ["cat", "scarab", "cat"], "Two creatures after one hex, or shoving one thing from both sides, each took it for a wall. All that moves by itself looks first, then all step together."],
  ["ICE becomes WATER", ["coal", "ice", "water"], "Ice beside something hot, or in the Eye's fire, melted where it stood: water where there was none."],
  ["FLOE becomes WATER", ["coal", "floe", "water"], "A floe beside something hot melted back to water. Whoever stands on it has one step to get off."],
  ["R:deeper.condense", ["ice", "steam", "water"], "Ice slid into the steam turned it back to water, and was used up. Anything cold beside steam does the same."],
  ["R:deeper.float", ["wood", "water"], "A crate does not sink in the crocodile water: it floats, whole, and stands tall enough out there to stop light."],
  ["R:deeper.watch", ["eye-watch", "vyse"], "An Eye with a pupil turns a notch each step toward the nearest I, the shorter way; with two as near, it holds."],
  ["CAT moves by itself", ["cat", "scarab"], "The cat looks along the six lines, as light goes, and walks at the nearest beetle it can see. One it reaches out in the open, it catches."],
  ["R:deeper.cat", ["cat", "scarab", "floor"], "A beetle that is PUSH, the cat only bats along ahead of it, until the beetle has nowhere left to go. Then it pounces."],
  ["CAT lies in the sun", ["shaft", "cat"], "A cat that steps into daylight lies down in it, and hunts no more while the sun is on it."],
  ["CROCODILE moves by itself", ["croc", "water"], "The crocodile swims its water a hex each step, turning about at the bank. What floats, it shoves ahead; what does not, it eats."],
  ["COAL goes out to a cinder", ["coal", "water", "coal-out"], "Coal shoved into water boils it to steam and goes out, but a cinder is left, cold enough to push by hand."],
  ["COAL lights again", ["coal-out", "brazier-burning", "coal"], "A cinder warmed by anything hot catches again, and is a hot coal once more."],
  ["R:deeper.sleeperLight", ["torch-white", "sleeper"], "A sleeper in lamplight, or beside a glowing thing, moves every step; in the dark, every other step."],
  ["R:deeper.caught", ["torch-white", "ice", "C:sleeping"], "Lamplight caught in ice or steam makes the block or the cloud glow in the lamp's colour, and the sleeping crystals beside it wake."],
  ["SAND becomes GLASS", ["coal", "sand", "glass"], "Heat fused the sand into glass, low and fixed. A carving under sand is hidden; under glass it is read again, for good."],
  ["R:deeper.resonance", ["C:red-speaking", "C:sleeping"], "A crystal's beam that strikes a sleeping crystal of its own colour wakes it, and the woken one speaks too. Cut the first beam and both fall silent."],
  ["S:LIGHT IS STOP", ["T:LIGHT", "C:red", "T:STOP"], "LIGHT is a word too, and names every lit hex at once. LIGHT IS STOP: every beam is a wall on dry floor and a bridge over water."],
  ["S:LIGHT IS HOT", ["T:LIGHT", "C:red", "T:HOT"], "LIGHT is a word too, and names every lit hex at once. LIGHT IS HOT: every beam warms what it crosses, and ice in it melts."],
  ["S:SHADOW IS COLD", ["T:SHADOW", "C:red", "T:COLD"], "SHADOW IS COLD: the shade freezes the water it falls on, and the ice stays after the shade has gone, unless something warms it."],
];
const fxPic = (t) => {
  if (t === "floor") return `<span class="floor" title="floor"></span>`;
  if (t.startsWith("T:")) return img(`${S}/tablets/${t.slice(2)}.png`, "tablet", "pc");
  if (t.startsWith("G:")) return img(`${S}/tablets/${t.slice(2)}.png`, t.slice(2), "tab");
  if (t.startsWith("C:")) return img(`${S}/crystals/${t.slice(2)}.png`, "crystal", "cr");
  return img(`${S}/pieces/${t}.png`, t, "pc");
};
const fxHit = (key) => {
  if (key.startsWith("S:")) { const x = M.find((m) => m.k === key.slice(2)); return x ? { rooms: [...x.rooms].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b)), wander: x.wander } : null; }
  if (key.startsWith("R:")) { const m = H.rule ?? {}, k = key.slice(2); if (m[k]) return { ...m[k], wander: false }; if (m[k + " ~"]) return { ...m[k + " ~"], wander: true }; return null; }
  for (const sec of ["event", "gain", "lose"]) { const m = H[sec] ?? {}; if (m[key]) return { ...m[key], wander: false }; if (m[key + " ~"]) return { ...m[key + " ~"], wander: true }; }
  return null;
};

// ---------------------------------------------------------------- page
const css = `
body{margin:0;background:#2b2118;font-family:Georgia,'Times New Roman',serif;color:#33210d}
.page{max-width:1000px;margin:28px auto;background:#efe2c4;padding:36px 48px;box-shadow:0 4px 30px #0008;border-radius:4px}
h1{font-weight:normal;letter-spacing:.12em;margin:0 0 6px}
h2{font-weight:normal;letter-spacing:.1em;border-bottom:1px solid #b89c6c;padding-bottom:4px;margin:34px 0 10px}
h3{font-weight:normal;font-style:italic;margin:22px 0 6px;color:#5a3d1a}
.plan{background:#e4d3ad;padding:12px 18px;border-left:4px solid #9c7a43;font-size:15px}
.hand{font-style:italic}
.row{display:flex;gap:16px;align-items:center;padding:7px 0;border-bottom:1px dotted #c9b088}
.row.off{opacity:.78}
.pic{display:flex;align-items:center;gap:4px;min-width:250px;flex:0 0 auto}
.pc{height:52px}.tab{height:46px}.cr{width:58px;height:auto}
.big .cr{width:90px}
.say{font-size:15px;letter-spacing:.06em}
.note{font-style:italic;font-size:16px;margin:2px 0}
.meta{font-size:12px;color:#7a6040}
.room{white-space:nowrap}
.v{font-weight:bold;letter-spacing:.04em}
.v.red{color:#c0392b}.v.green{color:#2e8b3e}.v.blue{color:#2f5fb3}.v.magenta{color:#b0349c}.v.yellow{color:#b08a00}.v.cyan{color:#178a9a}.v.white{color:#7a7a7a}
.stack{display:flex;flex-direction:column-reverse;gap:4px;margin:8px 0}
.stack div{background:#e4d3ad;padding:6px 12px;border-left:6px solid #a08860}
.stack .red{border-color:#c0392b}.stack .green{border-color:#2e8b3e}.stack .magenta{border-color:#b0349c}.stack .white{border-color:#ddd}
ol.step li{margin:3px 0}
.floor{display:inline-block;width:44px;height:38px;background:#cdb48a;clip-path:polygon(25% 0,75% 0,100% 50%,75% 100%,25% 100%,0 50%)}
.arrow{font-size:22px;color:#9c7a43;margin:0 2px}
.count{color:#7a6040;font-size:14px}
`;
let html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>VYSE: sentences and what happens</title><style>${css}</style></head><body><div class="page">
<h1>VYSE: sentences and what happens</h1>
<p class="count">Every sentence and every effect seen while playing each room's shortest solution, plus random play in every room to catch the mistakes a player makes. Built by tools/sentences-harvest.ts and tools/sentences-doc.mjs.</p>
<div class="plan"><b>The plan for the notebook.</b> The mural chapters (The turn, The grammar, Matter) go. The notebook becomes: Glyphs, Items met with, <b>Rules</b>, Scrapbook. Rules pages 1 and 2 are VYSE's notes on the crystal beams: each colour on its own, its verb, what it does, and the order they are read in (Part 1 below). Pages 3 onward are examples of whole sentences, drawn with the game's own item and glyph pictures (Part 2), the clashes that show the order at work (Part 3), and every interaction and effect he noticed, one per line with a plain note (Part 4). A beam, a sentence or an effect appears in the notebook only once the player has seen it. This page shows all of them, to choose from.</div>`;
let part1 = `<h2>Part 1. The beams (Rules pages 1 and 2)</h2>
<h3>Page 1: each colour</h3>`;
for (const [c, v, note, first] of BEAMS) part1 += `<div class="row big"><div class="pic">${crystal(c)}</div><div class="txt"><div class="say">${vtag(v)}</div><div class="note">${note}</div><div class="meta">first ${room(first)}</div></div></div>`;
for (const [c, v, note] of OTHER_LIGHT) part1 += `<div class="row big"><div class="pic">${crystal(c)}</div><div class="txt"><div class="say">${v}</div><div class="note">${note}</div></div></div>`;
part1 += `<p class="hand">A crystal's beam runs out both ways. One way it finds who the sentence is about, the first tablet or thing it reaches; the other way it finds the word said of them. The colour is the verb. Step into the beam and the sentence is about you.</p>
<h3>Page 2: the order</h3><p class="hand">When two beams disagree about the same thing, the one read later wins. Read from the bottom up:</p><div class="stack">`;
for (const [c, t, note] of STACK) part1 += `<div class="${c}"><b>${t}.</b> <span class="hand">${note}</span></div>`;
part1 += `</div><p class="hand">BLUE BECOMES is not on the pile: it changes the thing itself, at the end of the step, for good.</p>
<p class="hand">And a step goes in this order:</p><ol class="step">${STEP.map(([x]) => `<li class="hand">${x}</li>`).join("")}</ol>`;
html += part1;

html += `<h2>Part 2. Sentences (Rules pages 3 onward)</h2><p class="count">${sentences.length} different sentences. Greyed rows were seen only when wandering, off the solution path.</p>`;
for (const g of GROUPS) {
  const rows = sentences.filter((s) => groupOf(s) === g).sort((a, b) => VERB_RANK[a.verb] - VERB_RANK[b.verb] || ORDER.indexOf(a.rooms[0]) - ORDER.indexOf(b.rooms[0]));
  if (!rows.length) continue;
  const head = SIGN_ORDER.includes(g) ? `${img(`${S}/tablets/${g}.png`, g, "tab")} ${g}` : `${crystal(VERB_COLOR[g])} ${g}`;
  html += `<h3>${head}</h3>` + rows.map(sentenceRow).join("\n");
}

html += `<h2>Part 3. When sentences clash: the order at work</h2>`;
const clashRow = (c) => {
  const [subj, c1, o1, c2, o2] = c.icons;
  // one crystal only: it goes against what the thing is by nature
  if (!c2) return `<div class="row"><div class="pic">${piece("", PIECE[subj])}<span class="arrow">+</span>${crystal(c1)}${tab(o1)}<span class="arrow">→</span>${piece("", c.res)}</div>
<div class="txt"><div class="say">${c.say}</div><div class="note">${c.note}</div><div class="meta">first ${room(c.first)}</div></div></div>`;
  return `<div class="row"><div class="pic">${tab(subj)}${crystal(c1)}${tab(o1)}<span class="arrow">+</span>${crystal(c2)}${tab(o2)}<span class="arrow">→</span>${piece("", c.res)}</div>
<div class="txt"><div class="say">${c.say}</div><div class="note">${c.note}</div><div class="meta">first ${room(c.first)}${clashSeen(c.first) ? "" : " · (not confirmed by the harvest)"}</div></div></div>`;
};
for (const c of CLASH) html += clashRow(c);

html += `<h2>Part 4. What happened: interactions and effects</h2>`;
let fxRows = 0;
const fxRow = ([key, icons, note]) => {
  const h = fxHit(key);
  const pics = icons.map(fxPic).join(`<span class="arrow">›</span>`);
  return `<div class="row${h?.wander ? " off" : ""}"><div class="pic">${pics}</div><div class="txt"><div class="note">${note}</div>
<div class="meta">${h ? `first ${room(h.rooms[0])}${h.rooms.length > 1 ? ` · ${h.rooms.length} rooms` : ""}${h.wander ? " · <i>only seen off the solution path</i>" : ""}` : "<b>not seen in the harvest</b>"}</div></div></div>`;
};
for (const f of FX) { html += fxRow(f); fxRows++; }
html += `<p class="count">${fxRows} effects.</p></div></body></html>`;
writeFileSync("docs/sentences.html", html);
const missing = sentences.filter((s) => !N[s.k]).map((s) => s.k);
console.log(`docs/sentences.html: ${sentences.length} sentences, ${CLASH.length} clashes, ${fxRows} effects; notes missing: ${missing.join(" | ") || "none"}`);
console.log("effects not in harvest:", FX.filter(([k]) => !fxHit(k)).map(([k]) => k).join(" | ") || "none");

// ---------------------------------------------------------------- the summary: part 1, one sentence per verb, a few clashes, the key effects
// order a list of effect slots by the first room in the game that shows any of their candidates
const firstOf = (k) => Math.min(...(Array.isArray(k) ? k : [k]).flatMap((x) => fxHit(x)?.rooms ?? []).map((r) => ORDER.indexOf(r)));
const sortByFirst = (list) => {
  const none = list.filter((k) => firstOf(k) === Infinity);
  if (none.length) console.warn("effect slots never seen in the harvest, left out:", none.flat().join(" | "));
  return list.filter((k) => firstOf(k) !== Infinity).sort((a, b) => firstOf(a) - firstOf(b));
};
const PER_VERB = ["ROCK IS PUSH", "WATER IS NOT DEVOURS", "VYSE PULSES FLOAT", "ROCK BECOMES STAIR", "VYSE GIVES ICE", "SCARAB TAKES VYSE", "STATUE MUST WALK"];
const SOME_CLASH = ["2-4", "2-6", "6-5", "8-1", "2-5"];
const KEY_FX = ["R:light.touchMe", "R:light.touch", "R:light.cut", "won: I reached an open stair", "STAIR opens", "ROCK is pushed", "TABLET is pushed",
  "DOOR closes", "GATE opens", ["grille smashed under SCARAB", "grille smashed under COAL+STEAM"], "ROCK dies (devour)", "VYSE dies (devour)", "WATER becomes STEAM",
  "WOOD becomes COAL", "R:matter.hotHands", "CRYSTAL wakes (red)", "WATER becomes FLOE", "VYSE dies (burn)", ["VYSE becomes ROCK", "VYSE becomes TORCH", "VYSE becomes ICE"],
  // the deeper world, put in order below by the first room that shows each
  ...sortByFirst([["ICE becomes WATER", "FLOE becomes WATER"], "R:turn.slideFloe", "R:deeper.sun", "R:deeper.filter", "R:deeper.fair", "R:deeper.condense", "R:deeper.float", "R:deeper.watch",
    "CAT moves by itself", "R:deeper.cat", "CAT lies in the sun", "CROCODILE moves by itself", "COAL goes out to a cinder", "COAL lights again",
    "R:deeper.sleeperLight", "R:deeper.caught",
    "SAND becomes GLASS", "R:deeper.resonance", ["S:LIGHT IS STOP", "S:LIGHT IS HOT"], "S:SHADOW IS COLD"])];
const byKey = new Map(sentences.map((x) => [x.k, x]));
const pick = PER_VERB.map((k) => { const x = byKey.get(k); if (!x) throw new Error("no sentence " + k); return x; });
const clashes = CLASH.filter((c, i) => SOME_CLASH.includes(c.first) && CLASH.findIndex((d) => d.first === c.first) === i);
const fxOf = (k) => { const f = FX.find(([key]) => key === k); if (!f) throw new Error("no effect " + k); return f; };
// (a candidate the harvest never saw has no rooms, and a row without rooms would show from the start: leave it out)
const fxSlots = KEY_FX.map((k) => (Array.isArray(k) ? k : [k]).filter((x) => fxHit(x)?.rooms.length).map(fxOf));
const fx = fxSlots.map((sl) => sl[0]);
let sum = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>VYSE: sentences, the summary</title><style>${css}</style></head><body><div class="page">
<h1>VYSE: sentences, the summary</h1>
<p class="count">The short version of <a href="sentences.html">sentences.html</a>: the beams and their order, one sentence for each verb, a few clashes and how they come out, and the effects that matter most.</p>
${part1}
<h2>Part 2. One sentence for each verb</h2>${pick.map(sentenceRow).join("\n")}
<h2>Part 3. When sentences clash, and how it comes out</h2>${clashes.map(clashRow).join("\n")}
<h2>Part 4. What happened: the important ones</h2>${fx.map(fxRow).join("\n")}
</div></body></html>`;
writeFileSync("docs/sentences_summary.html", sum);
console.log(`docs/sentences_summary.html: ${pick.length} sentences, ${clashes.length} clashes, ${fx.length} effects`);

// ---------------------------------------------------------------- the notebook's Rules pages: src/ui/rules-data.ts
// The summary again, as data for the game: every row lists the rooms that show it, and fills in once one is finished.
const CRYS = JSON.parse(readFileSync("tools/out/crystals.json", "utf8"));
const roomsWhere = (f) => [...new Set(sentences.filter(f).flatMap((x) => x.rooms))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
const tokSubj = (x) => (!NOUN_TAB.has(x.subj) || (x.touch && !x.src.includes("carved") && !x.src.includes("law")) ? PIECE[x.subj] ?? x.subj.toLowerCase() : "T:" + x.subj);
const tokObj = (x) => ((x.verb === "TAKES" || x.verb === "GIVES") && !NOUN_TAB.has(x.obj) ? PIECE[x.obj] ?? x.obj.toLowerCase() : "T:" + x.obj);
// each CLASH entry (by index) and the harvest clashes that show it
const CLASH_MATCH = [
  (k) => k.startsWith("DOOR CLOSED: IS NOT + carved IS") && !k.includes("paradox"),
  (k) => k.startsWith("STAIR OPEN: IS NOT"),
  (k) => k.startsWith("VYSE I: IS NOT + carved IS"),
  (k) => k.startsWith("WATER DEVOURS: IS NOT"),
  (k) => k.startsWith("STONE STOP: IS NOT"),
  (k) => k.startsWith("VYSE FLOAT:"),
  (k) => k.startsWith("STATUE WALK:") && k.includes("MUST"),
  (k) => k.startsWith("STATUE PUSH:") && k.includes("MUST"),
  (k) => k.startsWith("STAIR OPEN: carved IS NOT"),
  (k) => k.startsWith("DOOR CLOSED:") && k.includes("paradox"),
];
const clashRooms = (i) => [...new Set(Object.entries(H.clash).filter(([k]) => CLASH_MATCH[i](k.replace(" ~", ""))).flatMap(([, h]) => h.rooms))];
// the notebook shows one clash of each kind: the first of each slot's candidates the player has seen
const CLASH_SLOTS = [[0, 1, 3, 4], [2], [5], [6, 7], [9]];
// and one sentence for each verb, the first candidate seen
const VERB_CANDIDATES = {
  "IS": ["ROCK IS PUSH", "STAIR IS OPEN", "DOOR IS CLOSED", "SCARAB IS TALL", "VYSE IS FLOAT", "STATUE IS WALK"],
  "IS NOT": ["WATER IS NOT DEVOURS", "DOOR IS NOT CLOSED", "VYSE IS NOT I", "ROCK IS NOT I", "STAIR IS NOT OPEN", "COAL IS NOT HOT"],
  "PULSES": ["VYSE PULSES FLOAT", "SLEEPER PULSES WALK"],
  "BECOMES": ["ROCK BECOMES STAIR", "ROCK BECOMES WATER", "ROCK BECOMES TORCH", "WALKER BECOMES ROCK"],
  "GIVES": ["VYSE GIVES ICE"],
  "TAKES": ["SCARAB TAKES VYSE", "STATUE TAKES VYSE", "SHADOW TAKES VYSE", "SCARAB TAKES WALKER"],
  "MUST": ["STATUE MUST WALK", "STATUE MUST PUSH", "SAND MUST WALK", "APEX MUST OPEN"],
};
const q = (s) => JSON.stringify(s);
const lightRooms = (verb) => [...new Set(Object.entries(H.light).filter(([k]) => k.replace(" ~", "").split(" ").slice(1, -1).join(" ") === verb).flatMap(([, h]) => h.rooms))].sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
const row = (id, icons, note, rooms, extra = "") => `  { id: ${q(id)}, icons: ${q(icons)}, ${extra}note: tk(${q(note)}), rooms: ${q(rooms)} },`;
const VERB_OF = Object.fromEntries(Object.entries(VERB_COLOR).map(([v, c]) => [c, v]));
const lines = [];
lines.push(`// Generated by tools/sentences-doc.mjs from the room harvest (tools/sentences-harvest.ts): the notebook's Rules pages.`);
lines.push(`// Each row fills in once the player has finished a room that shows it. Do not edit by hand: change the generator.`);
lines.push(`import { tk } from "../i18n";`);
lines.push(`import type { Color } from "../core/words";`);
lines.push(`export interface RuleRow { id: string; icons: string[]; note: string; rooms: string[]; color?: Color; title?: string; say?: [string, string, string] }`);
lines.push(`// i18n-all: VYSE's notebook, the Rules pages (1837; dry, plain): what each colour of light does, the order things are settled in, and what he saw happen. Words in capitals are the game's own words and stay in capitals`);
lines.push(`export const COLOURS: RuleRow[] = [`);
for (const [c, v, note] of BEAMS) lines.push(row(`beam.${c}`, [`C:${c}`], note, lightRooms(v), `color: ${q(c)}, `));
for (const [c, v, note] of OTHER_LIGHT) lines.push(row(`beam.${c}`, [`C:${c}`], note, CRYS[c], `title: tk(${q(v)}), `));
lines.push(`];`);
lines.push(`export const HOW_A_BEAM_READS = tk(${q("A crystal's beam runs out both ways. One way it finds who the sentence is about, the first tablet or thing it reaches; the other way it finds the word said of them. The colour is the verb. Step into the beam and the sentence is about you.")});`);
lines.push(`export const ORDER_HEAD = tk(${q("When two beams disagree, the one read later wins. Read from the bottom up:")});`);
const STACK_ROOMS = [ORDER, roomsWhere((x) => x.verb === "IS"), roomsWhere((x) => x.obj === "ECHO"), roomsWhere((x) => x.verb === "IS NOT" || x.verb === "PULSES"), roomsWhere((x) => x.verb === "GIVES" || x.verb === "TAKES"), roomsWhere((x) => x.verb === "MUST")];
lines.push(`export const STACK: RuleRow[] = [`);
STACK.forEach(([c, t, note], i) => lines.push(row(`order.${i}`, [], note, STACK_ROOMS[i], `${c ? `color: ${q(c)}, ` : ""}title: tk(${q(t)}), `)));
lines.push(`];`);
lines.push(row("order.becomes", [], "BECOMES is not on the pile: it changes the thing itself, for good.", roomsWhere((x) => x.verb === "BECOMES")).replace(/^  /, "export const BECOMES_NOTE: RuleRow = ").replace(/,$/, ";"));
lines.push(`export const STEP_HEAD = tk(${q("A step goes in this order:")});`);
lines.push(`/** \`met\`: the line shows once a finished room speaks of this (a pattern looked for in its sentences and pieces). */`);
lines.push(`export const STEP: { say: string; met?: string }[] = [`);
for (const [x, met] of STEP) lines.push(`  { say: tk(${q(x)})${met ? `, met: ${q(met)}` : ""} },`);
lines.push(`];`);
lines.push(`/** One slot for each verb; the notebook shows the first of its sentences the player has seen. */`);
lines.push(`export const SENTENCES: RuleRow[][] = [`);
for (const [verb, keys] of Object.entries(VERB_CANDIDATES)) {
  lines.push(`  [`);
  for (const k of keys) { const x = byKey.get(k); if (!x) throw new Error("no sentence " + k); lines.push("  " + row(`s:${verb}`, [tokSubj(x), `C:${VERB_COLOR[x.verb]}`, tokObj(x)], N[x.k], x.rooms, `color: ${q(VERB_COLOR[x.verb])}, say: ${q([x.subj, x.verb, x.obj])}, `)); }
  lines.push(`  ],`);
}
lines.push(`];`);
lines.push(`/** One slot for each kind of clash; the first candidate seen is shown. */`);
lines.push(`export const CLASHES: RuleRow[][] = [`);
CLASH_SLOTS.forEach((slot, n) => {
  lines.push(`  [`);
  for (const i of slot) { const c = CLASH[i]; const [subj, c1, o1, c2, o2] = c.icons; lines.push("  " + row(`c:${n}`, c2 ? [`T:${subj}`, `C:${c1}`, `T:${o1}`, "+", `C:${c2}`, `T:${o2}`, "=", c.res] : [PIECE[subj], "+", `C:${c1}`, `T:${o1}`, "=", c.res], c.note, clashRooms(i))); }
  lines.push(`  ],`);
});
lines.push(`];`);
lines.push(`/** One slot for each effect; the first candidate seen is shown. */`);
lines.push(`export const EFFECTS: RuleRow[][] = [`);
let fxN = 0;
fxSlots.forEach((sl) => { const n = sl[0]?.[3] ? 0 : fxN++; lines.push(`  [`); for (const f of sl) { const h = fxHit(f[0]); lines.push("  " + row(f[3] ?? `e:${n}`, f[1], f[2], h ? h.rooms : [])); } lines.push(`  ],`); });
lines.push(`];`);
writeFileSync("src/ui/rules-data.ts", lines.join("\n") + "\n");
console.log("src/ui/rules-data.ts written; rows without rooms:", [...BEAMS.map(([c]) => ["beam." + c, lightRooms(VERB_OF[c])]), ...CLASH.map((c, i) => ["clash " + i, clashRooms(i)]), ...fx.map((f) => ["e:" + f[0], fxHit(f[0])?.rooms ?? []])].filter(([, r]) => !r.length).map(([k]) => k).join(" ") || "none");
