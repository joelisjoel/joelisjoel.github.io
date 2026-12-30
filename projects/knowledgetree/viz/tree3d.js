// The tree in 3D. It draws the positions in data/tree.json and works out
// none of its own, so the tree is the same on every visit.
//
//   branches  one mesh of tapered tubes, trunk to topics; thickness is how
//             many concepts a branch holds
//   twigs     one set of lines, a line to each concept from what it hangs on
//   concepts  one set of points; size is how many vital articles link to it
//
// What each mark shows: ../README.md.

import * as THREE from './vendor/three.module.min.js';
import { DOMAIN_COLORS } from './colors.js?v=20261230b';

export { DOMAIN_COLORS };

const KIND = { root: 0, domain: 1, group: 2, topic: 3, concept: 4 };
const BARK = new THREE.Color('#241d18');
const TRUNK_RADIUS = 3.1;
const RADIUS_EXPONENT = 2.4;   // da Vinci: parent^n = sum(child^n)
const LIGHT = new THREE.Vector3(0.42, 0.78, 0.46).normalize();

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);

export class KnowledgeTreeVis {
    // Scratch vectors for the per-frame hot paths. Allocating inside the
    // 10,000-leaf pick loop makes the garbage collector, not the GPU, the
    // thing that drops frames.
    #scratchA;
    #scratchB;
    #scratchC;

    constructor(container, tree, options = {}) {
        this.container = container;
        this.tree = tree;
        this.onHover = options.onHover ?? (() => {});
        this.onSelect = options.onSelect ?? (() => {});
        this.onCamera = options.onCamera ?? (() => {});
        // The scene knows nothing about the HUD; the page tells it which
        // way to nudge a flight so the target does not land under a panel.
        this.focusShift = options.focusShift ?? (() => null);

        this.count = tree.name.length;
        this.selected = -1;
        this.hovered = -1;
        this.domainFilter = null;
        this.emphasis = 0;        // 0 = show the tree, 1 = show what I know
        this.showStems = true;
        this.idle = 0;             // seconds since the last touch
        this.spin = options.spin ?? true;
        this.held = false;         // a card is open: hold still
        this.dirty = true;

        this.positions = new Float32Array(this.count * 3);
        for (let i = 0; i < this.count; i++) {
            this.positions[i * 3] = tree.x[i];
            this.positions[i * 3 + 1] = tree.y[i];
            this.positions[i * 3 + 2] = tree.z[i];
        }
        this.conceptIndices = [];
        for (let i = 0; i < this.count; i++) {
            if (tree.kind[i] === KIND.concept) this.conceptIndices.push(i);
        }
        this.leafSlot = new Int32Array(this.count).fill(-1);
        this.conceptIndices.forEach((node, slot) => { this.leafSlot[node] = slot; });

        this.#initScene();
        this.#buildBranches();
        this.#buildStems();
        this.#buildLeaves();
        this.#initControls();

        this.resize();
        this.spherical.radius = this.#fitRadius();
        this.desired.radius = this.spherical.radius;
        this.clock = new THREE.Clock();
        this.frame = this.frame.bind(this);
        this.raf = requestAnimationFrame(this.frame);
    }

    // --- scene ----------------------------------------------------------
    #initScene() {
        this.scene = new THREE.Scene();
        this.leftPad = 0;
        this.scene.fog = new THREE.FogExp2(0x000103, 0.0022);

        this.camera = new THREE.PerspectiveCamera(46, 1, 0.1, 2000);
        this.target = new THREE.Vector3(0, 58, 0);
        this.spherical = { radius: 155, theta: 0.7, phi: 1.3 };
        this.desired = { ...this.spherical, target: this.target.clone() };
        this.flight = null;

        this.renderer = new THREE.WebGLRenderer({
            antialias: true, alpha: false, preserveDrawingBuffer: true, powerPreference: 'high-performance',
        });
        this.renderer.setClearColor(0x000103, 1);
        this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
        this.container.appendChild(this.renderer.domElement);

