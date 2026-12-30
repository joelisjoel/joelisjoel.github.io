#!/usr/bin/env node
// build: the Tree of Knowledge's data, from the wikivitals corpus
// (Wikipedia's Vital Articles, level 5, April 2022).
//
//   root -> domain (11) -> group -> topic (251) -> concept -> concept ...
//
// Every level is something the data says. The first four are Wikipedia's
// own headings. Below a topic, a twig is a real link: a concept hangs from
// the better-linked concept in its topic that it shares a link with and is
// most like, or from the topic itself when it has none. Nothing is bundled
// to a size and nothing is random, so the picture stays faithful to the
// data (the house viz rule). What each mark shows: ../README.md.
//
// Which 10,000 of the 48,512: each branch gets a share of the 10,000 places
// by its size to the power 0.75, so small fields stay visible beside big
// ones, and each topic fills its share with its most linked-to articles.
// So the tree is not "the 10,000 most-linked articles on Wikipedia".
//
// Positions are worked out here, once, and written into the data, so the
// tree is the same on every visit and every device.
//
//   node build.mjs --source <corpus.jsonl> --out ../viz/data
//
// Corpus (JSON Lines, 99 MB, not in this repo):
//   https://github.com/ToineSayan/wikivitals-lvl5-04-2022
//   dataset/wikivitals-lvl5-04-2022.json
// Text is CC BY-SA, by Wikipedia's contributors. No dependencies; two runs
// over the same corpus write the same bytes.

import { createReadStream } from 'node:fs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { createInterface } from 'node:readline';
import path from 'node:path';

// --- CLI ---------------------------------------------------------------
const args = {};
for (let i = 2; i < process.argv.length; i += 2) {
    args[process.argv[i].replace(/^--/, '')] = process.argv[i + 1];
}
const SOURCE = args.source;
const OUT_DIR = args.out ?? '../viz/data';
const LIMIT = Number(args.limit ?? 10000);
if (!SOURCE) {
    console.error('usage: build.mjs --source <corpus.json> [--out dir] [--limit 10000]');
    process.exit(2);
}

// --- Tunables (every one of these is a visual/editorial decision) ------
const QUOTA_EXPONENT = 0.75;    // <1 favours small branches; 1 = strictly proportional
const RELATED_PER_NODE = 6;     // nearest wikilinks kept per concept
const BRIDGES_PER_NODE = 4;     // wikilinks that leave the concept's domain
const BLURB_CHARS = 150;

// The order the boughs come off the trunk. Not alphabetical: an
// intellectual progression, so neighbouring boughs are neighbouring
// subjects (formal -> natural -> living -> daily -> made -> collective ->
// individual -> time -> place -> meaning -> expression, and back to form).
// The renderer's palette is indexed by this order, and its adjacent-pair
// colour separation is validated against it.
const DOMAIN_RING = [
    'Mathematics', 'Physical sciences', 'Biological and health sciences',
    'Everyday life', 'Technology', 'Society and social sciences', 'People',
    'History', 'Geography', 'Philosophy and religion', 'Arts',
];

// Layout constants by node kind: root, domain, group. Layout only.
const ASPECT = [1.5, 1.3, 1.15];       // branch length / ring radius
const RISE = [0.0, 0.14, 0.24, 0.32];  // how far each new branch turns back up
const SLACK = [1.0, 0.94, 0.9];        // packing of children round the ring
const UMBEL = 1.35;                    // a topic's crown radius = UMBEL * sqrt(its concepts)
const TARGET_HEIGHT = 100;      // normalized world height of the finished tree

const KIND = { root: 0, domain: 1, group: 2, topic: 3, concept: 4 };

// Stable string hash -> [0,1). Used for per-node start angles so a
// branch's whorl orientation depends only on its own identity.
function hash01(str) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619) >>> 0;
    }
    return (h >>> 0) / 4294967296;
}

