"""Thought Balloons V2/V3: sort a topic into one of seven kinds, from its English
Wikidata description and its Wikipedia titles. A cartoon's sorting, by rules
anyone can read here, not a model: the first rule that matches wins, in the
order of RULES. A topic nothing matches is "other".

Used by seasons.py. Kinds, in the order the globe and the strip draw them:
  screen   films, TV, actors and the people who make them
  sport    games, teams, competitions and the people who play them
  music    songs, albums, singers and bands
  news     politics, elections, wars, crimes, disasters and the year's deaths
  web      websites, apps, software, companies and science ("Tech & science")
  places   countries, cities, regions and landmarks
  culture  books, history, religion, art, holidays and ideas
  other    everything else, and what no rule could sort
"""
import re

KINDS = ["screen", "sport", "music", "news", "web", "places", "culture", "other"]
KIND_NAMES = {
    "screen": "Film & TV", "sport": "Sport", "music": "Music", "news": "News & politics",
    "web": "Tech & science", "places": "Places", "culture": "Books, history & ideas", "other": "Other",
}

# (kind, words in the English description). Checked in this order; the first hit wins.
# Order matters: "American football player" must hit sport before "American ... player"
# could hit anything else; "singer and actress" goes to music, "actress and singer"
# to screen (the first job named), which is what ORDERED below is for.
ORDERED = {
    "screen": ["actor", "broadcaster", "naturalist", "presenter", "podcaster", "announcer", "actress", "film director", "filmmaker", "screenwriter", "television presenter",
               "tv presenter", "television host", "talk show host", "comedian", "voice actor", "film producer",
               "television personality", "drag queen", "martial artist", "stuntman", "playwright",
               "director", "media personality", "reality television personality", "television chef"],
    "music": ["singer", "rapper", "musician", "songwriter", "composer", "band", "record producer", "dj",
              "guitarist", "drummer", "pianist", "violinist", "boy group", "girl group", "idol group", "vocalist", "conductor"],
    "sport": ["footballer", "quarterback", "fooball", "mountaineer", "wide receiver", "running back", "pitcher", "goalkeeper", "striker", "midfielder", "defender", "coach", "football player", "soccer player", "cricketer", "basketball player", "baseball player",
              "tennis player", "golfer", "racing driver", "boxer", "wrestler", "figure skater", "skier", "swimmer",
              "athlete", "cyclist", "sprinter", "ice hockey player", "rugby", "volleyball player", "mixed martial artist",
              "snowboarder", "gymnast", "chess player", "jockey", "football coach", "football manager", "olympic",
              "darts player", "snooker player", "handball player", "biathlete", "speed skater", "curler",
              "sport shooter", "fencer", "rower", "weightlifter", "table tennis player", "badminton player",
              "motorcycle racer", "sports executive", "football administrator", "sportsperson", "sports commentator",
              "skater", "ice dancer", "pair skater", "player of american football", "surfer", "climber",
              "bodybuilder", "pole vaulter", "high jumper", "long jumper", "racer", "rally driver", "esports player"],
    "news": ["politician", "political aide", "political advisor", "administration official", "official", "border patrol", "agent", "gangster", "mafia", "militant", "secretary of", "shah", "dictator", "ruler", "son of the last", "heir", "president of", "prime minister", "minister", "supreme leader", "head of state",
             "monarch", "king of", "queen of", "prince", "princess", "senator", "governor", "diplomat",
             "activist", "murderer", "serial killer", "sex offender", "criminal", "terrorist", "assassin",
             "convicted", "fraud", "mass shooter", "suspect", "journalist", "judge", "lawyer", "military officer",
             "general", "pope", "cardinal", "socialite", "first lady", "royal", "mobster", "drug lord",
             "attorney", "spokesperson", "civil servant", "trafficker", "kidnap", "victim",
             "director of", "political candidate", "candidate", "mayor", "chairman", "chair of", "consort",
             "queen consort", "police officer", "spy", "whistleblower", "hostage", "chief of staff", "speaker of",
             "drug trafficker", "political pundit", "political commentator", "political adviser", "political consultant",
             "political operative", "lobbyist", "pundit"],
    "web": ["youtuber", "ceo", "media mogul", "founder", "streamer", "influencer", "internet personality", "tiktoker", "businessman", "businesswoman",
            "business magnate", "entrepreneur", "executive", "investor", "engineer", "computer scientist",
            "physicist", "chemist", "biologist", "mathematician", "astronaut", "astronomer", "inventor",
            "scientist", "economist", "physician", "billionaire", "psychologist",
            "businessperson", "business executive", "chief executive", "chief operating officer", "programmer",
            "hacker", "game designer", "surgeon", "neuroscientist", "geneticist"],
    "culture": ["writer", "academic", "professor", "astrologer", "scholar", "linguist", "novelist", "poet", "author", "philosopher", "painter", "artist", "photographer",
                "historian", "architect", "sculptor", "theologian", "saint", "prophet", "explorer", "designer",
                "fashion", "model", "chef", "manga artist", "illustrator", "cartoonist", "religious leader",
                "editor", "magazine editor", "monk", "nun", "priest", "rabbi", "imam", "bishop"],
}

