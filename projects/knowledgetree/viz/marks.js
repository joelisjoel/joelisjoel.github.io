// Knowledge state: what the reader knows, mapped onto the tree.
//
// Deliberately separate from the renderer. The tree is public, shared,
// identical for everyone; this is the one layer that is personal. It
// lives in this browser only — nothing here is sent anywhere — and it is
// keyed by Wikipedia page id rather than by tree position, so a rebuilt
// tree (new corpus, different 10k) keeps every mark the reader has made.

const STORAGE_KEY = 'knowledgetree.marks.v1';

// Ordinal, not categorical: each step is more known than the last.
export const STATES = [
    { id: 0, key: 'unknown', label: 'Unmarked', hint: 'not yet placed' },
    { id: 1, key: 'heard', label: 'Heard of it', hint: 'the name means something' },
    { id: 2, key: 'learning', label: 'Learning', hint: 'actively picking it up' },
    { id: 3, key: 'known', label: 'Know it', hint: 'could explain it to someone' },
];
export const MAX_STATE = STATES.length - 1;

export class KnowledgeState {
    constructor(storage = safeStorage()) {
        this.storage = storage;
        this.marks = new Map(); // pageid -> state (1..3; 0 is never stored)
        this.listeners = new Set();
        this.load();
    }

    load() {
        try {
            const raw = this.storage?.getItem(STORAGE_KEY);
            if (!raw) return;
            const parsed = JSON.parse(raw);
            for (const [pageid, value] of Object.entries(parsed.marks ?? {})) {
                const state = Number(value);
                if (Number.isInteger(state) && state > 0 && state <= MAX_STATE) {
                    this.marks.set(pageid, state);
                }
            }
        } catch {
            // A corrupt or unreadable store is not worth failing the page
            // over — the reader starts from an empty map.
        }
    }

    save() {
        try {
            this.storage?.setItem(STORAGE_KEY, JSON.stringify({
                version: 1,
                saved: new Date().toISOString(),
                marks: Object.fromEntries(this.marks),
            }));
        } catch {
            // Private mode, or the quota is full. Marks still work for
            // this session; they just will not survive a reload.
        }
    }

    get(pageid) {
        return this.marks.get(pageid) ?? 0;
    }

    set(pageid, state) {
        if (!pageid) return 0;
        const next = Math.max(0, Math.min(MAX_STATE, state | 0));
        if (next === 0) this.marks.delete(pageid);
        else this.marks.set(pageid, next);
        this.save();
        this.emit();
        return next;
    }

    cycle(pageid) {
        return this.set(pageid, (this.get(pageid) + 1) % (MAX_STATE + 1));
    }

    clear() {
        this.marks.clear();
        this.save();
        this.emit();
    }

    get size() {
        return this.marks.size;
    }

    // Fraction of a set of concepts at or above `floor`, weighted so that
    // "Know it" counts fully and the steps below it count partially — the
    // progress readout should move the first time a reader engages with a
    // concept, not only when they finish with it.
    progress(pageids, floor = 1) {
        if (pageids.length === 0) return { marked: 0, known: 0, weighted: 0 };
        let marked = 0;
        let known = 0;
        let weight = 0;
        for (const pageid of pageids) {
            const state = this.get(pageid);
            if (state >= floor) marked += 1;
            if (state === MAX_STATE) known += 1;
            weight += state / MAX_STATE;
        }
        return {
            marked: marked / pageids.length,
            known: known / pageids.length,
            weighted: weight / pageids.length,
        };
    }

    export() {
        return JSON.stringify({
            version: 1,
            exported: new Date().toISOString(),
            marks: Object.fromEntries([...this.marks].sort()),
        }, null, 2);
    }

    // Additive by design: importing a file merges it in, keeping the
    // higher of the two states, so a reader can carry marks between
    // devices without one side silently erasing the other.
    import(text) {
        const parsed = JSON.parse(text);
        let applied = 0;
        for (const [pageid, value] of Object.entries(parsed.marks ?? {})) {
            const state = Number(value);
            if (!Number.isInteger(state) || state <= 0 || state > MAX_STATE) continue;
            if (state > this.get(pageid)) {
                this.marks.set(pageid, state);
                applied += 1;
            }
        }
        this.save();
        this.emit();
        return applied;
    }

    onChange(fn) {
        this.listeners.add(fn);
        return () => this.listeners.delete(fn);
    }

    emit() {
        for (const fn of this.listeners) fn(this);
    }
}

// localStorage throws on access in some embedded/private contexts, so
// probe it once rather than guarding every call site.
function safeStorage() {
    try {
        const probe = '__dendros_probe__';
        window.localStorage.setItem(probe, '1');
        window.localStorage.removeItem(probe);
        return window.localStorage;
    } catch {
        return null;
    }
}
