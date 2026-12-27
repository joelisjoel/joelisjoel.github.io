"""Thought Balloons: words, names and page titles that never go on the globe.

A word balloon shows a word with no context, so what it spells is shown to
everyone. Three kinds of thing are taken out (by scrub.py, after every build):

1. Slurs, as words or inside a shown topic name. Some come from real titles
   (an article about a slur, a 1984 remark, a 1944 photo caption); the rule
   is the same, because the balloon doesn't carry the context. The patterns
   are written so the slurs aren't spelled out here, and they're matched after
   accents are folded (a vandal used accents to get past them).
2. Page titles a vandal gave to real articles (VANDAL_TITLES). Every word of
   such a title is dropped from the Words views on its day, not only the
   slurs: these titles name private people and ask readers to harass them, or
   spell out an obscene or Nazi message, and on their days their words were
   45 to 100% vandal views (most over 90%). The titles are listed by date,
   Wikidata item, language and the SHA-256 of the title as that day's data
   names it, so they aren't repeated here. vandal.py reads each title from
   the cache, checks its hash and gives scrub.py the words to drop, by day;
   no list of those words is kept.
3. Topic balloons whose shown name matches rule 1. A topic whose name is fine
   (Tim Curry, whose article a vandal moved) stays, with its views: topics are
   named from Wikidata, never from the moved title.

What isn't a slur stays: "nazi" and "hitler" spelled right are real reading
(concentration camp articles, Apr 20); "dyke" is a surname and part of real
titles; "gypsy" is from Gypsy Rose Blanchard. Adult words are a different
list, hidden behind the switch: adult.py.
"""
import re
import unicodedata

PATTERNS = [
    r"n[i1!|]+gg+(?:a|ah|as|az|er|ers|uh|ur|s)?",   # anti-Black slur and its spellings
    r"hitier",                                       # the vandal's spelling of Hitler, only from vandal titles
    r"hymie\w*",                                     # antisemitic slur (a 1984 remark)
    r"wops?",                                        # anti-Italian slur (and the article about it)
    r"japs?",                                        # anti-Japanese slur (a 1944 LIFE photo caption)
]
_WORD = re.compile(r"^(?:%s)$" % "|".join(PATTERNS), re.I)
_ANY = re.compile(r"(?:^|[^a-z])(?:%s)(?:[^a-z]|$)" % "|".join(PATTERNS), re.I)

# (day, Wikidata item, language, SHA-256 of the title, why)
VANDAL_TITLES = [
    ("2026-08-14", "Q113244935", "en", "e3524418c4dc98abebb91064b797fe2c15306586749a2f074fe133bd97e4ff26",
     "asks readers to harass a named private person, with his town"),
    ("2026-08-14", "Q21621066", "en", "ea73abd379f4beb6adbbb5f8e135b4fd6697a2349a2c02e6714323fafd070ff2",
     "the same title on a second article"),
    ("2026-08-27", "Q123740702", "en", "24739a6ddfd1084a201f2125aff9fd5d2af51861d5cb672727dc6a59843c16c9",
     "asks readers to harass a named private person at their employer; obscene, accents to disguise it"),
    ("2026-08-28", "Q52392", "en", "d71278411b5ecf32df09dd4bab82cdf3a2b8174bed9dfabb7ad6db49b623e523",
     "racial slur and praise of Hitler, falsely signed with a real person's name"),
    ("2026-08-28", "Q910625", "en", "37a8ae7c54bf1121f13ce9216aec8f5dd0e6fd507f49d4f4681ea36b43a79715",
     "the same title on a second article"),
    ("2026-09-06", "Q262699", "en", "4af75215005c4f0af83a5464a23c5b37ded68f0736ae271d9a721b867dd2dd80",
     "Nazi salute and praise of Hitler, accents to disguise it, falsely signed with a real person's name"),
]


def fold(text):
    """Lower case with accents removed: 'Ĥïtíér' and 'hitier' match alike."""
    text = unicodedata.normalize("NFKD", text or "")
    return "".join(c for c in text if not unicodedata.combining(c)).lower()


def word_is_offensive(word):
    return bool(_WORD.match(fold(word)))


def name_is_offensive(name):
    return bool(_ANY.search(fold(name).replace("_", " ")))
