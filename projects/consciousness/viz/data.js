// The argument map (argument-map-1), from consciousness/data/map.json in joelisjoel/joelisjoel.
window.MAP={
"format": "argument-map-1",
"as_of": "2026-12-30",
"questions": [
{
"id": "q-machine",
"text": "Can a machine be conscious?",
"under": []
},
{
"id": "q-now",
"text": "Are today's AI systems conscious?",
"under": [
"q-machine"
]
},
{
"id": "q-know",
"text": "How could we tell?",
"under": [
"q-machine"
]
},
{
"id": "q-patient",
"text": "Could an AI matter morally for its own sake?",
"under": [
"q-machine"
]
},
{
"id": "q-rights",
"text": "Should any AI have rights or protections?",
"under": [
"q-patient"
]
}
],
"definitions": [
{
"id": "d-phenomenal",
"term": "Phenomenal consciousness",
"meaning": "There is something it is like, from the inside, to be in the state.",
"source": "nagel1974",
"not_the_same_as": [
"d-access"
]
},
{
"id": "d-access",
"term": "Access consciousness",
"meaning": "A state's content is available for reasoning and for guiding speech and action.",
"source": "block1995",
"not_the_same_as": [
"d-phenomenal"
]
},
{
"id": "d-sentience-broad",
"term": "Sentience (broad)",
"meaning": "The capacity for any subjective experience at all.",
"source": "browning2022",
"not_the_same_as": [
"d-sentience-narrow"
]
},
{
"id": "d-sentience-narrow",
"term": "Sentience (narrow)",
"meaning": "The capacity for experience that feels good or bad to the one having it.",
"source": "birch2024",
"not_the_same_as": [
"d-sentience-broad"
]
},
{
"id": "d-hard",
"term": "The hard problem",
"meaning": "Explaining why there is experience at all, over and above explaining what a mind does.",
"source": "chalmers1995",
"not_the_same_as": []
},
{
"id": "d-functional",
"term": "Functional organization",
"meaning": "The pattern of causes and effects among a system's parts, whatever the parts are made of.",
"source": "chalmers1995b",
"not_the_same_as": []
},
{
"id": "d-indicator",
"term": "Indicator property",
"meaning": "A feature, drawn from a scientific theory of consciousness, that can be looked for in an AI system.",
"source": "butlin2023",
"not_the_same_as": []
}
],
"claims": [
{
"id": "c-computation",
"text": "Running the right computation is enough for consciousness.",
"answers": {
"q-machine": "yes"
},
"needs": [
"d-phenomenal",
"d-functional"
],
"rests_on": [
"c-substrate"
]
},
{
"id": "c-substrate",
"text": "What a mind is made of doesn't matter, only how it is organized.",
"answers": {
"q-machine": "yes"
},
"needs": [
"d-functional"
],
"rests_on": []
},
{
"id": "c-syntax",
"text": "Following a program is not enough for understanding.",
"answers": {
"q-machine": "no"
},
"needs": [],
"rests_on": []
},
{
"id": "c-biology",
"text": "Consciousness depends on being a living thing.",
"answers": {
"q-machine": "no"
},
"needs": [
"d-phenomenal"
],
"rests_on": []
},
{
"id": "c-structure",
"text": "Consciousness depends on physical cause and effect in the hardware, not on the software.",
"answers": {
"q-machine": "bears"
},
"needs": [
"d-phenomenal"
],
"rests_on": []
},
{
"id": "c-now-no",
"text": "Today's AI systems are probably not conscious.",
"answers": {
"q-now": "no"
},
"needs": [
"d-phenomenal",
"d-indicator"
],
"rests_on": []
},
{
"id": "c-near",
"text": "Some AI systems could be conscious in the near future.",
"answers": {
"q-machine": "yes"
},
"needs": [
"d-phenomenal"
],
"rests_on": []
},
{
"id": "c-behaviour",
"text": "How a machine behaves can be good enough evidence of its mind or its moral status.",
"answers": {
"q-know": "yes"
},
"needs": [],
"rests_on": []
},
{
"id": "c-inside",
"text": "We have to look at how a system works inside, not only at what it does.",
"answers": {
"q-know": "bears"
},
"needs": [
"d-indicator"
],
"rests_on": []
},
{
"id": "c-suffer",
"text": "Being able to suffer is enough to matter morally.",
"answers": {
"q-patient": "bears"
},
"needs": [
"d-sentience-narrow"
],
"rests_on": []
},
{
"id": "c-same",
"text": "An AI that differs from us in no relevant way deserves the same moral consideration.",
"answers": {
"q-patient": "yes"
},
"needs": [],
"rests_on": []
},
{
"id": "c-precaution",
"text": "We should take precautions while we are still unsure.",
"answers": {
"q-rights": "yes"
},
"needs": [
"d-sentience-narrow"
],
"rests_on": [
"c-suffer"
]
},
{
"id": "c-ban",
"text": "We should not build AI that might suffer.",
"answers": {
"q-rights": "bears"
},
"needs": [
"d-sentience-narrow"
],
"rests_on": [
"c-suffer"
]
},
{
"id": "c-no-person",
"text": "Robots should not be treated as persons, legally or morally.",
"answers": {
"q-rights": "no"
},
"needs": [],
"rests_on": []
}
],
"arguments": [
{
"id": "a-language-test",
"name": "The language test",
"authors": [
"descartes"
],
"year": 1637,
"source": "descartes1637",
"gist": "A machine could not answer fittingly whatever is said to it, as even the dullest person can. That shows it lacks reason.",
"supports": [],
"attacks": [],
"replies_to": []
},
{
"id": "a-suffer",
"name": "Can they suffer?",
"authors": [
"bentham"
],
"year": 1789,
"source": "kniess2018",
"gist": "What matters about animals is not whether they can reason or talk, but whether they can suffer.",
"supports": [
"c-suffer"
],
"attacks": [],
"replies_to": []
},
{
"id": "a-other-minds",
"name": "The other-minds reply",
"authors": [
"turing"
],
"year": 1950,
"source": "turing1950",
"gist": "We never see inside anyone else's mind. By polite convention we take people to think, so a machine that does as well in conversation should be treated the same way.",
"supports": [
"c-behaviour"
],
"attacks": [],
"replies_to": []
},
{
"id": "a-many-bodies",
"name": "Many bodies, one pain",
"authors": [
"putnam"
],
"year": 1967,
"source": "sep-mr",
"gist": "Very different creatures seem able to feel pain, so pain is not one particular brain state.",
"supports": [
"c-substrate"
],
"attacks": [],
"replies_to": []
},
{
"id": "a-china-brain",
"name": "The China brain",
"authors": [
"block"
],
"year": 1978,
"source": "block1978",
"gist": "Link a billion people by radio so they copy the workings of one mind. It is hard to believe the whole crowd has experiences.",
"supports": [],
"attacks": [
"c-computation",
"c-substrate"
],
"replies_to": []
},
{
"id": "a-room",
"name": "The Chinese Room",
"authors": [
"searle"
],
"year": 1980,
"source": "searle1980",
"gist": "A person who follows rules for Chinese symbols can pass for a speaker without understanding a word. So running the program isn't understanding.",
"supports": [
"c-syntax"
],
"attacks": [
"c-computation",
"c-behaviour"
],
"replies_to": []
},
{
"id": "a-systems",
"name": "The systems reply",
"authors": [],
"year": 1980,
"source": "sep-room",
"gist": "The person is only one part. The whole system may understand Chinese.",
"supports": [],
"attacks": [
"c-syntax"
],
"replies_to": [
"a-room"
]
},
{
"id": "a-systems-answer",
"name": "Searle on the systems reply",
"authors": [
"searle"
],
"year": 1980,
"source": "searle1980",
"gist": "If any system that processes information counts, then minds are everywhere, even in a stomach.",
"supports": [
"c-syntax"
],
"attacks": [],
"replies_to": [
"a-systems"
]
},
{
"id": "a-robot",
"name": "The robot reply",
"authors": [],
"year": 1980,
"source": "sep-room",
"gist": "Put the computer in a robot with cameras and motors, and its symbols would connect to the world.",
"supports": [],
"attacks": [
"c-syntax"
],
"replies_to": [
"a-room"
]
},
{
"id": "a-robot-answer",
"name": "Searle on the robot reply",
"authors": [
"searle"
],
"year": 1980,
"source": "searle1980",
"gist": "Camera input is just more symbols. And the reply quietly admits that symbols alone aren't enough.",
"supports": [
"c-syntax"
],
"attacks": [],
"replies_to": [
"a-robot"
]
},
{
"id": "a-fading",
"name": "Fading qualia",
"authors": [
"chalmers"
],
"year": 1995,
"source": "chalmers1995b",
"gist": "Swap neurons one at a time for chips that do the same job. It is implausible that experience would fade or vanish along the way.",
"supports": [
"c-substrate"
],
"attacks": [],
"replies_to": [
"a-china-brain"
]
},
{
"id": "a-iit",
"name": "Integrated information",
"authors": [
"tononi",
"koch"
],
"year": 2015,
"source": "tononi2015",
"gist": "On this theory a digital computer would experience next to nothing, even while faithfully simulating a human brain.",
"supports": [
"c-structure"
],
"attacks": [
"c-computation",
"c-behaviour"
],
"replies_to": []
},
{
"id": "a-slaves",
"name": "Robots should be slaves",
"authors": [
"bryson"
],
"year": 2010,
"source": "bryson2010",
"gist": "Robots are owned tools. Calling them persons, or giving them responsibility, distracts from human well-being.",
"supports": [
"c-no-person"
],
"attacks": [],
"replies_to": []
},
{
"id": "a-no-difference",
"name": "No relevant difference",
"authors": [
"schwitzgebel",
"garza"
],
"year": 2015,
"source": "schwitzgebel2015",
"gist": "Unequal moral treatment needs a relevant difference. Some possible AIs would have none.",
"supports": [
"c-same"
],
"attacks": [],
"replies_to": []
},
{
"id": "a-equivalence",
"name": "Ethical behaviourism",
"authors": [
"danaher"
],
"year": 2020,
"source": "danaher2020",
"gist": "A robot that behaves roughly like a being we already grant moral status can deserve that status too.",
"supports": [
"c-behaviour"
],
"attacks": [
"c-no-person"
],
"replies_to": []
},
{
"id": "a-more-evidence",
"name": "More than behaviour",
"authors": [
"smids"
],
"year": 2020,
"source": "smids2020",
"gist": "Behaviour is one kind of evidence. A theory that shuts out every other kind is a poor guide.",
"supports": [],
"attacks": [
"c-behaviour"
],
"replies_to": [
"a-equivalence"
]
},
{
"id": "a-moratorium",
"name": "A pause until 2050",
"authors": [
"metzinger"
],
"year": 2021,
"source": "metzinger2021",
"gist": "Creating machine experience risks creating suffering on a huge scale, so work that aims at it should stop until 2050.",
"supports": [
"c-ban"
],
"attacks": [],
"replies_to": []
},
{
"id": "a-indicators",
"name": "The indicator checklist",
"authors": [
"butlin",
"long",
"bengio",
"birch",
"schwitzgebel"
],
"year": 2023,
"source": "butlin2023",
"gist": "Check AI systems against what the leading theories say consciousness needs. The authors conclude that no current system looks conscious, but see no obvious technical barrier to building one that has these features.",
"supports": [
"c-now-no",
"c-near",
"c-inside"
],
"attacks": [],
"replies_to": []
},
{
"id": "a-llm",
"name": "Could a language model be conscious?",
"authors": [
"chalmers"
],
"year": 2023,
"source": "chalmers2023",
"gist": "Current models lack recurrent processing, a global workspace and unified agency. Their successors may not.",
"supports": [
"c-now-no",
"c-near"
],
"attacks": [],
"replies_to": []
},
{
"id": "a-agents",
"name": "Language agents and the workspace",
"authors": [
"goldstein",
"kirk-giannini"
],
"year": 2024,
"source": "goldstein2024",
"gist": "If global workspace theory is right, language agents might easily be made conscious, if they are not already.",
"supports": [
"c-near"
],
"attacks": [
"c-now-no"
],
"replies_to": []
},
{
"id": "a-gaming",
"name": "The gaming problem",
"authors": [
"birch"
],
"year": 2024,
"source": "birch2024",
"gist": "An AI trained on human writing can show the signs of sentience without having it. Look for deeper markers in how it computes.",
"supports": [
"c-inside"
],
"attacks": [
"c-behaviour"
],
"replies_to": []
},
{
"id": "a-framework",
"name": "Sentience candidates",
"authors": [
"birch"
],
"year": 2024,
"source": "birch2024",
"gist": "If there is a serious case that a system can suffer, ignoring that risk is reckless. Weigh precautions in proportion.",
"supports": [
"c-precaution"
],
"attacks": [],
"replies_to": []
},
{
"id": "a-welfare",
"name": "Taking AI welfare seriously",
"authors": [
"long",
"sebo",
"birch",
"chalmers"
],
"year": 2024,
"source": "long2024",
"gist": "There is a realistic possibility of conscious or strongly agentic AI soon, so companies should start preparing now.",
"supports": [
"c-near",
"c-precaution"
],
"attacks": [],
"replies_to": []
},
{
"id": "a-life",
"name": "Life, not just computing",
"authors": [
"seth"
],
"year": 2025,
"source": "seth2025",
"gist": "We have assumed that computing is enough. Consciousness may depend instead on our nature as living organisms.",
"supports": [
"c-biology"
],
"attacks": [
"c-computation"
],
"replies_to": []
}
],
"positions": [
{
"person": "butlin",
"claim": "c-computation",
"stance": "working-assumption",
"note": "Adopted to make progress, not argued for.",
"source": "butlin2023"
},
{
"person": "long",
"claim": "c-computation",
"stance": "working-assumption",
"note": "Adopted to make progress, not argued for.",
"source": "butlin2023"
},
{
"person": "seth",
"claim": "c-near",
"stance": "leans-against",
"note": "Unlikely on the current path; more plausible as AI becomes more brain-like or life-like.",
"source": "seth2025"
},
{
"person": "singer",
"claim": "c-suffer",
"stance": "for",
"note": "If a being suffers, that suffering has to count.",
"source": "singer-guide"
}
],
"opinion": [
{
"kind": "public-poll",
"about": "c-now-no",
"measure": "U.S. adults who say some AI systems are sentient now",
"value": "about 20%",
"year": 2023,
"n": null,
"source": "anthis2024",
"note": "Pushes against the claim"
},
{
"kind": "public-poll",
"about": "q-rights",
"measure": "U.S. adults who support legal rights for sentient AI",
"value": "38%",
"year": 2023,
"n": null,
"source": "anthis2024",
"note": ""
},
{
"kind": "public-poll",
"about": "c-ban",
"measure": "U.S. adults who support banning sentient AI",
"value": "69%",
"year": 2023,
"n": null,
"source": "anthis2024",
"note": ""
},
{
"kind": "public-poll",
"about": "c-now-no",
"measure": "People in a U.S. sample who gave ChatGPT some degree of consciousness",
"value": "67%",
"year": 2024,
"n": 300,
"source": "colombatto2024",
"note": "Pushes against the claim. A small sample"
},
{
"kind": "expert-survey",
"about": "q-machine",
"measure": "Median chance that digital minds are possible in principle",
"value": "90%",
"year": 2025,
"n": 67,
"source": "caviola2025",
"note": "The authors warn that the panel may lean toward people who take the idea seriously"
},
{
"kind": "expert-survey",
"about": "c-near",
"measure": "Median chance that digital minds exist by 2030",
"value": "20%",
"year": 2025,
"n": 67,
"source": "caviola2025",
"note": ""
}
],
"votes": [],
"people": {
"descartes": "René Descartes",
"bentham": "Jeremy Bentham",
"turing": "Alan Turing",
"putnam": "Hilary Putnam",
"block": "Ned Block",
"searle": "John Searle",
"chalmers": "David Chalmers",
"tononi": "Giulio Tononi",
"koch": "Christof Koch",
"bryson": "Joanna Bryson",
"schwitzgebel": "Eric Schwitzgebel",
"garza": "Mara Garza",
"danaher": "John Danaher",
"smids": "Jilles Smids",
"metzinger": "Thomas Metzinger",
"butlin": "Patrick Butlin",
"long": "Robert Long",
"bengio": "Yoshua Bengio",
"birch": "Jonathan Birch",
"goldstein": "Simon Goldstein",
"sebo": "Jeff Sebo",
"seth": "Anil Seth",
"singer": "Peter Singer",
"kirk-giannini": "Cameron Domenico Kirk-Giannini"
},
"sources": {
"descartes1637": {
"cite": "Descartes, Discourse on the Method, Part Five (1637)",
"url": "https://sites.pitt.edu/~gmas/1800/DESCARTE.htm",
"checked": "excerpt"
},
"kniess2018": {
"cite": "Bentham, Introduction to the Principles of Morals and Legislation (1789), as discussed by Kniess",
"url": "https://1000wordphilosophy.com/2022/03/18/bentham-on-animals/",
"checked": "excerpt"
},
"singer-guide": {
"cite": "Singer, Animal Liberation (1975), study guide",
"url": "https://utilitarianism.net/peter-singer-animal-liberation/",
"checked": "excerpt"
},
"turing1950": {
"cite": "Turing, Computing Machinery and Intelligence, Mind 59 (1950)",
"url": "https://www.cs.princeton.edu/courses/archive/fall13/cos402/readings/turing.pdf",
"checked": "excerpt"
},
"sep-mr": {
"cite": "Stanford Encyclopedia of Philosophy, Multiple Realizability, on Putnam (1967)",
"url": "https://plato.stanford.edu/entries/multiple-realizability/",
"checked": "excerpt"
},
"nagel1974": {
"cite": "Nagel, What Is It Like to Be a Bat?, Philosophical Review (1974)",
"url": "https://en.wikipedia.org/wiki/What_Is_It_Like_to_Be_a_Bat%3F",
"checked": "excerpt"
},
"block1978": {
"cite": "Block, Troubles with Functionalism, Minnesota Studies in the Philosophy of Science 9 (1978)",
"url": "https://rintintin.colorado.edu/~vancecd/phil201/Block.pdf",
"checked": "excerpt"
},
"searle1980": {
"cite": "Searle, Minds, Brains, and Programs, Behavioral and Brain Sciences 3 (1980)",
"url": "https://zoo.cs.yale.edu/classes/cs458/lectures/minds-brains-and-programs.pdf",
"checked": "excerpt"
},
"sep-room": {
"cite": "Stanford Encyclopedia of Philosophy, The Chinese Room Argument",
"url": "https://plato.stanford.edu/entries/chinese-room/",
"checked": "excerpt"
},
"block1995": {
"cite": "Block, On a Confusion about a Function of Consciousness, Behavioral and Brain Sciences 18 (1995)",
"url": "https://web-archive.southampton.ac.uk/cogprints.org/231/1/199712004.html",
"checked": "excerpt"
},
"chalmers1995": {
"cite": "Chalmers, Facing Up to the Problem of Consciousness, Journal of Consciousness Studies (1995)",
"url": "https://personal.lse.ac.uk/robert49/teaching/ph103/pdf/chalmers1995.pdf",
"checked": "excerpt"
},
"chalmers1995b": {
"cite": "Chalmers, Absent Qualia, Fading Qualia, Dancing Qualia, in Conscious Experience (1995)",
"url": "https://consc.net/papers/qualia.html",
"checked": "excerpt"
},
"bryson2010": {
"cite": "Bryson, Robots Should Be Slaves, in Close Engagements with Artificial Companions (2010)",
"url": "https://researchportal.bath.ac.uk/en/publications/robots-should-be-slaves/",
"checked": "excerpt"
},
"tononi2015": {
"cite": "Tononi and Koch, Consciousness: Here, There and Everywhere?, Phil. Trans. R. Soc. B 370 (2015)",
"url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC4387509",
"checked": "excerpt"
},
"schwitzgebel2015": {
"cite": "Schwitzgebel and Garza, A Defense of the Rights of Artificial Intelligences, Midwest Studies in Philosophy 39 (2015)",
"url": "https://faculty.ucr.edu/~eschwitz/SchwitzPapers/AIRights-150915.htm",
"checked": "excerpt"
},
"danaher2020": {
"cite": "Danaher, Welcoming Robots into the Moral Circle, Science and Engineering Ethics 26 (2020)",
"url": "https://philarchive.org/archive/DANWRI",
"checked": "excerpt"
},
"smids2020": {
"cite": "Smids, Danaher's Ethical Behaviourism, Science and Engineering Ethics (2020)",
"url": "https://link.springer.com/10.1007/s11948-020-00230-4",
"checked": "excerpt"
},
"metzinger2021": {
"cite": "Metzinger, Artificial Suffering, Journal of Artificial Intelligence and Consciousness (2021)",
"url": "https://philarchive.org/archive/METASA-4",
"checked": "excerpt"
},
"browning2022": {
"cite": "Browning and Birch, Animal Sentience, Philosophy Compass (2022)",
"url": "https://eprints.soton.ac.uk/475389/1/Philosophy_Compass_2022_Browning_Animal_sentience.pdf",
"checked": "excerpt"
},
"birch2024": {
"cite": "Birch, The Edge of Sentience, Oxford University Press (2024)",
"url": "https://library.oapen.org/handle/20.500.12657/93755",
"checked": "excerpt"
},
"seth2025": {
"cite": "Seth, Conscious Artificial Intelligence and Biological Naturalism, Behavioral and Brain Sciences (2025)",
"url": "https://sussex.figshare.com/articles/journal_contribution/Conscious_artificial_intelligence_and_biological_naturalism/28649519",
"checked": "excerpt"
},
"colombatto2024": {
"cite": "Colombatto and Fleming, Neuroscience of Consciousness (2024)",
"url": "https://pmc.ncbi.nlm.nih.gov/articles/PMC11008499",
"checked": "excerpt"
},
"butlin2023": {
"cite": "Butlin, Long and 17 others, Consciousness in Artificial Intelligence (2023)",
"url": "https://arxiv.org/abs/2308.08708",
"checked": "abstract"
},
"chalmers2023": {
"cite": "Chalmers, Could a Large Language Model Be Conscious? (2023)",
"url": "https://arxiv.org/abs/2303.07103",
"checked": "abstract"
},
"goldstein2024": {
"cite": "Goldstein and Kirk-Giannini, A Case for AI Consciousness (2024)",
"url": "https://arxiv.org/abs/2410.11407",
"checked": "abstract"
},
"long2024": {
"cite": "Long, Sebo and 8 others, Taking AI Welfare Seriously (2024)",
"url": "https://arxiv.org/abs/2411.00986",
"checked": "abstract"
},
"anthis2024": {
"cite": "Anthis and others, Perceptions of Sentient AI and Other Digital Minds, AIMS survey (2024)",
"url": "https://arxiv.org/abs/2407.08867",
"checked": "abstract"
},
"caviola2025": {
"cite": "Caviola and Saad, Futures with Digital Minds: Expert Forecasts in 2025 (2025)",
"url": "https://arxiv.org/abs/2508.00536",
"checked": "abstract"
}
}
};
