"""Thought Balloons: topics about a crime's victims, kept on the globe but never in the top 5.

A page about a murder or a kidnapping is read a lot when a trial, a film or an
anniversary brings it back. Its balloon stays where it is, at its true size.
It is never one of the day's five picks: those are named on the globe, and
that would make a victim, often a private person or a child, the headline of
the day.

Two tests, on a topic's English name, its English title and its title in its
most-read language:

  RULE    the name says so: "Murder of ...", "Assassination of ...", "... murders",
          "... kidnapping", and the Japanese case names built from the words
          for murder, stabbing, confinement or kidnapping.
  LISTED  names that don't say so, by Wikidata id only: a few people known for
          having been a victim, a mass shooting, and cases over one person's
          death. Checked by hand on January 1, 2027 among every topic in a top
          5 in the year shown, and among those that took the empty places.

Not covered, on purpose: wars, attacks on a country and their anniversaries,
disasters and accidents, people known for what they did, and public figures who
were killed and are read about for their own work or office.

In the Words views, a word is left out of the five on a day when at least a
third of its reads that day come from titles of these topics, as the pages were
titled that day.
"""
import re

START = re.compile(r"^(murders?|killings?|assassination|kidnapping|abduction|disappearance|rape|stabbing|shooting|lynching) of ", re.I)
END = re.compile(r" (murders?|kidnapping|abduction|murder case|kidnapping case|child murders|family murders?)$", re.I)
JA = re.compile("(殺人|殺害|刺殺|殺傷|誘拐|監禁)[^ ]{0,6}事件")

LISTED = {"Q473862", "Q17211220", "Q11522608", "Q11391575", "Q13462978", "Q78473599", "Q6388114", "Q62079208",
          "Q235922", "Q11522435"}
# The rule matches these names, but they are military operations or general subjects.
KEEP = {"Q19085", "Q65074171", "Q11343419", "Q1971354"}

WORD_SHARE = 1 / 3


def is_victim_topic(qid, *names):
    if qid in KEEP:
        return False
    return qid in LISTED or any(n and (START.search(n) or END.search(n) or JA.search(n)) for n in names)