THINGS = [
    ("screen", ["film", "television series", "tv series", "miniseries", "sitcom", "anime", "episode",
                "season of", "drama series", "web series", "soap opera", "reality show", "game show",
                "talk show", "television program", "television programme", "streaming television", "animated series",
                "film series", "media franchise", "fictional character", "character in", "film franchise",
                "award ceremony", "academy awards", "television film", "tv program", "variety show",
                "superhero", "television channel", "documentary", "cartoon", "pornographic",
                "filmography", "drama", "k-drama", "telenovela", "film award", "film festival", "streaming series"]),
    ("sport", [ "team sport", "sport played", "winter sport", "wwe", "pay-per-view", "sporting event", "delegation", "cup of nations", "ranking", "esports", "sports team", "sports club", "sports event","fifa", "uefa", "world cup", "olympic", "championship", "tournament", "league season",
               "football club", "football team", "soccer club", "national football", "national team",
               "cricket", "grand prix", "formula one", "super bowl", "nfl", "nba", "premier league",
               "la liga", "bundesliga", "serie a", "copa", "match", "sports event", "sports season",
               "baseball team", "basketball team", "ice hockey team", "american football team", "wrestling",
               "ufc", "boxing", "tennis", "marathon", "cup final", "final of", "playoffs", "sports competition",
               "sports league", "racing", "multi-sport", "paralympic", "stadium", "football competition",
               "association football", "athletics", "ipl",
               "ballpark", "baseball park", "arena", "race", "derby", "transfer window", "draft"]),
    ("music", [ "music award", "music awards", "grammy","song", "album", "single by", "musical group", "band", "eurovision", "music festival",
               "k-pop", "concert tour", "musical", "opera", "record label", "music genre", "studio album",
               "soundtrack", "extended play", "mixtape"]),
    ("news", [ "islamist", "organization", "organisation", "flight", "accident", "ruler of", "state of emergency","election", "war", "conflict", "attack", "shooting", "bombing", "earthquake", "disaster",
              "protest", "crash", "death of", "killing", "murder", "storm", "hurricane", "typhoon",
              "cyclone", "flood", "wildfire", "summit", "trial", "assassination", "invasion", "massacre",
              "coup", "riot", "scandal", "political party", "referendum", "deaths in", "military operation",
              "pandemic", "epidemic", "outbreak", "hostage", "uprising", "airstrike", "missile", "ceasefire",
              "incident", "explosion", "sinking", "collapse", "shutdown", "government", "legislation", "act of",
              "lawsuit", "court case", "files on", "kidnapping", "disappearance", "abduction", "heist",
              "terrorist", "armed forces", "military", "parliament", "cabinet", "tariff", "sanctions",
              "impeachment", "inauguration", "conclave", "papal", "indictment",
              "law enforcement agency", "agency", "special operations", "military unit", "special forces",
              "army", "navy", "air force", "police", "intelligence agency", "federal reserve", "central bank",
              "space agency", "court", "verdict", "strike", "blackout", "outage", "train", "derailment"]),
    ("web", [ "astronomical", "legal entity", "html", "linked data", "json", "specification", "metadata", "retailer", "supermarket", "chain","website", "web site", "platform", "social network", "search engine", "software", "app ",
             "application", "chatbot", "artificial intelligence", "large language model", "operating system",
             "smartphone", "company", "corporation", "brand", "internet", "top-level domain", "online",
             "video game", "game developed", "mobile game", "cryptocurrency", "programming", "computer",
             "spacecraft", "space mission", "rocket", "nasa", "spaceflight", "satellite", "comet", "asteroid",
             "planet", "moon of", "star ", "galaxy", "chemical compound", "chemical element", "virus", "disease",
             "genus", "species", "medication", "drug", "protein", "syndrome", "disorder", "theory", "scientific",
             "mathematical", "physics", "biology", "chemistry", "web browser", "streaming service", "e-commerce",
             "cookie", "file format", "multiplayer", "companies", "protocol", "electric vehicle", "car model", "automobile", "aircraft",
             "eclipse", "meteor", "dinosaur", "animal", "plant", "bird", "fish", "mammal", "insect", "volcano",
             "shadow library", "telecommunication", "bank", "airline", "stock", "index", "currency", "chip",
             "processor", "telescope", "shark", "lunar",
             "natural phenomenon", "phenomenon", "aurora", "solar", "supermoon", "weather", "climate",
             "gene", "vaccine", "robot", "humanoid", "algorithm", "mineral", "element"]),
    ("places", ["country", "city", "town", "village", "capital", "state of", "province", "island", "river",
                "mountain", "region", "district", "municipality", "county", "commune", "prefecture",
                "territory", "sovereign state", "strait", "sea", "ocean", "lake", "desert", "peninsula",
                "national park", "township", "neighbourhood", "neighborhood", "borough", "metropolitan",
                "archipelago", "continent", "bridge", "tower", "building", "palace", "castle", "cathedral",
                "temple", "mosque", "church", "museum", "airport", "railway", "station", "highway", "canal",
                "dam", "landmark", "heritage site", "wonder", "university", "school", "college", "hospital",
                "prison", "zoo", "theme park", "amusement park", "cemetery", "monument", "square in",
                "street in", "port", "harbour", "harbor", "bay", "gulf", "valley", "forest", "waterfall",
                "glacier", "cave", "hill", "plateau", "state in", "cities", "countries",
                "skyscraper", "basilica", "stadium in", "park in", "neighbourhood in"]),
    ("culture", [ "field of study", "academic discipline","novel", "book", "poem", "epic", "mythology", "deity", "god", "goddess", "religion",
                 "holiday", "festival", "observance", "feast", "christmas", "easter", "ramadan", "halloween",
                 "new year", "calendar", "day of", "painting", "sculpture", "manga", "comic", "literary",
                 "philosophy", "language", "alphabet", "writing system", "empire", "dynasty", "kingdom",
                 "ancient", "civilization", "history of", "historical", "century", "period", "era", "revolution",
                 "movement", "ideology", "concept", "cosmology", "tradition", "custom", "cuisine", "dish",
                 "food", "drink", "beverage", "recipe", "zodiac", "tarot", "ritual", "legend", "fairy tale",
                 "folklore", "anniversary", "family", "dog breed", "cat breed", "flower", "color", "word",
                 "symbol", "flag", "anthem", "art", "toy", "board game", "puzzle", "sudoku", "number",
                 "unit of", "shape",
                 "celebration", "commemoration", "process of", "skill", "emotion", "virtue", "game of chance",
                 "card game", "lottery", "horoscope", "proverb", "idiom", "meme", "conspiracy theory", "myth"]),
]

