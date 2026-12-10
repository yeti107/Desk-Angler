const SIZE_RARITY_POWER = 2;

export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

// Chance of each rarity tier per catch. These are relative weights, so they
// don't have to add up to 100. (Epic odds from the 2026-11-23 decision:
// legendary stays at 2, and commons give up 3.)
export const RARITY_CHANCES: Record<Rarity, number> = {
  common: 67,
  uncommon: 20,
  rare: 8,
  epic: 3,
  legendary: 2,
};

// The waters fish live in. Each one is a page (or a few) of the Collection,
// in this order: fresh water first, then the sea.
export const AREAS = [
  "Shallows",
  "Pond",
  "River",
  "Marsh",
  "Deep lake",
  "Coast",
  "Reef",
  "Open ocean",
] as const;
export type Area = (typeof AREAS)[number];

export type Fish = {
  id: string;
  name: string;
  rarity: Rarity;
  // Where it lives. Optional for now: fish without one go on an "Unsorted"
  // page in the Collection.
  area?: Area;
  // Chance of this fish relative to the others in the same rarity tier.
  weight: number;
  length: {min: number; max: number;}; // cm
  fishWeight: {min: number; max: number;}; // kg
  // Flavour text for the plaque on the fish's card. Optional until every fish
  // has one.
  description?: string;
  // The plaque text on the shiny card, if it should differ from the normal
  // one. Optional: shinies use description otherwise.
  shinyDescription?: string;
  // A clue shown in the Collection, e.g. "Bites in sessions under 25
  // minutes". Optional: only shown if it's set.
  biteHint?: string;
  // Hides the fish's shape in the Collection until it's caught (just the
  // dashed outline, no silhouette).
  hideSilhouette?: boolean;
};

export function getFish(fishId: string) {
  return FISH.find((fish) => fish.id === fishId);
}

export function rollSizeFraction(): number {
  const roll = Math.random();
  return roll ** SIZE_RARITY_POWER;
}

// Chance that any catch is a shiny variant. 1 in 100 for testing (about one
// per 9 focused hours); the real game will probably make it rarer.
const SHINY_CHANCE = 1 / 100;
// A shiny sells for this many times the normal price.
export const SHINY_PRICE_MULTIPLIER = 5;

export function rollShiny(): boolean {
  return Math.random() < SHINY_CHANCE;
}