        this.overlay = document.createElement('div');
        this.overlay.className = 'kt-labels';
        this.container.appendChild(this.overlay);
    }

    // Radius of the branch carrying `mass` leaves.
    #radius(index) {
        const mass = Math.max(1, this.tree.mass[index]);
        const total = Math.max(1, this.tree.mass[0]);
        return TRUNK_RADIUS * (mass / total) ** (1 / RADIUS_EXPONENT);
    }

    #colorFor(index, mix) {
        const domain = this.tree.domain[index];
        const hue = domain >= 0
            ? new THREE.Color(DOMAIN_COLORS[domain % DOMAIN_COLORS.length])
            : new THREE.Color('#6f8291');
        return BARK.clone().lerp(hue, mix);
    }

    // How far a node's colour has travelled from bark toward its domain
    // hue. Reads as sap rising: dark at the trunk, saturated at the tips.
    #hueMix(index) {
        return [0.0, 0.30, 0.52, 0.70, 1.0][this.tree.kind[index]] ?? 1;
    }

    #point(index, out) {
        return out.set(
            this.positions[index * 3],
            this.positions[index * 3 + 1],
            this.positions[index * 3 + 2],
        );
    }

    // Tangent leaving a node: the direction it arrived from, so branch
    // joints are smooth rather than kinked.
    #tangent(index, out) {
        const parent = this.tree.parent[index];
        if (parent < 0) return out.set(0, 1, 0);
        const a = this.#point(parent, new THREE.Vector3());
        const b = this.#point(index, new THREE.Vector3());
        return out.copy(b).sub(a).normalize();
    }

    // --- branches -------------------------------------------------------
    // One merged mesh of tapered tubes along a cubic Bézier per edge, with
    // a parallel-transported frame so long branches do not twist.
    #buildBranches() {
        const structural = [];
        for (let i = 1; i < this.count; i++) {
            if (this.tree.kind[i] !== KIND.concept) structural.push(i);
        }
        const RADIAL = 6;
        const segmentsFor = (i) => (this.tree.kind[i] <= KIND.group ? 12 : 7);

        let vertexCount = 0;
        let indexCount = 0;
        for (const i of structural) {
            const s = segmentsFor(i);
            vertexCount += (s + 1) * RADIAL;
            indexCount += s * RADIAL * 6;
        }

        const position = new Float32Array(vertexCount * 3);
        const color = new Float32Array(vertexCount * 3);
        const index = new Uint32Array(indexCount);
        let vp = 0;
        let ip = 0;
        let base = 0;

        const p0 = new THREE.Vector3();
        const p1 = new THREE.Vector3();
        const t0 = new THREE.Vector3();
        const t1 = new THREE.Vector3();
        const c1 = new THREE.Vector3();
        const c2 = new THREE.Vector3();
        const pt = new THREE.Vector3();
        const tangent = new THREE.Vector3();
        const normal = new THREE.Vector3();
        const binormal = new THREE.Vector3();
        const prevNormal = new THREE.Vector3();
        const scratch = new THREE.Vector3();

        for (const node of structural) {
            const parent = this.tree.parent[node];
            this.#point(parent, p0);
            this.#point(node, p1);
            const span = p0.distanceTo(p1) || 1;
            this.#tangent(parent, t0);
            this.#tangent(node, t1);
            // Pull each new branch back toward the sky, matching the
            // gravitropism the layout applied when it placed the node.
            t1.lerp(new THREE.Vector3(0, 1, 0), 0.3).normalize();
            c1.copy(p0).addScaledVector(t0, span * 0.42);
            c2.copy(p1).addScaledVector(t1, -span * 0.32);

            const rParent = this.#radius(parent);
            const rNode = this.#radius(node);
            const colParent = this.#colorFor(parent, this.#hueMix(parent));
            const colNode = this.#colorFor(node, this.#hueMix(node));
            const segments = segmentsFor(node);

            prevNormal.set(0, 0, 0);
            for (let s = 0; s <= segments; s++) {
                const t = s / segments;
                bezier(p0, c1, c2, p1, t, pt);
                bezierTangent(p0, c1, c2, p1, t, tangent).normalize();

                if (prevNormal.lengthSq() === 0) {
                    scratch.set(0, 1, 0);
                    if (Math.abs(tangent.dot(scratch)) > 0.92) scratch.set(1, 0, 0);
                    normal.copy(scratch).cross(tangent).normalize();
                } else {
                    // Parallel transport: re-orthogonalise the previous
                    // normal against the new tangent instead of picking a
                    // fresh one, which would spin the tube.
                    normal.copy(prevNormal)
                        .addScaledVector(tangent, -prevNormal.dot(tangent))
                        .normalize();
                }
                prevNormal.copy(normal);
                binormal.copy(tangent).cross(normal).normalize();

                const radius = rParent + (rNode - rParent) * t;
                const col = colParent.clone().lerp(colNode, t);
                for (let r = 0; r < RADIAL; r++) {
                    const a = (r / RADIAL) * Math.PI * 2;
                    const nx = normal.x * Math.cos(a) + binormal.x * Math.sin(a);
                    const ny = normal.y * Math.cos(a) + binormal.y * Math.sin(a);
                    const nz = normal.z * Math.cos(a) + binormal.z * Math.sin(a);
                    position[vp] = pt.x + nx * radius;
                    position[vp + 1] = pt.y + ny * radius;
                    position[vp + 2] = pt.z + nz * radius;
                    // Baked lambert + rim, so the mesh has volume without
                    // a light in the scene.
                    const lambert = nx * LIGHT.x + ny * LIGHT.y + nz * LIGHT.z;
                    const shade = 0.34 + 0.66 * Math.max(0, lambert) + 0.1 * (1 - Math.abs(lambert));
                    color[vp] = col.r * shade;
                    color[vp + 1] = col.g * shade;
                    color[vp + 2] = col.b * shade;
                    vp += 3;
                }
            }
            for (let s = 0; s < segments; s++) {
                for (let r = 0; r < RADIAL; r++) {
                    const a = base + s * RADIAL + r;
                    const b = base + s * RADIAL + ((r + 1) % RADIAL);
                    const c = a + RADIAL;
                    const d = b + RADIAL;
                    index[ip] = a; index[ip + 1] = c; index[ip + 2] = b;
                    index[ip + 3] = b; index[ip + 4] = c; index[ip + 5] = d;
                    ip += 6;
                }
            }
            base += (segments + 1) * RADIAL;
        }

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
        geometry.setIndex(new THREE.BufferAttribute(index, 1));
        geometry.computeBoundingSphere();
        this.branchGeometry = geometry;
        this.branches = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
            vertexColors: true, fog: true,
        }));
        this.scene.add(this.branches);
    }

    // --- leaf stems -----------------------------------------------------
    #buildStems() {
        const leaves = this.conceptIndices;
        const SEGMENTS = 3;
        const position = new Float32Array(leaves.length * SEGMENTS * 2 * 3);
        const color = new Float32Array(leaves.length * SEGMENTS * 2 * 3);
        const p0 = new THREE.Vector3();
        const p1 = new THREE.Vector3();
        const t0 = new THREE.Vector3();
        const t1 = new THREE.Vector3();
        const c1 = new THREE.Vector3();
        const c2 = new THREE.Vector3();
        const a = new THREE.Vector3();
        const b = new THREE.Vector3();
        let p = 0;

        for (const leaf of leaves) {
            const parent = this.tree.parent[leaf];
            this.#point(parent, p0);
            this.#point(leaf, p1);
            const span = p0.distanceTo(p1) || 1;
            this.#tangent(parent, t0);
            this.#tangent(leaf, t1);
            t1.lerp(new THREE.Vector3(0, 1, 0), 0.35).normalize();
            c1.copy(p0).addScaledVector(t0, span * 0.4);
            c2.copy(p1).addScaledVector(t1, -span * 0.3);
            const colA = this.#colorFor(parent, this.#hueMix(parent));
            const colB = this.#colorFor(leaf, 1);

            for (let s = 0; s < SEGMENTS; s++) {
                const ta = s / SEGMENTS;
                const tb = (s + 1) / SEGMENTS;
                bezier(p0, c1, c2, p1, ta, a);
                bezier(p0, c1, c2, p1, tb, b);
                const ca = colA.clone().lerp(colB, ta).multiplyScalar(0.5 + 0.5 * ta);
                const cb = colA.clone().lerp(colB, tb).multiplyScalar(0.5 + 0.5 * tb);
                position[p] = a.x; position[p + 1] = a.y; position[p + 2] = a.z;
                color[p] = ca.r; color[p + 1] = ca.g; color[p + 2] = ca.b;
                p += 3;
                position[p] = b.x; position[p + 1] = b.y; position[p + 2] = b.z;
                color[p] = cb.r; color[p + 1] = cb.g; color[p + 2] = cb.b;
                p += 3;
            }
        }
        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
        geometry.setAttribute('color', new THREE.BufferAttribute(color, 3));
        geometry.computeBoundingSphere();
        this.stems = new THREE.LineSegments(geometry, new THREE.LineBasicMaterial({
            vertexColors: true, transparent: true, opacity: 0.6,
            blending: THREE.AdditiveBlending, depthWrite: false, fog: true,
        }));
        this.scene.add(this.stems);
    }

    // --- leaves ---------------------------------------------------------
    #buildLeaves() {
        const leaves = this.conceptIndices;
        const n = leaves.length;
        const position = new Float32Array(n * 3);
        const color = new Float32Array(n * 3);
        const size = new Float32Array(n);
        const mark = new Float32Array(n);
        const focus = new Float32Array(n).fill(1);

        let maxScore = 1;
        for (const leaf of leaves) maxScore = Math.max(maxScore, this.tree.score[leaf]);
        const logMax = Math.log(1 + maxScore);

        leaves.forEach((leaf, i) => {
            position[i * 3] = this.positions[leaf * 3];
            position[i * 3 + 1] = this.positions[leaf * 3 + 1];
            position[i * 3 + 2] = this.positions[leaf * 3 + 2];
            const c = new THREE.Color(DOMAIN_COLORS[this.tree.domain[leaf] % DOMAIN_COLORS.length]);
            color[i * 3] = c.r; color[i * 3 + 1] = c.g; color[i * 3 + 2] = c.b;
            // Log-scaled: link counts run from 1 to thousands,
            // and a linear map would leave 9,000 leaves invisible.
            const weight = Math.log(1 + this.tree.score[leaf]) / logMax;
            size[i] = 0.9 + 2.3 * weight;
        });

        const geometry = new THREE.BufferGeometry();
        geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
        geometry.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
        geometry.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
        geometry.setAttribute('aMark', new THREE.BufferAttribute(mark, 1));
        geometry.setAttribute('aFocus', new THREE.BufferAttribute(focus, 1));
        geometry.computeBoundingSphere();

        this.leafMaterial = new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
            uniforms: {
                uPixelScale: { value: 300 },
                uEmphasis: { value: 0 },
                uIntensity: { value: 0.5 },
                uFogDensity: { value: 0.0022 },
            },
            vertexShader: `
                attribute vec3 aColor;
                attribute float aSize;
                attribute float aMark;
                attribute float aFocus;
                uniform float uPixelScale;
                uniform float uEmphasis;
                uniform float uFogDensity;
                varying vec3 vColor;
                varying float vCore;
                varying float vAlpha;
                void main() {
                    vec4 mv = modelViewMatrix * vec4(position, 1.0);
                    float dist = max(-mv.z, 0.001);
                    gl_Position = projectionMatrix * mv;
                    float known = aMark / 3.0;
                    // With emphasis off every leaf is equal. With it on,
                    // unmarked concepts recede and known ones step forward.
                    float bright = mix(1.0, 0.10 + 0.90 * known, uEmphasis);
                    float grow = mix(1.0, 0.62 + 0.75 * known, uEmphasis);
                    vColor = aColor * bright;
                    vCore = step(2.5, aMark) * uEmphasis;
                    float fog = exp(-uFogDensity * uFogDensity * dist * dist * 1.6);
                    vAlpha = fog * mix(0.10, 1.0, aFocus);
                    gl_PointSize = clamp(aSize * grow * uPixelScale / dist, 1.0, 34.0);
                }`,
            fragmentShader: `
                uniform float uIntensity;
                varying vec3 vColor;
                varying float vCore;
                varying float vAlpha;
                void main() {
                    vec2 uv = gl_PointCoord - 0.5;
                    float d = length(uv);
                    if (d > 0.5) discard;
                    float halo = pow(1.0 - d * 2.0, 2.4);
                    float core = smoothstep(0.20, 0.0, d) * vCore;
                    vec3 c = vColor * halo + vec3(core * 0.9);
                    gl_FragColor = vec4(c * uIntensity * vAlpha, 1.0);
                }`,
        });
        this.leafGeometry = geometry;
        this.leaves = new THREE.Points(geometry, this.leafMaterial);
        this.leaves.frustumCulled = false;
        this.scene.add(this.leaves);

        // Selection halo and the arcs to related concepts.
        this.halo = new THREE.Mesh(
            new THREE.SphereGeometry(1, 20, 14),
            new THREE.MeshBasicMaterial({
                color: 0xffb547, transparent: true, opacity: 0.45,
                blending: THREE.AdditiveBlending, depthWrite: false,
            }),
        );
        this.halo.visible = false;
        this.scene.add(this.halo);

        // Drawn as tubes rather than lines: a 1px WebGL line disappears
        // against a lit canopy, and these are the one thing the reader
        // asked to see. depthTest off so an arc is never swallowed by a
        // branch between the two concepts it connects.
        this.arcMaterial = new THREE.ShaderMaterial({
            transparent: true, depthWrite: false, depthTest: false,
            blending: THREE.AdditiveBlending,
            uniforms: { uTime: { value: 0 } },
            vertexShader: `
                attribute vec3 aColor;
                attribute float aT;
                attribute float aStill;
                varying float vStill;
                varying vec3 vColor;
                varying float vT;
                void main() {
                    vColor = aColor;
                    vT = aT;
                    vStill = aStill;
                    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
                }`,
            fragmentShader: `
                uniform float uTime;
                varying vec3 vColor;
                varying float vT;
                varying float vStill;
                void main() {
                    // A travelling band, so the arc reads as a direction
                    // rather than a static thread. It never fades to zero
                    // at the ends: the whole point is which two leaves it
                    // joins, so the endpoints must stay legible.
                    float pulse = mix(0.6 + 0.4 * sin(vT * 9.0 - uTime * 3.0), 0.55, vStill);
                    float ends = mix(0.55 + 0.45 * sin(vT * 3.14159), 1.0, vStill);
                    gl_FragColor = vec4(vColor * pulse * ends * 1.9
                        + vec3(0.10 * pulse * ends), 1.0);
                }`,
        });
        this.arcs = new THREE.Mesh(new THREE.BufferGeometry(), this.arcMaterial);
        this.arcs.frustumCulled = false;
        this.arcs.renderOrder = 10;
        this.scene.add(this.arcs);
    }

    // --- camera controls ------------------------------------------------
    // Hand-rolled rather than OrbitControls: this needs pointer-unified
    // touch, inertia that survives a flight animation, and zoom that
    // tightens its step as you close in on a leaf.
    #initControls() {
        const el = this.renderer.domElement;
        el.style.touchAction = 'none';
        this.pointers = new Map();
        this.velocity = { theta: 0, phi: 0 };
        this.pinchDistance = 0;
        this.dragged = false;

        const orbit = (dx, dy) => {
            const speed = 0.0045;
            this.desired.theta -= dx * speed;
            this.desired.phi = clamp(this.desired.phi - dy * speed, 0.12, Math.PI - 0.12);
            this.velocity.theta = -dx * speed * 0.6;
            this.velocity.phi = -dy * speed * 0.6;
            this.idle = 0;
            this.flight = null;
        };
        const pan = (dx, dy) => {
            const scale = this.desired.radius * 0.0016;
            const right = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0);
            const up = new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 1);
            this.desired.target
                .addScaledVector(right, -dx * scale)
                .addScaledVector(up, dy * scale);
            this.desired.target.y = clamp(this.desired.target.y, -20, 140);
            this.idle = 0;
            this.flight = null;
        };
        this.dolly = (factor) => {
            this.desired.radius = clamp(this.desired.radius * factor, 4, 900);
            this.idle = 0;
            this.flight = null;
        };

        el.addEventListener('pointerdown', (e) => {
            el.setPointerCapture(e.pointerId);
            this.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY, panning: e.button === 2 || e.shiftKey });
            this.dragged = false;
            this.velocity.theta = 0;
            this.velocity.phi = 0;
        });
        el.addEventListener('pointermove', (e) => {
            const prev = this.pointers.get(e.pointerId);
            if (!prev) {
                this.pointer = { x: e.clientX, y: e.clientY };
                return;
            }
            const dx = e.clientX - prev.x;
            const dy = e.clientY - prev.y;
            prev.x = e.clientX;
            prev.y = e.clientY;
            prev.moved = (prev.moved ?? 0) + Math.abs(dx) + Math.abs(dy);
            if (prev.moved > 8 || this.pointers.size > 1) this.dragged = true;

            if (this.pointers.size >= 2) {
                const [a, b] = [...this.pointers.values()];
                const distance = Math.hypot(a.x - b.x, a.y - b.y);
                if (this.pinchDistance > 0 && distance > 0) {
                    this.dolly(this.pinchDistance / distance);
                }
                this.pinchDistance = distance;
                pan(dx / 2, dy / 2);
            } else if (prev.panning) {
                pan(dx, dy);
            } else {
                orbit(dx, dy);
            }
        });
        const release = (e) => {
            this.pointers.delete(e.pointerId);
            if (this.pointers.size < 2) this.pinchDistance = 0;
        };
        el.addEventListener('pointerup', (e) => {
            release(e);
            if (!this.dragged) this.#handleTap(e);
        });
        el.addEventListener('pointercancel', release);
        el.addEventListener('pointerleave', (e) => {
            release(e);
            this.pointer = null;
        });
        el.addEventListener('contextmenu', (e) => e.preventDefault());
        el.addEventListener('wheel', (e) => {
            e.preventDefault();
            const f = Math.exp(clamp(e.deltaY, -120, 120) * 0.0012);
            // Zoom at the cursor: the point under it stays put.
            const box = el.getBoundingClientRect();
            const half = this.desired.radius * Math.tan((this.camera.fov * Math.PI) / 360);
            const px = ((e.clientX - box.left) / box.width * 2 - 1) * half * this.camera.aspect;
            const py = (1 - (e.clientY - box.top) / box.height * 2) * half;
            const before = this.desired.radius;
            this.dolly(f);
            const k = 1 - this.desired.radius / before;
            this.desired.target
                .addScaledVector(new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 0), px * k)
                .addScaledVector(new THREE.Vector3().setFromMatrixColumn(this.camera.matrix, 1), py * k);
        }, { passive: false });
    }

    #handleTap(event) {
        const hit = this.pick(event.clientX, event.clientY);
        const now = performance.now();
        const twice = now - (this.lastTap ?? -1e9) < 320;
        this.lastTap = now;
        if (twice) { if (hit >= 0) this.focus(hit); else this.home(); return; }
        this.select(hit);
    }

    // --- picking --------------------------------------------------------
    // A linear screen-space scan over the 10,000 leaves. At this size it
    // costs well under a millisecond and — unlike a raycast against
    // Points — it honours what the reader actually sees: the drawn radius
    // of each leaf, not a fixed world-space threshold.
    pick(clientX, clientY) {
        const rect = this.renderer.domElement.getBoundingClientRect();
        const px = clientX - rect.left;
        const py = clientY - rect.top;
        const half = { x: rect.width / 2, y: rect.height / 2 };
        const projection = this.#scratchA ??= new THREE.Vector3();
        const world = this.#scratchB ??= new THREE.Vector3();
        const sizes = this.leafGeometry.attributes.aSize.array;
        const focusAttr = this.leafGeometry.attributes.aFocus.array;
        const pixelScale = this.leafMaterial.uniforms.uPixelScale.value;

        let bestIndex = -1;
        let bestDepth = Infinity;
        for (let i = 0; i < this.conceptIndices.length; i++) {
            if (focusAttr[i] < 0.5) continue;
            const node = this.conceptIndices[i];
            this.#point(node, world);
            projection.copy(world).project(this.camera);
            if (projection.z < -1 || projection.z > 1) continue;
            const sx = (projection.x + 1) * half.x;
            const sy = (1 - projection.y) * half.y;
            const dx = sx - px;
            const dy = sy - py;
            const distance = Math.hypot(dx, dy);
            // Generous on touch: the drawn radius, floored at a finger.
            const view = this.camera.position.distanceTo(world);
            const drawn = clamp(sizes[i] * pixelScale / Math.max(view, 0.001), 1, 34) / 2;
            const radius = Math.max(drawn, 9);
            if (distance > radius) continue;
            if (projection.z < bestDepth) {
                bestDepth = projection.z;
                bestIndex = node;
            }
        }
        return bestIndex;
    }

    // --- selection ------------------------------------------------------
    select(node) {
        this.selected = node;
        this.dirty = true;
        this.#updateArcs();
        this.onSelect(node);
    }

    #updateArcs() {
        const node = this.selected;
        // Near links and bridges are drawn together but weighted apart:
        // a near link mostly confirms the layout, a bridge is the thing
        // the layout cannot show.
        const links = [];
        if (node >= 0 && this.detail && !this.onlyHang) {
            const seen = new Set();
            for (const j of this.detail.bridges?.[node] ?? []) {
                if (!seen.has(j)) { seen.add(j); links.push({ j, bridge: true }); }
            }
            for (const j of this.detail.related?.[node] ?? []) {
                if (!seen.has(j)) { seen.add(j); links.push({ j, bridge: false }); }
            }
        }
        // The way it hangs: concept to concept, down to its topic, in amber.
        for (let i = node; i >= 0 && this.tree.kind[i] === KIND.concept; i = this.tree.parent[i]) {
            links.push({ from: i, j: this.tree.parent[i], hang: true });
        }
        const geometry = this.arcs.geometry;
        this.arcBuiltAt = this.spherical.radius;
        if (links.length === 0) {
            geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(0), 3));
            geometry.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(0), 3));
            geometry.setAttribute('aT', new THREE.BufferAttribute(new Float32Array(0), 1));
            geometry.setAttribute('aStill', new THREE.BufferAttribute(new Float32Array(0), 1));
            geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(0), 1));
            return;
        }
        const STEPS = 42;
        const RADIAL = 5;
        const verts = links.length * (STEPS + 1) * RADIAL;
        const position = new Float32Array(verts * 3);
        const color = new Float32Array(verts * 3);
        const along = new Float32Array(verts);
        const still = new Float32Array(verts);
        const amber = new THREE.Color('#ffb547');
        const index = new Uint32Array(links.length * STEPS * RADIAL * 6);

        const from = this.#point(node, new THREE.Vector3());
        const to = new THREE.Vector3();
        const mid = new THREE.Vector3();
        const pt = new THREE.Vector3();
        const tangent = new THREE.Vector3();
        const normal = new THREE.Vector3();
        const binormal = new THREE.Vector3();
        const prevNormal = new THREE.Vector3();
        const scratch = new THREE.Vector3();
        const colFrom = new THREE.Color(DOMAIN_COLORS[this.tree.domain[node] % DOMAIN_COLORS.length]);
        // Thin enough to read as a thread at arm's length, thick enough to
        // survive being a few pixels wide from across the canopy.
        const radius = this.spherical.radius * 0.0017;

        let vp = 0;
        let ap = 0;
        let ip = 0;
        let base = 0;
        links.forEach(({ from: start, j: other, bridge, hang }) => {
            this.#point(hang ? start : node, from);
            this.#point(other, to);
            const colTo = new THREE.Color(DOMAIN_COLORS[this.tree.domain[other] % DOMAIN_COLORS.length]);
            const thick = radius * (hang ? 0.75 : 1);
            // Bow the arc away from the trunk so it reads over the canopy
            // instead of tunnelling through it.
            mid.copy(from).add(to).multiplyScalar(0.5);
            const outward = new THREE.Vector3(mid.x, 0, mid.z);
            if (outward.lengthSq() < 1e-6) outward.set(1, 0, 0);
            outward.normalize();
            // A floor on the bow: seriation puts near links a couple of
            // units away, and an unbowed arc that short is invisible.
            const separation = from.distanceTo(to);
            const lift = hang ? 0 : separation * 0.3;
            mid.addScaledVector(outward, lift * 0.6);
            mid.y += lift * 0.55;

            prevNormal.set(0, 0, 0);
            for (let s = 0; s <= STEPS; s++) {
                const t = s / STEPS;
                quadratic(from, mid, to, t, pt);
                quadraticTangent(from, mid, to, t, tangent).normalize();
                if (prevNormal.lengthSq() === 0) {
                    scratch.set(0, 1, 0);
                    if (Math.abs(tangent.dot(scratch)) > 0.92) scratch.set(1, 0, 0);
                    normal.copy(scratch).cross(tangent).normalize();
                } else {
                    normal.copy(prevNormal)
                        .addScaledVector(tangent, -prevNormal.dot(tangent)).normalize();
                }
                prevNormal.copy(normal);
                binormal.copy(tangent).cross(normal).normalize();
                const col = hang ? amber : colFrom.clone().lerp(colTo, t)
                    .multiplyScalar(bridge ? 1 : 0.5);
                for (let r = 0; r < RADIAL; r++) {
                    const a = (r / RADIAL) * Math.PI * 2;
                    position[vp] = pt.x + (normal.x * Math.cos(a) + binormal.x * Math.sin(a)) * thick;
                    position[vp + 1] = pt.y + (normal.y * Math.cos(a) + binormal.y * Math.sin(a)) * thick;
                    position[vp + 2] = pt.z + (normal.z * Math.cos(a) + binormal.z * Math.sin(a)) * thick;
                    color[vp] = col.r; color[vp + 1] = col.g; color[vp + 2] = col.b;
                    along[ap] = t;
                    still[ap] = hang ? 1 : 0;
                    vp += 3;
                    ap += 1;
                }
            }
            for (let s = 0; s < STEPS; s++) {
                for (let r = 0; r < RADIAL; r++) {
                    const a = base + s * RADIAL + r;
                    const b = base + s * RADIAL + ((r + 1) % RADIAL);
                    index[ip] = a; index[ip + 1] = a + RADIAL; index[ip + 2] = b;
                    index[ip + 3] = b; index[ip + 4] = a + RADIAL; index[ip + 5] = b + RADIAL;
                    ip += 6;
                }
            }
            base += (STEPS + 1) * RADIAL;
        });
        geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
        geometry.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
        geometry.setAttribute('aT', new THREE.BufferAttribute(along, 1));
        geometry.setAttribute('aStill', new THREE.BufferAttribute(still, 1));
        geometry.setIndex(new THREE.BufferAttribute(index, 1));
        geometry.computeBoundingSphere();
    }

    setDetail(detail) {
        this.dirty = true;
        this.detail = detail;
        this.#updateArcs();
    }

    // --- flight ---------------------------------------------------------
    // Every camera move is the same animation: ease target and orbit
    // together over a fixed duration. Nothing snaps, so the reader never
    // loses their place on the tree.
    focus(node, { distance, duration = 1000, shift } = {}) {
        const to = this.#point(node, new THREE.Vector3());
        const kind = this.tree.kind[node];
        const span = [200, 105, 75, 44, 24][kind] ?? 40;
        const radius = distance ?? span;
        const toTheta = this.desired.theta + 0.35;
        const nudge = shift === undefined ? this.focusShift(node) : shift;
        if (nudge) {
            // Push the camera target sideways (or up) by a fraction of the
            // view, so the thing being flown to lands in the part of the
            // screen the HUD is not covering.
            const height = 2 * radius * Math.tan((this.camera.fov * Math.PI) / 360);
            const right = new THREE.Vector3(Math.cos(toTheta), 0, -Math.sin(toTheta));
            to.addScaledVector(right, (nudge.x ?? 0) * height * this.camera.aspect);
            to.y += (nudge.y ?? 0) * height;
        }
        this.flight = {
            t: 0,
            duration,
            fromTarget: this.desired.target.clone(),
            toTarget: to,
            fromRadius: this.desired.radius,
            toRadius: radius,
            fromTheta: this.desired.theta,
            fromPhi: this.desired.phi,
            // Swing round just enough to see the node from a fresh angle
            // without disorienting: a tenth of a turn, never more.
            toTheta,
            toPhi: clamp(this.desired.phi * 0.9 + 0.13, 0.55, 1.45),
        };
        this.idle = 0;
    }

    // Framing that fits the tree on the screen it is actually on. The
    // canopy is far wider than it is tall, so fitting the width outright
    // would leave a phone showing a tiny tree in a field of black; the
    // width fit is allowed to overshoot the height fit by a third and no
    // more, and the reader pinches out from there.
    #fitRadius() {
        const half = Math.tan((this.camera.fov * Math.PI) / 360);
        const fitHeight = 62 / half;
        const fitWidth = 92 / (half * Math.max(this.camera.aspect, 0.2));
        return clamp(Math.max(fitHeight, Math.min(fitWidth, fitHeight * 1.35)) * 1.06,
            120, 340);
    }

    /** [x, y, z, distance, yaw, pitch]: the camera, for the address. */
    get camera6() {
        const d = this.desired;
        return [d.target.x, d.target.y, d.target.z, d.radius, d.theta, d.phi];
    }

    moveTo([x, y, z, distance, yaw, pitch], duration = 1100) {
        const d = this.desired;
        // the short way round
        const turn = Math.round((d.theta - yaw) / (Math.PI * 2)) * Math.PI * 2;
        this.idle = 0;
        this.velocity.theta = 0; this.velocity.phi = 0;
        this.flight = {
            t: duration ? 0 : 1, duration: duration || 1,
            fromTarget: d.target.clone(), toTarget: new THREE.Vector3(x, y, z),
            fromRadius: d.radius, toRadius: distance,
            fromTheta: d.theta, fromPhi: d.phi, toTheta: yaw + turn, toPhi: pitch,
        };
        if (!duration) {
            this.target.set(x, y, z);
            this.spherical = { radius: distance, theta: yaw + turn, phi: pitch };
        }
    }

    home() {
        this.idle = 0;
        this.flight = {
            t: 0,
            duration: 1200,
            fromTarget: this.desired.target.clone(),
            toTarget: new THREE.Vector3(0, 58, 0),
            fromRadius: this.desired.radius,
            toRadius: this.#fitRadius(),
            fromTheta: this.desired.theta,
            fromPhi: this.desired.phi,
            toTheta: this.desired.theta,
            toPhi: 1.3,
        };
    }

    // --- knowledge marks ------------------------------------------------
    applyMarks(getState) {
        this.dirty = true;
        const mark = this.leafGeometry.attributes.aMark;
        this.conceptIndices.forEach((node, i) => {
            mark.array[i] = getState(this.tree.pageid[node] ?? '');
        });
        mark.needsUpdate = true;
    }

    setEmphasis(value) {
        this.dirty = true;
        this.emphasis = value;
        this.leafMaterial.uniforms.uEmphasis.value = value;
        // Pull the woody structure back as well: in "what I know" mode the
        // marks should carry the picture, not the branches.
        this.branches.material.transparent = value > 0 || this.domainFilter !== null;
        this.branches.material.opacity = (this.domainFilter === null ? 1 : 0.5)
            * (1 - 0.62 * value);
        this.stems.material.opacity = (this.domainFilter === null ? 0.6 : 0.1)
            * (1 - 0.72 * value);
    }

    setDomainFilter(domain) {
        this.dirty = true;
        this.domainFilter = domain;
        const focus = this.leafGeometry.attributes.aFocus;
        this.conceptIndices.forEach((node, i) => {
            focus.array[i] = (domain === null || this.tree.domain[node] === domain) ? 1 : 0;
        });
        focus.needsUpdate = true;
        this.branches.material.opacity = (domain === null ? 1 : 0.5)
            * (1 - 0.62 * this.emphasis);
        this.branches.material.transparent = domain !== null || this.emphasis > 0;
        this.stems.material.opacity = (domain === null ? 0.6 : 0.1)
            * (1 - 0.72 * this.emphasis);
    }

    setStems(on) {
        this.showStems = on;
        this.stems.visible = on;
    }

    // --- frame ----------------------------------------------------------
    frame() {
        this.raf = requestAnimationFrame(this.frame);
        const dt = Math.min(this.clock.getDelta(), 0.05);
        this.idle += dt;

        if (this.flight) {
            this.flight.t += (dt * 1000) / this.flight.duration;
            const t = easeInOut(clamp(this.flight.t, 0, 1));
            this.desired.target.lerpVectors(this.flight.fromTarget, this.flight.toTarget, t);
            this.desired.radius = this.flight.fromRadius
                + (this.flight.toRadius - this.flight.fromRadius) * t;
            this.desired.theta = this.flight.fromTheta
                + (this.flight.toTheta - this.flight.fromTheta) * t;
            this.desired.phi = this.flight.fromPhi
                + (this.flight.toPhi - this.flight.fromPhi) * t;
            if (this.flight.t >= 1) this.flight = null;
        } else if (this.spin && !this.held && !this.pointers.size && this.idle > 3) {
            this.desired.theta += dt * 0.1;
        } else if (this.pointers.size === 0) {
            // Inertia: the orbit keeps drifting after the finger lifts.
            this.desired.theta += this.velocity.theta;
            this.desired.phi = clamp(this.desired.phi + this.velocity.phi, 0.12, Math.PI - 0.12);
            this.velocity.theta *= 0.90;
            this.velocity.phi *= 0.90;
        }

        // Critically-damped follow, so every input feels the same whether
        // it came from a wheel, a pinch, or a flight.
        const k = 1 - Math.exp(-dt * 9);
        this.spherical.radius += (this.desired.radius - this.spherical.radius) * k;
        this.spherical.theta += (this.desired.theta - this.spherical.theta) * k;
        this.spherical.phi += (this.desired.phi - this.spherical.phi) * k;
        this.target.lerp(this.desired.target, k);

        const { radius, theta, phi } = this.spherical;
        this.camera.position.set(
            this.target.x + radius * Math.sin(phi) * Math.sin(theta),
            this.target.y + radius * Math.cos(phi),
            this.target.z + radius * Math.sin(phi) * Math.cos(theta),
        );
        this.camera.lookAt(this.target);

        // Hover picking scans every leaf, so run it at a rate a hand can
        // actually produce rather than once per rendered frame.
        this.hoverClock = (this.hoverClock ?? 0) + dt;
        if (this.pointer && this.pointers.size === 0 && this.hoverClock > 0.04) {
            this.hoverClock = 0;
            const hit = this.pick(this.pointer.x, this.pointer.y);
            if (hit !== this.hovered) {
                this.hovered = hit;
                this.onHover(hit);
            }
        }

        if (this.selected >= 0) {
            const p = this.#point(this.selected, this.#scratchC ??= new THREE.Vector3());
            this.halo.position.copy(p);
            this.halo.scale.setScalar(radius * 0.009);
            this.halo.visible = true;
        } else {
            this.halo.visible = false;
        }

        // Draw only when something changed: the camera, the choice, a mark, or
        // the light moving along a chosen concept's links.
        const eye = `${radius.toFixed(4)},${theta.toFixed(5)},${phi.toFixed(5)},${this.target.x.toFixed(3)},${this.target.y.toFixed(3)},${this.target.z.toFixed(3)}`;
        const moving = eye !== this.eye;
        this.eye = eye;
        if (!moving && !this.dirty && this.selected < 0) return;
        this.dirty = false;
        this.arcMaterial.uniforms.uTime.value = this.still ? 0 : this.clock.elapsedTime;
        // Arc thickness is chosen for the viewing distance, so re-cut the
        // tubes once the camera has moved far enough for it to show.
        if (this.selected >= 0 && this.arcBuiltAt
            && Math.abs(Math.log(radius / this.arcBuiltAt)) > 0.35) {
            this.#updateArcs();
        }
        this.renderer.render(this.scene, this.camera);
        this.onCamera(this);
    }

    // --- projection helper for the label layer --------------------------
    project(node, out = {}) {
        const v = this.#point(node, new THREE.Vector3()).project(this.camera);
        const rect = this.size ?? { width: 1, height: 1 };
        out.x = (v.x + 1) * rect.width / 2;
        out.y = (1 - v.y) * rect.height / 2;
        out.visible = v.z > -1 && v.z < 1;
        out.depth = v.z;
        return out;
    }

    worldPosition(node) {
        return this.#point(node, new THREE.Vector3());
    }

    resize() {
        this.dirty = true;
        const width = this.container.clientWidth || 1;
        const height = this.container.clientHeight || 1;
        this.size = { width, height };
        this.camera.aspect = width / height;
        // The panel covers the left: centre the picture in what is left of it.
        const pad = this.leftPad ?? 0;
        this.camera.setViewOffset(width, height, -pad / 2, 0, width, height);
        this.camera.updateProjectionMatrix();
        // updateStyle must stay on. Suppressing it leaves the canvas with
        // no CSS size, so it lays out at its backing-buffer size — width
        // times the pixel ratio. On any retina display that is twice the
        // viewport, and the page shows a zoomed top-left corner of the
        // scene with picking offset to match.
        this.renderer.setSize(width, height);
        // Point sizes are in pixels, so they must track the viewport or
        // the canopy turns to soup on a phone and to dots on a desktop.
        this.leafMaterial.uniforms.uPixelScale.value = height * 1.05;
    }

    dispose() {
        cancelAnimationFrame(this.raf);
        this.renderer.dispose();
        this.branchGeometry.dispose();
        this.leafGeometry.dispose();
        this.renderer.domElement.remove();
        this.overlay.remove();
    }
}