# A few things the rules above would get wrong, by Wikidata id (checked by hand, Dec 23).
FIXED = {
    "Q5296": "other",        # Main Page (never shown)
    "Q134185145": "news",    # deaths in 2026
    "Q178995": "web",        # HTTP cookie
    "Q481": "web",           # .xxx (a top-level domain)
    "Q16049593": "web",      # .xyz
    "Q2149": "other",        # a disambiguation page
}

TITLE_HINTS = [
    ("screen", r"\((?:\d{4} )?(?:[a-z ]+ )?(?:film|tv series|television series|miniseries|web series|anime|actor|actress|comedian|director)\)"),
    ("sport", r"\((?:[a-z ]+ )?(?:footballer|soccer|cricketer|basketball|baseball|tennis|wrestler|boxer|racing driver|skater|athlete|ice hockey|american football)\)|fifa|uefa|world cup|olympics|super bowl|grand prix|premier league|champions league|\bipl\b|copa"),
    ("music", r"\((?:[a-z ]+ )?(?:song|album|band|singer|rapper|musician)\)|eurovision"),
    ("news", r"election|\bwar\b|attack|shooting|earthquake|hurricane|typhoon|killing of|murder of|death of|deaths in|protests|massacre|assassination"),
    ("places", r"\((?:city|town|village|state|province|country|island|river)\)"),
]


