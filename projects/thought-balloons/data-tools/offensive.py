"""Thought Balloons V2: words and names that never go on the globe.

A vandal moved two English Wikipedia articles (the Tim Curry and Peter Cullen
pages, the week both men died) to a title made of a racial slur and a
misspelling of Hitler, so on Aug 28, 2026 those two words were among the most
read words of the day (718,000 views each; V1's words view shows them). A few
real titles carry the same slur. Hiding them is not about taste: the words
balloons show a word with no context, and this one would be shown to everyone.

The patterns are written so the slur isn't spelled out here. A topic is left out
only when the name the globe would show matches; a topic whose name is fine
(Tim Curry) stays, with its views.
"""
import re

PATTERNS = [
    r"n[i1!|íìïî]+gg+(?:a|ah|as|az|er|ers|uh|ur|s)?",   # the slur and its spellings
    r"hiti[eé]r",                                       # the vandal's spelling, only from that title
]
_WORD = re.compile(r"^(?:%s)$" % "|".join(PATTERNS), re.I)
_ANY = re.compile(r"(?:^|[^a-z])(?:%s)(?:[^a-z]|$)" % "|".join(PATTERNS), re.I)


def word_is_offensive(word):
    return bool(_WORD.match(word or ""))


def name_is_offensive(name):
    return bool(_ANY.search((name or "").replace("_", " ")))