// --- curve helpers ------------------------------------------------------
function bezier(p0, c1, c2, p1, t, out) {
    const u = 1 - t;
    const a = u * u * u;
    const b = 3 * u * u * t;
    const c = 3 * u * t * t;
    const d = t * t * t;
    return out.set(
        a * p0.x + b * c1.x + c * c2.x + d * p1.x,
        a * p0.y + b * c1.y + c * c2.y + d * p1.y,
        a * p0.z + b * c1.z + c * c2.z + d * p1.z,
    );
}

function bezierTangent(p0, c1, c2, p1, t, out) {
    const u = 1 - t;
    const a = 3 * u * u;
    const b = 6 * u * t;
    const c = 3 * t * t;
    return out.set(
        a * (c1.x - p0.x) + b * (c2.x - c1.x) + c * (p1.x - c2.x),
        a * (c1.y - p0.y) + b * (c2.y - c1.y) + c * (p1.y - c2.y),
        a * (c1.z - p0.z) + b * (c2.z - c1.z) + c * (p1.z - c2.z),
    );
}

function quadraticTangent(p0, c, p1, t, out) {
    const u = 1 - t;
    return out.set(
        2 * u * (c.x - p0.x) + 2 * t * (p1.x - c.x),
        2 * u * (c.y - p0.y) + 2 * t * (p1.y - c.y),
        2 * u * (c.z - p0.z) + 2 * t * (p1.z - c.z),
    );
}

function quadratic(p0, c, p1, t, out) {
    const u = 1 - t;
    return out.set(
        u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
        u * u * p0.y + 2 * u * t * c.y + t * t * p1.y,
        u * u * p0.z + 2 * u * t * c.z + t * t * p1.z,
    );
}