def _pat(w):
    # whole words, plurals too: "attack" matches "attacks", "film" matches "films"
    return re.compile(r"(?<![a-z])" + re.escape(w.strip()) + r"(?:s|es)?(?![a-z])")


WORDS = [(kind, w, _pat(w)) for kind, ws in ORDERED.items() for w in ws] + \
        [(kind, w, _pat(w)) for kind, ws in THINGS for w in ws]
OLD = re.compile(r"\bBCE?\b|\(\d{3,4}–(1[0-8]\d\d|\d{3})\)")


def first_kind(text, kinds=None):
    """The kind of the word that comes first in the text (the longest, if two start together)."""
    best = None
    for kind, w, pat in WORDS:
        if kinds and kind not in kinds:
            continue
        m = pat.search(text)
        if m and (best is None or (m.start(), -len(w)) < (best[0], -best[1])):
            best = (m.start(), len(w), kind)
    return best[2] if best else None


def kind_of(qid, desc, titles, cls=None):
    """titles: {lang: title}; cls: Wikidata class labels by property (classes.py). Returns one of KINDS."""
    if qid in FIXED:
        return FIXED[qid]
    raw = (desc or "").strip()
    d = raw.lower()
    if d.startswith("wikimedia disambiguation") or d.startswith("wikimedia category"):
        return "other"
    en = (titles or {}).get("en", "").replace("_", " ").lower()
    if d.startswith("wikimedia list") or (not d and en.startswith("list of")):
        return first_kind(en) or "culture"
    if d:
        if OLD.search(raw):                       # BCE, or died before 1900: history
            return "culture"
        k = first_kind(d)
        if k:
            return k
    k = kind_from_classes(cls)
    if k:
        return k
    if en:
        for kind, pat in TITLE_HINTS:
            if re.search(pat, en):
                return kind
    return "other"


def kind_from_classes(cls):
    """V3: Wikidata's own classes (classes.py), as English labels by property:
    sport played (P641) is sport; a position held (P39) is news and politics;
    then the same rules as the description, over the occupations (P106), what
    it is an instance of (P31) and its genre (P136), in that order."""
    if not cls:
        return None
    if cls.get("P641"):
        return "sport"
    for p in ("P106", "P31", "P136"):
        for label in cls.get(p, []):
            k = first_kind((label or "").lower())
            if k:
                return k
    if cls.get("P39"):
        return "news"
    return None


# The globe and the strip draw six kinds and "other": places join books,
# history and ideas (each is under 5% of the year's views on its own).
GROUPS = ["screen", "music", "news", "web", "sport", "culture", "other"]
GROUP_NAMES = {
    "screen": "Film & TV", "music": "Music", "news": "News & politics", "web": "Tech & science",
    "sport": "Sport", "culture": "Places, history & ideas", "other": "Other or not sorted",
}


def group_of(kind):
    return {"places": "culture"}.get(kind, kind)
