"""Which topics and words count as adult content in Thought Balloons.

Joel, Dec 23, 2026: hide adult sites by default, with a toggle to show them.
The page hides everything flagged here unless the reader turns on "Show adult
content". This is the one list: change it here and rebuild.

A topic is adult if any of these hold:
  - its Wikidata id is in QIDS (reviewed by hand from the year's most-read topics);
  - one of its Wikipedia titles is an adult site's name (SITES);
  - its Wikidata description names porn or an adult performer (DESC).
Keyword matching on titles alone was tried and dropped: it hid Jeffrey Epstein,
the Vin Diesel film "XXX", a Kendrick Lamar song and a beer.
"""
import re

# Reviewed by hand: porn sites, explicit sexual acts and the sexual-anatomy pages
# that top the charts. Encyclopedia articles, but not what a classroom expects.
QIDS = {
    "Q481": ".xxx",
    "Q291": "Porn",
    "Q185": "Pornography",
    "Q936394": "Pornhub",
    "Q16617922": "XHamster",
    "Q57013596": "XNXX",
    "Q833304": "Creampie (sexual act)",
    "Q14820885": "Ejaculation",
    "Q133993": "Erect penis",
    "Q8124": "Human penis",
    "Q1361392": "Erotic photography",
}

SITES = re.compile(
    r"^(xhamster|xnxx|xvideos|pornhub|redtube|youporn|spankbang|stripchat|chaturbate|"
    r"onlyfans|brazzers|eporner|nhentai|hentai|rule 34|porn|porno|pornography|"
    r"pornografía|pornografia|pornographie|pornografie|порнография)$", re.I)

DESC = re.compile(
    r"pornograph|\bAV (idol|actress)|adult (film|video|website|entertainment|model)|"
    r"erotic (actress|actor|model|film)|sex (act|position|toy)|sexual (act|practice|slang)", re.I)

# Words view: a word balloon is hidden if it is one of these.
WORDS = {
    "porn", "porno", "pornhub", "pornography", "xxx", "xhamster", "xnxx", "xvideos",
    "redtube", "youporn", "spankbang", "stripchat", "chaturbate", "onlyfans", "brazzers",
    "eporner", "hentai", "nhentai", "sex", "sexy", "sexual", "nude", "naked", "nudity",
    "penis", "vagina", "ejaculation", "creampie", "erotic", "erotica", "milf", "anal",
    "orgasm", "masturbation", "blowjob", "fetish", "bdsm",
    # Dec 23, from Quality's review (real articles, read most around Aug 17):
    "ejaculate", "erect", "erection", "bukkake", "fisting", "bondage", "poon",
    "motherfucker", "penisgrootte",
    "sexo", "sesso", "sexe", "seks", "секс", "порно", "pornografía", "pornografia",
}


def _clean(title):
    # Brackets stay: "Porno (2019 film)" and "Porno (novel)" are not adult sites.
    return title.replace("_", " ").strip()


# Hand-reviewed topics never hidden although a rule below would match them:
# what the world reads about them is not adult content.
NOT_ADULT = {
    "Q970830": "Luka Magnotta: a murder case; his description also says 'pornographic actor' (checked Dec 23)",
}


def topic_is_adult(qid, titles, desc):
    """titles: {lang: Wikipedia title}; desc: Wikidata description in English ('' if none)."""
    if qid in NOT_ADULT:
        return False
    if qid in QIDS:
        return True
    if any(SITES.match(_clean(t)) for t in titles.values()):
        return True
    return bool(desc and DESC.search(desc))


def word_is_adult(word):
    return word.lower() in WORDS