// The roster, by area, in Collection order. Sizes are rough real-world
// ranges; the made-up fish (marked "fantasy") are sized to taste.
export const FISH: Fish[] = [
  // ---------- Shallows ----------
  { id: "minnow", name: "Minnow", rarity: "common", area: "Shallows", weight: 1, length: {min:3, max:10}, fishWeight: {min:0.002, max:0.015}, description: "A skittish silver fish of murky shallows." },
  { id: "perch", name: "Perch", rarity: "common", area: "Shallows", weight: 1, length: {min:15, max:40}, fishWeight: {min:0.1, max:1.5}, description: "Striped and spiny, it hunts in little gangs." },
  { id: "roach", name: "Roach", rarity: "common", area: "Shallows", weight: 1, length: {min:10, max:35}, fishWeight: {min:0.05, max:1}, description: "Red-eyed and plentiful. Every angler's first." },
  { id: "bluegill", name: "Bluegill", rarity: "common", area: "Shallows", weight: 1, length: {min:10, max:30}, fishWeight: {min:0.05, max:1}, description: "A round little sunfish with a dark blue ear flap." },
  { id: "pumpkinseed", name: "Pumpkinseed", rarity: "common", area: "Shallows", weight: 1, length: {min:8, max:25}, fishWeight: {min:0.03, max:0.6}, description: "Freckled orange and turquoise, like a sweet wrapper." },
  { id: "stickleback", name: "Stickleback", rarity: "common", area: "Shallows", weight: 1, length: {min:3, max:8}, fishWeight: {min:0.001, max:0.005}, description: "Tiny, spiky, and bravely builds a nest." },
  { id: "rudd", name: "Rudd", rarity: "common", area: "Shallows", weight: 1, length: {min:15, max:40}, fishWeight: {min:0.1, max:1.5}, description: "Golden flanks and bright red fins in the reeds." },
  { id: "bream", name: "Bream", rarity: "uncommon", area: "Shallows", weight: 1, length: {min:25, max:60}, fishWeight: {min:0.5, max:5}, description: "Deep-bodied and slimy, it grubs along the bottom." },
  { id: "black-crappie", name: "Black Crappie", rarity: "uncommon", area: "Shallows", weight: 1, length: {min:15, max:40}, fishWeight: {min:0.2, max:2}, description: "Speckled like pepper, it bites best at dusk." },
  { id: "tench", name: "Tench", rarity: "uncommon", area: "Shallows", weight: 1, length: {min:20, max:70}, fishWeight: {min:0.5, max:7}, description: "The doctor fish, olive green with tiny red eyes." },
  { id: "white-sucker", name: "White Sucker", rarity: "uncommon", area: "Shallows", weight: 1, length: {min:25, max:60}, fishWeight: {min:0.5, max:3}, description: "Hoovers the lake bed with its soft, puckered lips." },
  { id: "yellow-bass", name: "Yellow Bass", rarity: "uncommon", area: "Shallows", weight: 1, length: {min:15, max:35}, fishWeight: {min:0.2, max:1.2}, description: "Brassy and broken-striped, never alone for long." },
  { id: "pike", name: "Pike", rarity: "rare", area: "Shallows", weight: 1, length: {min:40, max:130}, fishWeight: {min:1, max:20}, description: "A lurking ambusher with a mouth full of needles." },
  { id: "walleye", name: "Walleye", rarity: "rare", area: "Shallows", weight: 1, length: {min:30, max:80}, fishWeight: {min:0.5, max:9}, description: "Its glassy eyes glow in the evening light." },
  { id: "bowfin", name: "Bowfin", rarity: "rare", area: "Shallows", weight: 1, length: {min:40, max:100}, fishWeight: {min:1, max:9}, description: "An ancient fish that can gulp air from the surface." },
  { id: "longnose-gar", name: "Longnose Gar", rarity: "rare", area: "Shallows", weight: 1, length: {min:60, max:180}, fishWeight: {min:1, max:20}, description: "Armoured in diamond scales, with a beak of teeth." },
  { id: "glass-perch", name: "Glass Perch", rarity: "epic", area: "Shallows", weight: 1, length: {min:15, max:35}, fishWeight: {min:0.1, max:1}, description: "Clear as window glass. You can see it thinking." }, // fantasy
  { id: "lantern-pike", name: "Lantern Pike", rarity: "legendary", area: "Shallows", weight: 1, length: {min:100, max:180}, fishWeight: {min:15, max:35}, description: "A pale glow drifting through the reeds after dark." }, // fantasy

  // ---------- Pond ----------
  { id: "guppy", name: "Guppy", rarity: "common", area: "Pond", weight: 1, length: {min:2, max:6}, fishWeight: {min:0.0005, max:0.003}, description: "A flick of rainbow tail no bigger than a thumb." },
  { id: "goldfish", name: "Goldfish", rarity: "common", area: "Pond", weight: 1, length: {min:5, max:30}, fishWeight: {min:0.01, max:1}, description: "Someone let it go years ago. It's doing great." },
  { id: "mosquitofish", name: "Mosquitofish", rarity: "common", area: "Pond", weight: 1, length: {min:2, max:7}, fishWeight: {min:0.0005, max:0.004}, description: "Eats its own weight in wrigglers every day." },
  { id: "fathead-minnow", name: "Fathead Minnow", rarity: "common", area: "Pond", weight: 1, length: {min:4, max:10}, fishWeight: {min:0.002, max:0.01}, description: "Blunt-headed and cheerful. Bait for everything." },
  { id: "green-sunfish", name: "Green Sunfish", rarity: "common", area: "Pond", weight: 1, length: {min:8, max:25}, fishWeight: {min:0.03, max:0.5}, description: "Big-mouthed for its size, and it knows it." },
  { id: "bitterling", name: "Bitterling", rarity: "common", area: "Pond", weight: 1, length: {min:4, max:9}, fishWeight: {min:0.002, max:0.01}, description: "Lays its eggs inside a freshwater mussel." },
  { id: "white-cloud-minnow", name: "White Cloud Minnow", rarity: "common", area: "Pond", weight: 1, length: {min:2, max:4}, fishWeight: {min:0.0003, max:0.002}, description: "A sliver of red and silver that loves the cold." },
  { id: "koi", name: "Koi", rarity: "uncommon", area: "Pond", weight: 1, length: {min:30, max:90}, fishWeight: {min:1, max:15}, description: "Painted in red, white and black. Expects to be fed." },
  { id: "crucian-carp", name: "Crucian Carp", rarity: "uncommon", area: "Pond", weight: 1, length: {min:10, max:45}, fishWeight: {min:0.1, max:3}, description: "Round and buttery gold, a pond's quiet heart." },
  { id: "golden-orfe", name: "Golden Orfe", rarity: "uncommon", area: "Pond", weight: 1, length: {min:20, max:60}, fishWeight: {min:0.3, max:4}, description: "Flashes orange as it leaps at summer flies." },
  { id: "shubunkin", name: "Shubunkin", rarity: "uncommon", area: "Pond", weight: 1, length: {min:10, max:30}, fishWeight: {min:0.03, max:0.5}, description: "A calico goldfish with long, flowing fins." },
  { id: "black-bullhead", name: "Black Bullhead", rarity: "uncommon", area: "Pond", weight: 1, length: {min:15, max:45}, fishWeight: {min:0.2, max:2}, description: "Whiskered and grumpy, it noses through the mud." },
  { id: "grass-carp", name: "Grass Carp", rarity: "rare", area: "Pond", weight: 1, length: {min:50, max:130}, fishWeight: {min:3, max:35}, description: "Mows the pond weed like a lawn." },
  { id: "mirror-carp", name: "Mirror Carp", rarity: "rare", area: "Pond", weight: 1, length: {min:40, max:110}, fishWeight: {min:3, max:30}, description: "A few huge scales, each like a little window." },
  { id: "butterfly-koi", name: "Butterfly Koi", rarity: "rare", area: "Pond", weight: 1, length: {min:30, max:90}, fishWeight: {min:1, max:12}, description: "Its fins trail behind it like silk scarves." },
  { id: "paradise-fish", name: "Paradise Fish", rarity: "rare", area: "Pond", weight: 1, length: {min:5, max:11}, fishWeight: {min:0.005, max:0.03}, description: "Banded red and blue, it blows bubble nests." },
  { id: "moonlit-koi", name: "Moonlit Koi", rarity: "epic", area: "Pond", weight: 1, length: {min:40, max:90}, fishWeight: {min:2, max:12}, description: "Only rises when the moon is on the water." }, // fantasy
  { id: "ancient-goldfish", name: "Ancient Goldfish", rarity: "legendary", area: "Pond", weight: 1, length: {min:60, max:120}, fishWeight: {min:8, max:30}, description: "Older than the pond. Possibly older than the town." }, // fantasy

  // ---------- River ----------
  { id: "chub", name: "Chub", rarity: "common", area: "River", weight: 1, length: {min:20, max:60}, fishWeight: {min:0.2, max:4}, description: "Big-mouthed and greedy, it eats almost anything." },
  { id: "dace", name: "Dace", rarity: "common", area: "River", weight: 1, length: {min:10, max:30}, fishWeight: {min:0.02, max:0.4}, description: "A slim silver dart in the fast water." },
  { id: "gudgeon", name: "Gudgeon", rarity: "common", area: "River", weight: 1, length: {min:8, max:20}, fishWeight: {min:0.01, max:0.2}, description: "Small, spotted and whiskered. Loves gravel." },
  { id: "bleak", name: "Bleak", rarity: "common", area: "River", weight: 1, length: {min:8, max:20}, fishWeight: {min:0.005, max:0.06}, description: "Shimmers in schools just under the surface." },
  { id: "stone-loach", name: "Stone Loach", rarity: "common", area: "River", weight: 1, length: {min:6, max:12}, fishWeight: {min:0.003, max:0.02}, description: "Hides under pebbles and wriggles out at night." },
  { id: "spined-loach", name: "Spined Loach", rarity: "common", area: "River", weight: 1, length: {min:6, max:13}, fishWeight: {min:0.003, max:0.015}, description: "Has a hidden spine under each eye. Handle kindly." },
  { id: "trout", name: "Trout", rarity: "uncommon", area: "River", weight: 1, length: {min:25, max:75}, fishWeight: {min:0.2, max:5}, description: "Freckled and quick, it rises to the fly." },
  { id: "carp", name: "Carp", rarity: "uncommon", area: "River", weight: 1, length: {min:30, max:100}, fishWeight: {min:1, max:20}, description: "A patient, golden bruiser of slow water." },
  { id: "bass", name: "Bass", rarity: "uncommon", area: "River", weight: 1, length: {min:25, max:65}, fishWeight: {min:0.5, max:5}, description: "All mouth and attitude. Hits a lure like a hammer." },
  { id: "grayling", name: "Grayling", rarity: "uncommon", area: "River", weight: 1, length: {min:25, max:50}, fishWeight: {min:0.3, max:2}, description: "Raises a tall sail of a fin. Smells of thyme." },
  { id: "barbel", name: "Barbel", rarity: "uncommon", area: "River", weight: 1, length: {min:30, max:90}, fishWeight: {min:0.5, max:9}, description: "Built for current, with four whiskers for feeling." },
  { id: "zander", name: "Zander", rarity: "uncommon", area: "River", weight: 1, length: {min:40, max:100}, fishWeight: {min:1, max:12}, description: "A glassy-eyed hunter of murky evenings." },
  { id: "catfish", name: "Catfish", rarity: "rare", area: "River", weight: 1, length: {min:30, max:130}, fishWeight: {min:1, max:25}, description: "Tastes the riverbed with its long whiskers." },
  { id: "atlantic-salmon", name: "Atlantic Salmon", rarity: "rare", area: "River", weight: 1, length: {min:50, max:120}, fishWeight: {min:2, max:20}, description: "Came all the way back from the sea to be here." },
  { id: "golden-trout", name: "Golden Trout", rarity: "rare", area: "River", weight: 1, length: {min:20, max:50}, fishWeight: {min:0.2, max:2}, description: "Sunset-coloured, from cold mountain streams." },
  { id: "burbot", name: "Burbot", rarity: "rare", area: "River", weight: 1, length: {min:30, max:100}, fishWeight: {min:0.5, max:10}, description: "A freshwater cod that spawns under winter ice." },
  { id: "sturgeon", name: "Sturgeon", rarity: "epic", area: "River", weight: 1, length: {min:100, max:300}, fishWeight: {min:10, max:150}, description: "A living fossil in bony armour plates." },
  { id: "paddlefish", name: "Paddlefish", rarity: "epic", area: "River", weight: 1, length: {min:80, max:200}, fishWeight: {min:5, max:60}, description: "Its long flat snout senses the tiniest food." },
  { id: "wels-catfish", name: "Wels Catfish", rarity: "legendary", area: "River", weight: 1, length: {min:150, max:280}, fishWeight: {min:30, max:130}, description: "The river's giant. Said to swallow ducks whole." },

  // ---------- Marsh ----------
  { id: "mudminnow", name: "Mudminnow", rarity: "common", area: "Marsh", weight: 1, length: {min:4, max:13}, fishWeight: {min:0.002, max:0.03}, description: "Burrows into the mud when the water runs low." },
  { id: "banded-killifish", name: "Banded Killifish", rarity: "common", area: "Marsh", weight: 1, length: {min:4, max:10}, fishWeight: {min:0.001, max:0.01}, description: "Striped like a barcode, it darts between stems." },
  { id: "pond-loach", name: "Pond Loach", rarity: "common", area: "Marsh", weight: 1, length: {min:10, max:25}, fishWeight: {min:0.01, max:0.1}, description: "The weatherfish. It gets restless before a storm." },
  { id: "swamp-darter", name: "Swamp Darter", rarity: "common", area: "Marsh", weight: 1, length: {min:3, max:6}, fishWeight: {min:0.0005, max:0.003}, description: "Perches on leaves like a little lizard." },
  { id: "pygmy-sunfish", name: "Pygmy Sunfish", rarity: "common", area: "Marsh", weight: 1, length: {min:2, max:4}, fishWeight: {min:0.0003, max:0.002}, description: "A sunfish so small it fits on a fingernail." },
  { id: "golden-topminnow", name: "Golden Topminnow", rarity: "common", area: "Marsh", weight: 1, length: {min:4, max:8}, fishWeight: {min:0.001, max:0.006}, description: "Skims the surface sipping at fallen insects." },
  { id: "chain-pickerel", name: "Chain Pickerel", rarity: "uncommon", area: "Marsh", weight: 1, length: {min:30, max:75}, fishWeight: {min:0.3, max:4}, description: "A small pike patterned like a chain-link fence." },
  { id: "warmouth", name: "Warmouth", rarity: "uncommon", area: "Marsh", weight: 1, length: {min:10, max:30}, fishWeight: {min:0.05, max:1}, description: "Red-eyed and big-mouthed, it lurks in the snags." },
  { id: "flier", name: "Flier", rarity: "uncommon", area: "Marsh", weight: 1, length: {min:8, max:20}, fishWeight: {min:0.02, max:0.3}, description: "A dappled sunfish with a dark tear under each eye." },
  { id: "sailfin-molly", name: "Sailfin Molly", rarity: "uncommon", area: "Marsh", weight: 1, length: {min:5, max:15}, fishWeight: {min:0.005, max:0.05}, description: "Shows off a huge dorsal fin like a sail." },
  { id: "snakehead", name: "Snakehead", rarity: "rare", area: "Marsh", weight: 1, length: {min:40, max:100}, fishWeight: {min:1, max:8}, description: "Breathes air and can wriggle across wet ground." },
  { id: "eel", name: "Eel", rarity: "rare", area: "Marsh", weight: 1, length: {min:40, max:120}, fishWeight: {min:0.3, max:4}, description: "Born in a faraway sea, it slithered all the way here." },
  { id: "spotted-gar", name: "Spotted Gar", rarity: "rare", area: "Marsh", weight: 1, length: {min:50, max:110}, fishWeight: {min:1, max:5}, description: "Hangs still as a stick, then snaps sideways." },
  { id: "lungfish", name: "Lungfish", rarity: "rare", area: "Marsh", weight: 1, length: {min:50, max:150}, fishWeight: {min:2, max:20}, description: "Can sleep in dried mud for years, waiting for rain." },
  { id: "alligator-gar", name: "Alligator Gar", rarity: "epic", area: "Marsh", weight: 1, length: {min:150, max:300}, fishWeight: {min:20, max:130}, description: "A double row of fangs and a crocodile's grin." },
  { id: "electric-eel", name: "Electric Eel", rarity: "epic", area: "Marsh", weight: 1, length: {min:100, max:250}, fishWeight: {min:5, max:20}, description: "Hums with enough charge to light a lamp." },
  { id: "will-o-wisp-eel", name: "Will-o'-Wisp Eel", rarity: "legendary", area: "Marsh", weight: 1, length: {min:80, max:160}, fishWeight: {min:2, max:8}, description: "The light over the bog that lures travellers astray." }, // fantasy

  // ---------- Deep lake ----------
  { id: "smelt", name: "Smelt", rarity: "common", area: "Deep lake", weight: 1, length: {min:10, max:25}, fishWeight: {min:0.01, max:0.15}, description: "Fresh from the water, it smells of cucumber." },
  { id: "cisco", name: "Cisco", rarity: "common", area: "Deep lake", weight: 1, length: {min:15, max:40}, fishWeight: {min:0.1, max:1}, description: "A lake herring that schools in the cold depths." },
  { id: "vendace", name: "Vendace", rarity: "common", area: "Deep lake", weight: 1, length: {min:10, max:25}, fishWeight: {min:0.02, max:0.2}, description: "A shy little whitefish of clear, cold lakes." },
  { id: "ruffe", name: "Ruffe", rarity: "common", area: "Deep lake", weight: 1, length: {min:8, max:20}, fishWeight: {min:0.01, max:0.15}, description: "Spiny and slimy. Nobody's favourite, everyone's catch." },
  { id: "lake-chub", name: "Lake Chub", rarity: "common", area: "Deep lake", weight: 1, length: {min:8, max:22}, fishWeight: {min:0.01, max:0.15}, description: "Hardy enough for the northernmost lakes." },
  { id: "lake-whitefish", name: "Lake Whitefish", rarity: "uncommon", area: "Deep lake", weight: 1, length: {min:30, max:70}, fishWeight: {min:0.5, max:5}, description: "Silver and humpbacked, it sifts the deep for snails." },
  { id: "kokanee", name: "Kokanee", rarity: "uncommon", area: "Deep lake", weight: 1, length: {min:20, max:50}, fishWeight: {min:0.2, max:2}, description: "A salmon that never went to sea. Turns red in autumn." },
  { id: "white-perch", name: "White Perch", rarity: "uncommon", area: "Deep lake", weight: 1, length: {min:15, max:35}, fishWeight: {min:0.1, max:1}, description: "Pale and silvery, it roams the open water in packs." },
  { id: "rock-bass", name: "Rock Bass", rarity: "uncommon", area: "Deep lake", weight: 1, length: {min:15, max:30}, fishWeight: {min:0.1, max:0.8}, description: "Red-eyed and stubborn, it lives among the boulders." },
  { id: "splake", name: "Splake", rarity: "uncommon", area: "Deep lake", weight: 1, length: {min:30, max:65}, fishWeight: {min:0.5, max:4}, description: "Half brook trout, half lake trout, all appetite." },
  { id: "lake-trout", name: "Lake Trout", rarity: "rare", area: "Deep lake", weight: 1, length: {min:40, max:120}, fishWeight: {min:1, max:25}, description: "Patrols the deep, cold water for a long, long life." },
  { id: "arctic-char", name: "Arctic Char", rarity: "rare", area: "Deep lake", weight: 1, length: {min:30, max:90}, fishWeight: {min:0.5, max:10}, description: "Lives further north than any other freshwater fish." },
  { id: "muskellunge", name: "Muskellunge", rarity: "rare", area: "Deep lake", weight: 1, length: {min:70, max:150}, fishWeight: {min:5, max:30}, description: "The fish of ten thousand casts. Worth every one." },
  { id: "ferox-trout", name: "Ferox Trout", rarity: "rare", area: "Deep lake", weight: 1, length: {min:50, max:100}, fishWeight: {min:2, max:15}, description: "A brown trout that turned to hunting other fish." },
  { id: "golomyanka", name: "Golomyanka", rarity: "rare", area: "Deep lake", weight: 1, length: {min:10, max:21}, fishWeight: {min:0.01, max:0.05}, description: "Pinkish and see-through, it melts in the sun." },
  { id: "taimen", name: "Taimen", rarity: "epic", area: "Deep lake", weight: 1, length: {min:100, max:200}, fishWeight: {min:15, max:80}, description: "The world's largest trout, a river wolf." },
  { id: "glacier-char", name: "Glacier Char", rarity: "epic", area: "Deep lake", weight: 1, length: {min:40, max:90}, fishWeight: {min:1, max:8}, description: "Frost forms on the line when it bites." }, // fantasy
  { id: "lake-serpent", name: "Lake Serpent", rarity: "legendary", area: "Deep lake", weight: 1, length: {min:400, max:900}, fishWeight: {min:200, max:900}, description: "Everyone's uncle has a blurry photo of it." }, // fantasy

  // ---------- Coast ----------
  { id: "sand-eel", name: "Sand Eel", rarity: "common", area: "Coast", weight: 1, length: {min:8, max:25}, fishWeight: {min:0.005, max:0.05}, description: "Dives head-first into the sand when frightened." },
  { id: "herring", name: "Herring", rarity: "common", area: "Coast", weight: 1, length: {min:20, max:40}, fishWeight: {min:0.1, max:0.7}, description: "One of millions, flashing silver in the swell." },
  { id: "sardine", name: "Sardine", rarity: "common", area: "Coast", weight: 1, length: {min:10, max:25}, fishWeight: {min:0.03, max:0.2}, description: "Travels in a glittering, swirling crowd." },
  { id: "anchovy", name: "Anchovy", rarity: "common", area: "Coast", weight: 1, length: {min:8, max:20}, fishWeight: {min:0.01, max:0.05}, description: "Small, salty and the whole ocean's snack." },
  { id: "flounder", name: "Flounder", rarity: "common", area: "Coast", weight: 1, length: {min:20, max:50}, fishWeight: {min:0.2, max:2}, description: "Both eyes on one side, lying flat on the sand." },
  { id: "rock-goby", name: "Rock Goby", rarity: "common", area: "Coast", weight: 1, length: {min:5, max:12}, fishWeight: {min:0.003, max:0.03}, description: "Clings to rock-pool stones with a sucker belly." },
  { id: "mackerel", name: "Mackerel", rarity: "uncommon", area: "Coast", weight: 1, length: {min:25, max:50}, fishWeight: {min:0.2, max:1.5}, description: "Tiger-striped in blue and green, always on the move." },
  { id: "stingray", name: "Stingray", rarity: "uncommon", area: "Coast", weight: 1, length: {min:40, max:180}, fishWeight: {min:3, max:80}, description: "Glides over the sand like a living kite." },
  { id: "sea-bass", name: "Sea Bass", rarity: "uncommon", area: "Coast", weight: 1, length: {min:30, max:100}, fishWeight: {min:0.5, max:12}, description: "Hunts in the white water where waves break." },
  { id: "pollock", name: "Pollock", rarity: "uncommon", area: "Coast", weight: 1, length: {min:30, max:130}, fishWeight: {min:1, max:18}, description: "A bronze-backed bully of the kelp beds." },
  { id: "cod", name: "Cod", rarity: "uncommon", area: "Coast", weight: 1, length: {min:40, max:150}, fishWeight: {min:1, max:40}, description: "Barrel-bellied, with a single chin whisker." },
  { id: "grey-mullet", name: "Grey Mullet", rarity: "uncommon", area: "Coast", weight: 1, length: {min:30, max:75}, fishWeight: {min:0.5, max:6}, description: "Famously fussy. Sips algae and ignores your bait." },
  { id: "halibut", name: "Halibut", rarity: "rare", area: "Coast", weight: 1, length: {min:80, max:250}, fishWeight: {min:5, max:200}, description: "A flatfish the size of a door." },
  { id: "monkfish", name: "Monkfish", rarity: "rare", area: "Coast", weight: 1, length: {min:50, max:200}, fishWeight: {min:3, max:55}, description: "Mostly mouth. Fishes for fish with its own lure." },
  { id: "conger-eel", name: "Conger Eel", rarity: "rare", area: "Coast", weight: 1, length: {min:100, max:300}, fishWeight: {min:5, max:100}, description: "Lives in shipwrecks and doesn't like visitors." },
  { id: "john-dory", name: "John Dory", rarity: "rare", area: "Coast", weight: 1, length: {min:25, max:65}, fishWeight: {min:0.5, max:5}, description: "Paper-thin from the front, with a thumbprint spot." },
  { id: "wolffish", name: "Wolffish", rarity: "rare", area: "Coast", weight: 1, length: {min:60, max:150}, fishWeight: {min:3, max:20}, description: "Crushes crabs with its big, bucky teeth." },
  { id: "giant-sea-bass", name: "Giant Sea Bass", rarity: "epic", area: "Coast", weight: 1, length: {min:120, max:250}, fishWeight: {min:50, max:250}, description: "A gentle giant that can live to see a century." },
  { id: "basking-shark", name: "Basking Shark", rarity: "legendary", area: "Coast", weight: 1, length: {min:500, max:1000}, fishWeight: {min:2000, max:5000}, description: "Mouth wide open, it sieves the sea for plankton." },

  // ---------- Reef ----------
  { id: "seahorse", name: "Seahorse", rarity: "common", area: "Reef", weight: 1, length: {min:5, max:30}, fishWeight: {min:0.005, max:0.03}, description: "Holds on to seagrass with its curly tail." },
  { id: "clownfish", name: "Clownfish", rarity: "common", area: "Reef", weight: 1, length: {min:6, max:12}, fishWeight: {min:0.005, max:0.03}, description: "Lives safely among stinging anemone arms." },
  { id: "damselfish", name: "Damselfish", rarity: "common", area: "Reef", weight: 1, length: {min:5, max:15}, fishWeight: {min:0.005, max:0.05}, description: "Tiny, electric blue and fiercely territorial." },
  { id: "blue-green-chromis", name: "Blue-green Chromis", rarity: "common", area: "Reef", weight: 1, length: {min:5, max:10}, fishWeight: {min:0.003, max:0.02}, description: "Hovers over the coral in shimmering clouds." },
  { id: "cleaner-wrasse", name: "Cleaner Wrasse", rarity: "common", area: "Reef", weight: 1, length: {min:5, max:14}, fishWeight: {min:0.003, max:0.03}, description: "Runs a little cleaning station for bigger fish." },
  { id: "parrotfish", name: "Parrotfish", rarity: "uncommon", area: "Reef", weight: 1, length: {min:30, max:90}, fishWeight: {min:0.5, max:10}, description: "Crunches coral and makes the beach's white sand." },
  { id: "blue-tang", name: "Blue Tang", rarity: "uncommon", area: "Reef", weight: 1, length: {min:15, max:30}, fishWeight: {min:0.2, max:0.6}, description: "Royal blue, with a scalpel hidden by its tail." },
  { id: "butterflyfish", name: "Butterflyfish", rarity: "uncommon", area: "Reef", weight: 1, length: {min:10, max:22}, fishWeight: {min:0.05, max:0.3}, description: "Has a fake eye-spot near its tail to fool hunters." },
  { id: "angelfish", name: "Angelfish", rarity: "uncommon", area: "Reef", weight: 1, length: {min:15, max:45}, fishWeight: {min:0.2, max:2}, description: "Stripes and swirls like a painted plate." },
  { id: "triggerfish", name: "Triggerfish", rarity: "uncommon", area: "Reef", weight: 1, length: {min:20, max:60}, fishWeight: {min:0.3, max:5}, description: "Locks itself into crevices with a spine." },
  { id: "pufferfish", name: "Pufferfish", rarity: "uncommon", area: "Reef", weight: 1, length: {min:10, max:50}, fishWeight: {min:0.1, max:3}, description: "Puffs into a prickly ball when it's upset." },
  { id: "lionfish", name: "Lionfish", rarity: "rare", area: "Reef", weight: 1, length: {min:15, max:40}, fishWeight: {min:0.2, max:1.3}, description: "A mane of venomous frills. Look, don't touch." },
  { id: "barracuda", name: "Barracuda", rarity: "rare", area: "Reef", weight: 1, length: {min:50, max:180}, fishWeight: {min:2, max:40}, description: "A silver torpedo with an underbite of fangs." },
  { id: "moray-eel", name: "Moray Eel", rarity: "rare", area: "Reef", weight: 1, length: {min:60, max:300}, fishWeight: {min:1, max:30}, description: "Peers out of its rock hole, mouth always open." },
  { id: "grouper", name: "Grouper", rarity: "rare", area: "Reef", weight: 1, length: {min:50, max:250}, fishWeight: {min:3, max:300}, description: "Big-lipped and nosy, it follows divers around." },
  { id: "mandarinfish", name: "Mandarinfish", rarity: "rare", area: "Reef", weight: 1, length: {min:4, max:7}, fishWeight: {min:0.002, max:0.01}, description: "Swirled in neon orange and blue. Dances at dusk." },
  { id: "humphead-wrasse", name: "Humphead Wrasse", rarity: "epic", area: "Reef", weight: 1, length: {min:100, max:230}, fishWeight: {min:20, max:190}, description: "A bump-headed giant with doodles round its eyes." },
  { id: "leafy-seadragon", name: "Leafy Seadragon", rarity: "epic", area: "Reef", weight: 1, length: {min:20, max:35}, fishWeight: {min:0.05, max:0.15}, description: "Drifts by disguised as a clump of seaweed." },
  { id: "coral-dragon", name: "Coral Dragon", rarity: "legendary", area: "Reef", weight: 1, length: {min:200, max:400}, fishWeight: {min:50, max:200}, description: "The reef grows wherever it sleeps." }, // fantasy

  // ---------- Open ocean ----------
  { id: "flying-fish", name: "Flying Fish", rarity: "common", area: "Open ocean", weight: 1, length: {min:15, max:45}, fishWeight: {min:0.1, max:1}, description: "Glides over the waves on wing-like fins." },
  { id: "lanternfish", name: "Lanternfish", rarity: "common", area: "Open ocean", weight: 1, length: {min:2, max:15}, fishWeight: {min:0.001, max:0.03}, description: "Dotted with little lights, it rises every night." },
  { id: "needlefish", name: "Needlefish", rarity: "common", area: "Open ocean", weight: 1, length: {min:30, max:90}, fishWeight: {min:0.1, max:1.5}, description: "Thin as a pencil and skips across the surface." },
  { id: "bonito", name: "Bonito", rarity: "common", area: "Open ocean", weight: 1, length: {min:40, max:90}, fishWeight: {min:1, max:8}, description: "A small striped tuna, always in a hurry." },
  { id: "mahi-mahi", name: "Mahi-mahi", rarity: "uncommon", area: "Open ocean", weight: 1, length: {min:60, max:180}, fishWeight: {min:3, max:30}, description: "Gold and green, its colours fade fast in the air." },
  { id: "yellowtail", name: "Yellowtail", rarity: "uncommon", area: "Open ocean", weight: 1, length: {min:50, max:150}, fishWeight: {min:2, max:40}, description: "A yellow-striped powerhouse that never stops." },
  { id: "albacore", name: "Albacore", rarity: "uncommon", area: "Open ocean", weight: 1, length: {min:60, max:130}, fishWeight: {min:5, max:40}, description: "A long-finned tuna that crosses whole oceans." },
  { id: "cobia", name: "Cobia", rarity: "uncommon", area: "Open ocean", weight: 1, length: {min:60, max:200}, fishWeight: {min:5, max:60}, description: "Shadows sharks and rays, hoping for leftovers." },
  { id: "yellowfin-tuna", name: "Yellowfin Tuna", rarity: "rare", area: "Open ocean", weight: 1, length: {min:80, max:240}, fishWeight: {min:10, max:200}, description: "Long golden fins and a sprinter's build." },
  { id: "wahoo", name: "Wahoo", rarity: "rare", area: "Open ocean", weight: 1, length: {min:80, max:250}, fishWeight: {min:8, max:80}, description: "One of the fastest fish alive. Reels scream." },
  { id: "ocean-sunfish", name: "Ocean Sunfish", rarity: "rare", area: "Open ocean", weight: 1, length: {min:150, max:330}, fishWeight: {min:200, max:2000}, description: "A huge swimming head that sunbathes at the surface." },
  { id: "viperfish", name: "Viperfish", rarity: "rare", area: "Open ocean", weight: 1, length: {min:15, max:35}, fishWeight: {min:0.02, max:0.2}, description: "Teeth too big to close its mouth around." },
  { id: "swordfish", name: "Swordfish", rarity: "epic", area: "Open ocean", weight: 1, length: {min:120, max:450}, fishWeight: {min:50, max:650}, description: "Slashes through schools with its long flat bill." },
  { id: "coelacanth", name: "Coelacanth", rarity: "epic", area: "Open ocean", weight: 1, length: {min:100, max:200}, fishWeight: {min:30, max:90}, description: "Thought extinct with the dinosaurs. It wasn't." },
  { id: "giant-squid", name: "Giant Squid", rarity: "epic", area: "Open ocean", weight: 1, length: {min:500, max:1300}, fishWeight: {min:100, max:275}, description: "Eyes as big as dinner plates, from the dark below." },
  { id: "sailfish", name: "Sailfish", rarity: "epic", area: "Open ocean", weight: 1, length: {min:150, max:330}, fishWeight: {min:20, max:100}, description: "Raises a great blue sail to herd its prey." },
  { id: "oarfish", name: "Oarfish", rarity: "epic", area: "Open ocean", weight: 1, length: {min:300, max:800}, fishWeight: {min:50, max:270}, description: "A ribbon of silver with a crimson crest." },
  { id: "great-white", name: "Great White", rarity: "legendary", area: "Open ocean", weight: 1, length: {min:300, max:600}, fishWeight: {min:500, max:2000}, description: "The ocean's apex hunter, all teeth and patience.", shinyDescription: "It saw you first." },
  { id: "anglerfish", name: "Anglerfish", rarity: "legendary", area: "Open ocean", weight: 1, length: {min:20, max:100}, fishWeight: {min:0.5, max:25}, description: "Dangles a glowing lure in the endless dark." },
  { id: "whale-shark", name: "Whale Shark", rarity: "legendary", area: "Open ocean", weight: 1, length: {min:600, max:1800}, fishWeight: {min:5000, max:20000}, description: "The biggest fish in the sea, spotted like a starry sky." },
  { id: "starlight-marlin", name: "Starlight Marlin", rarity: "legendary", area: "Open ocean", weight: 1, length: {min:250, max:500}, fishWeight: {min:150, max:700}, description: "Leaps once a year and leaves a trail of stars." }, // fantasy
];

//   pricing for fish
export const RARITY_PRICES: Record<Rarity, number> = {
  common: 20,
  uncommon: 30,
  rare: 45,
  epic: 70,
  legendary: 100,
};