// --- Pass 1: topic paths and link counts -------------------------------
// Held in memory: id, title, label path, out-degree. Abstracts and link
// lists are re-read in pass 2 for the selected concepts only, so peak
// memory stays well under the corpus size.
async function* lines(file) {
    const rl = createInterface({
        input: createReadStream(file, { encoding: 'utf8' }),
        crlfDelay: Infinity,
    });
    for await (const line of rl) if (line.trim()) yield line;
}

console.error('pass 1: reading corpus…');
const records = [];       // { id, title, l0, l1, l2 }
const inDegree = new Map(); // article id -> citations from other vital articles
for await (const line of lines(SOURCE)) {
    const e = JSON.parse(line);
    const [l0, l1, l2] = e.label;
    records.push({ id: e.id, title: e.title, l0, l1, l2 });
    for (const target of e.outcoming_links_filtered ?? []) {
        inDegree.set(target, (inDegree.get(target) ?? 0) + 1);
    }
}
// Corpus order is the only tiebreak that matters; fix it now so every
// later sort is total and therefore deterministic.
records.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
for (const r of records) r.score = inDegree.get(r.id) ?? 0;
console.error(`  ${records.length} articles, ${inDegree.size} linked ids`);

// --- Build the topic hierarchy -----------------------------------------
// A group level that merely repeats its domain ("Arts > Arts") carries no
// information, so it is collapsed away; domains that really do subdivide
// (Physical sciences, People) keep theirs. The result is a tree whose
// depth varies by domain, which is both honest and better-looking.
function makeNode(name, kind, parent) {
    return {
        name, kind, parent, children: [], concepts: [],
        id: parent ? `${parent.id}/${name}` : 'root',
    };
}
const root = makeNode('Tree of Knowledge', KIND.root, null);
const byPath = new Map([['root', root]]);
function childNamed(parent, name, kind) {
    const key = `${parent.id}/${name}`;
    let node = byPath.get(key);
    if (!node) {
        node = makeNode(name, kind, parent);
        byPath.set(key, node);
        parent.children.push(node);
    }
    return node;
}
for (const r of records) {
    const domain = childNamed(root, r.l0, KIND.domain);
    // Collapse a group that just repeats the domain name.
    const group = r.l1 === r.l0 ? domain : childNamed(domain, r.l1, KIND.group);
    const topic = childNamed(group, r.l2, KIND.topic);
    topic.concepts.push(r);
}
for (const topic of byPath.values()) {
    topic.concepts.sort((a, b) => b.score - a.score
        || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

// --- Recursive quota allocation ----------------------------------------
// Each node hands its budget down to its children in shares proportional
// to size^QUOTA_EXPONENT, using largest-remainder so the shares sum
// exactly to the budget and no branch is silently rounded out of
// existence.
function population(node) {
    if (node.concepts.length > 0) return node.concepts.length;
    return node.children.reduce((sum, c) => sum + population(c), 0);
}
function allocate(node, budget) {
    node.quota = budget;
    if (node.children.length === 0) return;
    const weights = node.children.map((c) => Math.pow(population(c), QUOTA_EXPONENT));
    const total = weights.reduce((a, b) => a + b, 0);
    const exact = weights.map((w) => (w / total) * budget);
    const floors = exact.map((v) => Math.floor(v));
    let left = budget - floors.reduce((a, b) => a + b, 0);
    // Largest remainder first; index breaks ties so this is total.
    const order = exact
        .map((v, i) => ({ i, frac: v - floors[i] }))
        .sort((a, b) => b.frac - a.frac || a.i - b.i);
    for (const { i } of order) {
        if (left <= 0) break;
        floors[i] += 1;
        left -= 1;
    }
    node.children.forEach((child, i) => {
        // A topic never gets a bigger quota than it has articles; the
        // surplus is not redistributed, which costs a handful of the
        // 10,000 slots and keeps the allocation a pure function of shape.
        allocate(child, Math.min(floors[i], population(child)));
    });
}
allocate(root, LIMIT);

// --- Select the concepts ------------------------------------------------
const selected = [];
for (const node of byPath.values()) {
    if (node.concepts.length === 0) continue;
    node.picked = node.concepts.slice(0, node.quota);
    for (const c of node.picked) selected.push(c);
}
const selectedIds = new Set(selected.map((c) => c.id));
console.error(`  selected ${selected.length} concepts`);

// --- Pass 2: abstracts and links for the selected concepts -------------
console.error('pass 2: abstracts and links…');
const detailById = new Map();
for await (const line of lines(SOURCE)) {
    const e = JSON.parse(line);
    if (!selectedIds.has(e.id)) continue;
    // The dataset turned apostrophes into spaces: "Earth s history"
    const abstract = (e.abstract?.[0] ?? '').replace(/\s+/g, ' ').replace(/([A-Za-z]) s (?=[a-z])/g, '$1’s ').trim();
    // First sentence, then a hard cap on a word boundary.
    let blurb = abstract;
    const stop = blurb.search(/\.\s/);
    if (stop > 40) blurb = blurb.slice(0, stop + 1);
    if (blurb.length > BLURB_CHARS) {
        blurb = `${blurb.slice(0, blurb.lastIndexOf(' ', BLURB_CHARS))}…`;
    }
    detailById.set(e.id, {
        blurb,
        links: (e.outcoming_links_filtered ?? []).filter((t) => selectedIds.has(t)),
        linkSet: new Set(e.outcoming_links_filtered ?? []),
    });
}

// --- How alike two concepts are: how much the pages they link to overlap
// (cosine), and more if one links straight to the other.
function similarity(a, b) {
    const A = detailById.get(a.id)?.linkSet;
    const B = detailById.get(b.id)?.linkSet;
    if (!A || !B || A.size === 0 || B.size === 0) return 0;
    const [small, large] = A.size < B.size ? [A, B] : [B, A];
    let shared = 0;
    for (const v of small) if (large.has(v)) shared += 1;
    const cosine = shared / Math.sqrt(A.size * B.size);
    const direct = (A.has(b.id) ? 0.25 : 0) + (B.has(a.id) ? 0.25 : 0);
    return cosine + direct;
}
// The twigs. Concepts arrive most linked-to first, so a parent always comes
// before its children and there are no loops.
const linked = (a, b) => detailById.get(a.id).linkSet.has(b.id)
    || detailById.get(b.id).linkSet.has(a.id);
function twigs(concepts) {
    const up = new Map();
    concepts.forEach((c, i) => {
        let best = null; let most = -1;
        for (let j = 0; j < i; j++) {
            const p = concepts[j];
            if (p.score <= c.score || !linked(c, p)) continue;
            const s = similarity(c, p);
            if (s > most) { most = s; best = p; }
        }
        up.set(c, best);
    });
    return up;
}

// --- Assemble the final tree -------------------------------------------
const nodes = [];
function emit(node) {
    const index = nodes.length;
    nodes.push(node);
    return index;
}
// Ring order first, then anything the corpus has that the ring doesn't
// name, so an unexpected domain still lands somewhere deterministic.
const ringOrder = (name) => {
    const i = DOMAIN_RING.indexOf(name);
    return i === -1 ? DOMAIN_RING.length : i;
};
const domainsInRingOrder = root.children.slice().sort((a, b) =>
    ringOrder(a.name) - ringOrder(b.name) || (a.name < b.name ? -1 : 1));
const domainNames = domainsInRingOrder.map((d) => d.name);

const rootIndex = emit({
    name: root.name, kind: KIND.root, parent: -1, depth: 0,
    domain: -1, score: 0, pageid: '',
});
function buildBranch(node, parentIndex, depth, domainIndex) {
    const index = emit({
        name: node.name, kind: node.kind, parent: parentIndex, depth,
        domain: domainIndex, score: 0, pageid: '',
    });
    // Children first (deterministic order), then this topic's concepts.
    const kids = node.children.slice()
        .sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    for (const kid of kids) buildBranch(kid, index, depth + 1, domainIndex);

    if (node.picked?.length) {
        const up = twigs(node.picked);
        const kidsOf = new Map([[null, []]]);
        for (const c of node.picked) kidsOf.set(c, []);
        for (const c of node.picked) kidsOf.get(up.get(c)).push(c);
        const grow = (c, parent, d) => {
            const at = emit({
                name: c.title, kind: KIND.concept, parent, depth: d,
                domain: domainIndex, score: c.score, pageid: c.id,
            });
            for (const k of kidsOf.get(c)) grow(k, at, d + 1);
        };
        for (const c of kidsOf.get(null)) grow(c, index, depth + 1);
    }
    return index;
}
for (const domain of domainsInRingOrder) {
    buildBranch(domain, rootIndex, 1, domainNames.indexOf(domain.name));
}
console.error(`  ${nodes.length} nodes (${nodes.filter((n) => n.kind === KIND.concept).length} concepts)`);

// --- Children, and how many concepts each branch holds ----------------------------------------
const children = nodes.map(() => []);
nodes.forEach((n, i) => { if (n.parent >= 0) children[n.parent].push(i); });

const leafMass = new Array(nodes.length).fill(0);
for (let i = nodes.length - 1; i >= 0; i--) {
    leafMass[i] = (nodes[i].kind === KIND.concept ? 1 : 0)
        + children[i].reduce((sum, c) => sum + leafMass[c], 0);
}

// --- Layout --------------------------------------------------------------
// Boughs, groups and topics: a cone tree. Children sit on a ring round
// their parent, each with a share of it by the room its own crown needs.
// A topic's crown: a shallow dome whose area is proportional to its number
// of concepts. A concept's angle is its twig's share of the circle; its
// distance out is its place in line, first by how many links from the topic,
// then by how linked-to it is.
const boundRadius = new Array(nodes.length).fill(0);
const ringRadius = new Array(nodes.length).fill(0);
for (let i = nodes.length - 1; i >= 0; i--) {
    if (nodes[i].kind === KIND.concept) continue;
    if (nodes[i].kind === KIND.topic) {
        boundRadius[i] = UMBEL * Math.sqrt(leafMass[i]);
        continue;
    }
    const kids = children[i];
    const sum = kids.reduce((s, c) => s + boundRadius[c], 0);
    const maxChild = Math.max(...kids.map((c) => boundRadius[c]));
    ringRadius[i] = kids.length === 1 ? 0 : Math.max(sum / Math.PI, maxChild) * SLACK[nodes[i].kind];
    boundRadius[i] = ringRadius[i] + maxChild;
}

const pos = nodes.map(() => [0, 0, 0]);
const axisOf = nodes.map(() => [0, 1, 0]);

const norm = (v) => {
    const m = Math.hypot(v[0], v[1], v[2]) || 1;
    return [v[0] / m, v[1] / m, v[2] / m];
};
// Any stable pair of vectors perpendicular to `axis`. Derived from the
// axis alone, so the frame is a pure function of the branch direction.
function frame(axis) {
    const seed = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const u = norm([
        axis[1] * seed[2] - axis[2] * seed[1],
        axis[2] * seed[0] - axis[0] * seed[2],
        axis[0] * seed[1] - axis[1] * seed[0],
    ]);
    const v = [
        axis[1] * u[2] - axis[2] * u[1],
        axis[2] * u[0] - axis[0] * u[2],
        axis[0] * u[1] - axis[1] * u[0],
    ];
    return [u, v];
}

function crown(i) {
    const R = boundRadius[i];
    const axis = axisOf[i];
    const [u, v] = frame(axis);
    const inside = [];
    const angle = new Map();
    const spread = (at, from, to) => {
        const total = children[at].reduce((s, c) => s + leafMass[c], 0);
        let a = from;
        for (const c of children[at]) {
            const w = (to - from) * leafMass[c] / total;
            angle.set(c, a + w / 2);
            inside.push(c);
            spread(c, a, a + w);
            a += w;
        }
    };
    spread(i, 0, Math.PI * 2);
    inside.sort((a, b) => nodes[a].depth - nodes[b].depth || nodes[b].score - nodes[a].score || a - b);
    inside.forEach((c, k) => {
        const r = R * Math.sqrt((k + 0.5) / inside.length);
        const h = R * (0.95 - 0.35 * (r / R) ** 2);          // the dome
        const phi = angle.get(c);
        pos[c] = [0, 1, 2].map((q) => pos[i][q] + axis[q] * h
            + (u[q] * Math.cos(phi) + v[q] * Math.sin(phi)) * r);
    });
}

function place(i) {
    const kids = children[i];
    if (kids.length === 0) return;
    if (nodes[i].kind === KIND.topic) { crown(i); return; }
    const aspect = ASPECT[nodes[i].kind];
    const grav = RISE[nodes[i].kind];
    const axis = axisOf[i];
    const [u, v] = frame(axis);
    const rho = ringRadius[i];
    // A ring with no radius (single child) still needs a length scale, so
    // fall back to the child's own bounding radius.
    const length = (rho > 0 ? rho : boundRadius[kids[0]]) * aspect;
    const totalR = kids.reduce((s, c) => s + boundRadius[c], 0);
    const start = hash01(`${nodes[i].name}#${nodes[i].kind}`) * Math.PI * 2;

    let cumulative = 0;
    for (const c of kids) {
        const share = totalR > 0 ? boundRadius[c] / totalR : 1 / kids.length;
        const phi = start + Math.PI * 2 * (cumulative + share / 2);
        cumulative += share;
        // Heavier subtrees rise more steeply — they carry the branch on,
        // lighter ones splay outward. This is what reads as a tree rather
        // than an umbrella.
        const massShare = leafMass[i] > 0 ? leafMass[c] / leafMass[i] : 1;
        const rise = length * (0.55 + 0.85 * Math.sqrt(massShare));
        const radial = rho;
        pos[c] = [
            pos[i][0] + axis[0] * rise + (u[0] * Math.cos(phi) + v[0] * Math.sin(phi)) * radial,
            pos[i][1] + axis[1] * rise + (u[1] * Math.cos(phi) + v[1] * Math.sin(phi)) * radial,
            pos[i][2] + axis[2] * rise + (u[2] * Math.cos(phi) + v[2] * Math.sin(phi)) * radial,
        ];
        // The branch leaving this child bends back toward the sky.
        const toChild = norm([
            pos[c][0] - pos[i][0], pos[c][1] - pos[i][1], pos[c][2] - pos[i][2],
        ]);
        axisOf[c] = norm([
            toChild[0] * (1 - grav),
            toChild[1] * (1 - grav) + grav,
            toChild[2] * (1 - grav),
        ]);
        place(c);
    }
}
place(rootIndex);

// --- Normalize into a stable world envelope ----------------------------
let minY = Infinity;
let maxY = -Infinity;
let maxR = 0;
for (const [x, y, z] of pos) {
    minY = Math.min(minY, y);
    maxY = Math.max(maxY, y);
    maxR = Math.max(maxR, Math.hypot(x, z));
}
const scale = TARGET_HEIGHT / (maxY - minY);
for (const p of pos) {
    p[0] *= scale;
    p[1] = (p[1] - minY) * scale;
    p[2] *= scale;
}
console.error(`  canopy: height ${TARGET_HEIGHT}, radius ${(maxR * scale).toFixed(1)}`);

// --- Related concepts ---------------------------------------------------
// The arcs a reader sees when they select a concept: real wikilinks,
// restricted to the 10k on the tree, ranked by how central the target is.
const indexByPageId = new Map();
nodes.forEach((n, i) => { if (n.pageid) indexByPageId.set(n.pageid, i); });
const related = nodes.map(() => []);
// Bridges are the interesting half. The twigs already put a
// concept near the ones it is most like, so an
// arc to one of those is invisible and says nothing the layout has not
// already said. A bridge leaves the domain entirely — Photosynthesis to
// Climate, Jazz to Slavery — and is the one link a tree of knowledge
// cannot show by position alone.
const bridges = nodes.map(() => []);
for (let i = 0; i < nodes.length; i++) {
    const detail = nodes[i].pageid ? detailById.get(nodes[i].pageid) : null;
    if (!detail) continue;
    // Ranked by link similarity, not by how famous the target is —
    // sorting on raw score points every arc at "United States".
    const self = { id: nodes[i].pageid, score: nodes[i].score };
    related[i] = detail.links
        .map((id) => indexByPageId.get(id))
        .filter((j) => j !== undefined && j !== i)
        .map((j) => ({ j, s: similarity(self, { id: nodes[j].pageid, score: nodes[j].score }) }))
        .sort((a, b) => b.s - a.s || nodes[b.j].score - nodes[a.j].score || a.j - b.j)
        .slice(0, RELATED_PER_NODE)
        .map((r) => r.j);
    bridges[i] = detail.links
        .map((id) => indexByPageId.get(id))
        .filter((j) => j !== undefined && j !== i && nodes[j].domain !== nodes[i].domain)
        .map((j) => ({ j, s: similarity(self, { id: nodes[j].pageid, score: nodes[j].score }) }))
        .sort((a, b) => b.s - a.s || nodes[b.j].score - nodes[a.j].score || a.j - b.j)
        .slice(0, BRIDGES_PER_NODE)
        .map((r) => r.j);
}

// --- Emit ---------------------------------------------------------------
// Columnar, because 12k objects with named keys is three times the bytes
// of 12k entries in parallel arrays, and this file is on the critical
// path for first paint on a phone.
const round = (n, places) => Number(n.toFixed(places));
mkdirSync(OUT_DIR, { recursive: true });

const tree = {
    schema: 'knowledge-tree/1',
    source: {
        corpus: 'wikivitals-lvl5-04-2022',
        url: 'https://github.com/ToineSayan/wikivitals-lvl5-04-2022',
        derivedFrom: 'Wikipedia:Vital articles/Level/5 (April 2022)',
        license: 'text CC BY-SA, Wikipedia contributors',
    },
    build: {
        limit: LIMIT, quotaExponent: QUOTA_EXPONENT,
        twigs: 'a concept hangs from the better-linked concept in its topic that it shares a link with and is most like',
        corpusSize: records.length,
    },
    domains: domainNames,
    kinds: Object.keys(KIND),
    counts: {
        nodes: nodes.length,
        concepts: nodes.filter((n) => n.kind === KIND.concept).length,
        topics: nodes.filter((n) => n.kind === KIND.topic).length,
    },
    name: nodes.map((n) => n.name),
    parent: nodes.map((n) => n.parent),
    depth: nodes.map((n) => n.depth),
    kind: nodes.map((n) => n.kind),
    domain: nodes.map((n) => n.domain),
    mass: leafMass,
    score: nodes.map((n) => n.score),
    // Wikipedia page id. Lives here rather than in the lazy detail file
    // because the reader's saved marks are keyed by it, and those must
    // render on the first frame.
    pageid: nodes.map((n) => n.pageid || ''),
    x: pos.map((p) => round(p[0], 2)),
    y: pos.map((p) => round(p[1], 2)),
    z: pos.map((p) => round(p[2], 2)),
};
// Which way the link on each twig runs: 1 the concept links to what it hangs
// from, 2 the other way, 3 both, 0 straight from its topic.
const twigLink = nodes.map((n) => {
    if (n.kind !== KIND.concept || nodes[n.parent].kind !== KIND.concept) return 0;
    const up = nodes[n.parent].pageid;
    return (detailById.get(n.pageid).linkSet.has(up) ? 1 : 0) + (detailById.get(up).linkSet.has(n.pageid) ? 2 : 0);
});
const detail = {
    schema: 'knowledge-detail/1',
    twig: twigLink,
    blurb: nodes.map((n) => (n.pageid ? detailById.get(n.pageid)?.blurb ?? '' : '')),
    related,
    bridges,
};

const treePath = path.join(OUT_DIR, 'tree.json');
const detailPath = path.join(OUT_DIR, 'detail.json');
writeFileSync(treePath, `${JSON.stringify(tree)}\n`);
writeFileSync(detailPath, `${JSON.stringify(detail)}\n`);
console.error(`wrote ${treePath} and ${detailPath}`);
