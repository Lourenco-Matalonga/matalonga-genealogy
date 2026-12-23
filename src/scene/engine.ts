import { interpolateZoom } from 'd3-interpolate';
import { select } from 'd3-selection';
import { zoom, zoomIdentity, type D3ZoomEvent, type ZoomBehavior } from 'd3-zoom';
import { depthsFromLourenco } from '../domain/generation';
import { ID, isPresumedLiving, links, neighbors, people } from '../domain/graph';
import { HOUSES } from '../domain/houses';
import { givenName, initials, lifespan, shortName } from '../domain/names';
import { isVerified } from '../domain/provenance';
import { highway, highwayNodes, isSovereign, lourencoLine, mariaRitaLine, royalStatus } from '../domain/royal';
import type { Kinship } from '../domain/pathfinder';
import type { HouseId, Link, Person } from '../domain/schema';
import { astrolabe, depthAtRadius } from '../layout/astrolabe';
import { chronos, lifeEndX, placementYear, type Point } from '../layout/chronos';
import { TIMELINE_WIDTH } from '../layout/eraScale';
import { activeKinship, actions, useStore, type AppState, type View } from '../state/store';
import { homeArea, insetsFor, MAX_ZOOM, MIN_ZOOM, shotFor, TOUR, wholeShot, ZOOM_BAR, type Camera, type Insets, type Screen } from './camera';
import {
  clamp,
  easeInOut,
  easeOut,
  lerp,
  mix,
  pointOn,
  seeded,
  siblingCurve,
  straight,
  transformCurve,
  traceRoundedRect,
  type Curve,
} from './geometry';
import { chapterStep, igniteState, IGNITE_MS, isLit, travellers, type IgniteState } from './ignite';
import { placeLabels, type Box, type LabelCandidate, type Obstacle } from './labels';
import { GOLD, GOLD_CORE, houseColor, IVORY, MONO, PEARL, rgba, ROSE, SANS, SERIF, VOID } from './palette';
import { descentRoute, drawsShared, nodeRadius, pointOnRoute, sharedDescent, type Route } from './routes';
import { SkyRenderer } from './sky';
import { BODY, BODY_SPRITE_SIZE, bodySprite, drawGlow } from './sprites';

const MORPH_MS = 1100;
const MOBILE = 768;
/** In calm mode the tour does not run: it turns a page this often. */
const CALM_CHAPTER_MS = 4500;
const TAU = Math.PI * 2;
/** Label detail by zoom: landmarks only, then given names, then short names with years. */
const GIVEN_FROM = 0.3;
const FULL_FROM = 0.9;
/** Labels this close to the selected person give way to that person's relatives. */
const HUSH_RADIUS = 140;
/** Height of the desktop top bar: 16px of padding around its 38px tools. */
const TOP_BAR = 70;
const LANE_FONT = `600 13px ${SANS}`;

interface Node {
  person: Person;
  at: Point;
  from: Point;
  to: Point;
  radius: number;
  color: string;
  label: string;
  given: string;
  caption: string;
  living: boolean;
  crowned: boolean;
  alpha: number;
  labelAlpha: number;
  /** Last label anchor, tried first next frame so labels do not hop around. */
  anchor: number;
  phase: number;
}
interface Edge {
  link: Link;
  a: Node;
  b: Node;
  royal: boolean;
  /** Descents drawn along the same stem, and along the same branch, as this one. */
  stem: Edge[];
  branch: Edge[];
}
export interface Telemetry {
  ra: string;
  dec: string;
  depth: string;
  zoom: number;
}
interface Pill {
  n: Node;
  text: string;
  caption: string;
  px: number;
}
interface Comet {
  chain: readonly string[];
  /** Fractional index along the chain. */
  at: number;
  color: string;
  core: string;
}

/** First label anchor: the couple's names sit on their outer sides. */
const ANCHOR: Record<string, number> = { [ID.lourenco]: 3, [ID.mariaRita]: 2 };
/** The founder and the monarchs named from any distance, however far their label has to move. */
const MONARCHS: ReadonlySet<string> = new Set([
  ID.arnulf,
  ID.charlemagne,
  ID.guilhermeI,
  ID.afonsoHenriques,
  ID.afonsoIII,
  ID.dinis,
  ID.jaimeII,
]);
/** Those, and others worth naming from a distance where there is room. */
const LANDMARKS: ReadonlySet<string> = new Set([
  ...MONARCHS,
  ID.charlesMartel,
  ID.wifredo,
  ID.rollo,
  ID.jaimeI,
  ID.afonsoX,
  ID.leonorAquitania,
  ID.hughCapet,
  ID.sanchoIV,
  ID.albuquerque,
  ID.barbarossa,
  ID.fredericoII,
  ID.alexiosI,
  ID.alfredGreat,
  ID.elCid,
  ID.fulkV,
  ID.filipeAugusto,
  ID.rogerioII,
  ID.haroldoII,
  ID.olavoII,
  ID.vladimirGrande,
  ID.henriquePassarinheiro,
]);

/** Owns both canvases, the camera and the frame loop. React only writes to the store. */
export class SceneEngine {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sky: SkyRenderer;
  private readonly nodes = new Map<string, Node>();
  private readonly edges: Edge[];
  private readonly edgeBetween = new Map<string, Edge>();
  private readonly zoomer: ZoomBehavior<HTMLCanvasElement, unknown>;
  private readonly cleanup: (() => void)[] = [];

  private camera: Camera = { x: 0, y: 0, k: 0.5 };
  private width = 1;
  private height = 1;
  private dpr = 1;
  private safeBottom = 0;

  private state: AppState = useStore.getState();
  private kinship: Kinship | null = null;
  private pathNodes = new Set<string>();
  private pathLinks = new Set<string>();
  private focus = new Set<string>();
  private highway = highway(false);

  private morphStart = -Infinity;
  private chronosFrom = 0;
  private chronosTo = 0;
  private chronosAmount = 0;
  private flight: {
    start: number;
    ms: number;
    ease: (t: number) => number;
    goal: Camera;
    at: (t: number) => [number, number, number];
  } | null = null;
  /** How far into «Acender», or null outside it. */
  private igniteMs: number | null = null;
  /** While paused, the camera settles on the light and then belongs to the reader. */
  private igniteFollow = true;
  private calmPage = 0;
  private ignite: IgniteState | null = null;

  private hovered: string | null = null;
  private raf = 0;
  private last = 0;
  private time = 0;
  private dirty = true;
  private skyAge = Infinity;
  private skyCamera = '';
  private shownYear = 0;
  private readonly textWidths = new Map<string, number>();
  private readonly particles: { angle: number; speed: number; size: number; rose: boolean }[];

  readonly telemetry = new Set<(t: Telemetry) => void>();
  readonly year = new Set<(year: number) => void>();
  readonly igniteFrames = new Set<(s: IgniteState | null, ms: number) => void>();
  /** Drawn by the minimap component. */
  readonly afterFrame = new Set<() => void>();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    skyCanvas: HTMLCanvasElement,
  ) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D is unavailable');
    this.ctx = ctx;
    this.sky = new SkyRenderer(skyCanvas);

    const random = seeded(2025);
    this.particles = Array.from({ length: 60 }, (_, i) => ({
      angle: (i / 60) * TAU + random() * 0.2,
      speed: 0.45 + random() * 0.75,
      size: 3 + random() * 7,
      rose: i % 2 === 1,
    }));

    for (const p of people) {
      const at = this.layoutFor(this.state.view).get(p.id)!;
      this.nodes.set(p.id, {
        person: p,
        at,
        from: at,
        to: at,
        radius: nodeRadius(p.id),
        color: houseColor(p.house),
        label: shortName(p.id),
        given: givenName(p.id),
        caption: lifespan(p.id),
        living: isPresumedLiving(p),
        crowned: false,
        alpha: 0,
        labelAlpha: 0,
        anchor: ANCHOR[p.id] ?? 0,
        phase: random() * TAU,
      });
    }
    this.edges = links.map((link) => ({
      link,
      a: this.nodes.get(link.source)!,
      b: this.nodes.get(link.target)!,
      royal: false,
      stem: [],
      branch: [],
    }));
    const byLink = new Map(this.edges.map((e) => [e.link.id, e]));
    for (const e of this.edges) {
      const shared = sharedDescent.get(e.link.id);
      if (!shared) continue;
      e.stem = shared.stem.map((id) => byLink.get(id)!);
      e.branch = shared.branch.map((id) => byLink.get(id)!);
    }
    for (const e of this.edges)
      if (e.link.type === 'parent_child') this.edgeBetween.set(`${e.link.source}>${e.link.target}`, e);

    this.crown();

    this.zoomer = zoom<HTMLCanvasElement, unknown>()
      .scaleExtent([MIN_ZOOM, MAX_ZOOM])
      .filter((e: Event) => !(e instanceof MouseEvent && e.button !== 0) || e instanceof WheelEvent)
      .on('zoom', (e: D3ZoomEvent<HTMLCanvasElement, unknown>) => {
        this.camera = { x: e.transform.x, y: e.transform.y, k: e.transform.k };
        if (e.sourceEvent) {
          this.flight = null;
          this.igniteFollow = false;
          if (this.igniteMs !== null && !this.state.ignitePaused) actions.endIgnite();
        }
        this.dirty = true;
      });
    const surface = select(canvas).call(this.zoomer).on('dblclick.zoom', null);
    this.cleanup.push(() => surface.on('.zoom', null));

    this.chronosAmount = this.chronosTo = this.chronosFrom = this.state.view === 'chronos' ? 1 : 0;
    this.bindPointer();
    const observer = new ResizeObserver(() => this.resize());
    observer.observe(canvas);
    this.cleanup.push(() => observer.disconnect());
    this.cleanup.push(useStore.subscribe((s) => this.onState(s)));
    void document.fonts.ready.then(() => {
      this.dirty = true;
      this.skyAge = Infinity;
      this.textWidths.clear();
    });
    // Canvas text does not trigger font loading by itself.
    for (const font of [`500 14px ${SERIF}`, `10px ${MONO}`, '600 12px "Instrument Sans Variable"'])
      void document.fonts.load(font);

    this.resize();
    this.refreshFocus();
    this.jumpTo(this.openingShot());
    this.flyTo(this.restingShot(), this.state.motion ? 2200 : 0);
    if (this.state.igniting) this.startIgnite();
    this.raf = requestAnimationFrame(this.frame);
  }

  destroy(): void {
    cancelAnimationFrame(this.raf);
    for (const f of this.cleanup) f();
  }

  // ── Camera ────────────────────────────────────────────────────────────

  private get sideways(): boolean {
    return this.height <= 500 && window.matchMedia('(pointer: coarse)').matches;
  }
  private get mobile(): boolean {
    return this.width < MOBILE || this.sideways;
  }

  private get screen(): Screen {
    return { width: this.width, height: this.height, mobile: this.mobile, sideways: this.sideways, safeBottom: this.safeBottom };
  }
  private insets(): Insets {
    return insetsFor(this.state, this.screen);
  }
  private shotFor(points: readonly Point[], padding: number, maxK: number): Camera {
    return shotFor(points, padding, maxK, this.screen, this.insets());
  }
  private shotOf(ids: Iterable<string>, padding: number, maxK: number): Camera {
    return wholeShot([...ids].map(this.target), padding, maxK, this.screen, this.insets());
  }

  private readonly target = (id: string): Point => this.nodes.get(id)!.to;

  private homeShot(): Camera {
    if (this.state.view === 'chronos') {
      const i = this.insets();
      // Fill the height; open on the recent centuries, where most people are.
      const h = this.height - i.top - i.bottom - 60;
      const k = clamp(h / (chronos.height + 150), this.mobile ? 0.34 : 0.26, 0.9);
      return { k, x: this.width - i.right - (TIMELINE_WIDTH + 70) * k, y: i.top + 60 + 120 * k };
    }
    return this.shotFor(homeArea(this.screen), 0, 0.8);
  }

  private openingShot(): Camera {
    const s = this.homeShot();
    const i = this.insets();
    const cx = (i.left + this.width - i.right) / 2;
    const cy = (i.top + this.height - i.bottom) / 2;
    const f = 0.55;
    return { k: s.k * f, x: cx - (cx - s.x) * f, y: cy - (cy - s.y) * f };
  }

  /** Where the camera should settle for the current state. */
  private restingShot(): Camera {
    const s = this.state;
    if (this.pathNodes.size) return this.shotFor([...this.pathNodes].map(this.target), 90, 0.95);
    if (s.selected) return this.nodeShot(s.selected);
    if (s.view === 'atlas')
      return this.shotFor(
        people.filter((p) => p.house === s.atlasHouse && Math.abs(p.generation) < 9).map((p) => this.target(p.id)),
        160,
        0.8,
      );
    // A line or a house is always framed whole, to its furthest ancestor.
    if (s.royal && s.view === 'astrolabe') return this.shotOf(this.highway.nodes, 120, 0.9);
    if (s.soloHouse) return this.shotOf(people.filter((p) => p.house === s.soloHouse).map((p) => p.id), 120, 0.9);
    return this.homeShot();
  }

  private nodeShot(id: string): Camera {
    const p = this.target(id);
    const i = this.insets();
    const k = clamp(this.camera.k, this.mobile ? 0.7 : 0.75, 1.6);
    return {
      k,
      x: (i.left + this.width - i.right) / 2 - p.x * k,
      y: (i.top + this.height - i.bottom) / 2 - p.y * k,
    };
  }

  private jumpTo(c: Camera): void {
    this.zoomer.transform(select(this.canvas), zoomIdentity.translate(c.x, c.y).scale(c.k));
  }

  private flyTo(c: Camera, ms = 900, ease = easeInOut): void {
    if (ms <= 0 || !this.state.motion) {
      this.flight = null;
      this.jumpTo(c);
      return;
    }
    const cx = this.width / 2;
    const cy = this.height / 2;
    const view = (v: Camera): [number, number, number] => [
      (cx - v.x) / v.k,
      (cy - v.y) / v.k,
      this.width / v.k,
    ];
    this.flight = {
      start: performance.now(),
      ms,
      ease,
      goal: c,
      at: interpolateZoom(view(this.camera), view(c)),
    };
  }

  zoomBy(factor: number): void {
    const cx = this.width / 2;
    const cy = this.height / 2;
    // From where the camera is heading, so that quick presses add up.
    const from = this.flight?.goal ?? this.camera;
    const k = clamp(from.k * factor, MIN_ZOOM, MAX_ZOOM);
    const f = k / from.k;
    this.flyTo({ k, x: cx - (cx - from.x) * f, y: cy - (cy - from.y) * f }, 260);
  }
  /** Move the view by screen pixels: to the right and down when positive. */
  panBy(dx: number, dy: number): void {
    const from = this.flight?.goal ?? this.camera;
    // Quick at first, so that a held key glides instead of starting over at every repeat.
    this.flyTo({ k: from.k, x: from.x - dx, y: from.y - dy }, 260, easeOut);
  }
  recenter(): void {
    this.flyTo(this.homeShot(), 900);
  }
  focusOn(id: string): void {
    this.flyTo(this.nodeShot(id), 700);
  }
  /** Everyone in the mesh at once, from Benedita to Santo Arnulfo. */
  fitAll(): void {
    this.flyTo(this.shotOf(people.filter((p) => !this.hidden(p)).map((p) => p.id), 90, 0.9), 1100);
  }
  /** Centre a world point (minimap navigation). */
  centerAt(p: Point): void {
    const { k } = this.camera;
    this.flight = null;
    this.jumpTo({ k, x: this.width / 2 - p.x * k, y: this.height / 2 - p.y * k });
  }

  minimapData() {
    const { x, y, k } = this.camera;
    return {
      nodes: this.nodes.values(),
      viewport: { x: -x / k, y: -y / k, w: this.width / k, h: this.height / k },
    };
  }

  // ── State ─────────────────────────────────────────────────────────────

  private layoutFor(view: View): ReadonlyMap<string, Point> {
    return view === 'chronos' ? chronos.positions : astrolabe;
  }

  private onState(next: AppState): void {
    const prev = this.state;
    this.state = next;
    this.dirty = true;
    this.skyAge = Infinity;

    const pathChanged =
      prev.pathA !== next.pathA ||
      prev.pathB !== next.pathB ||
      prev.pathOpen !== next.pathOpen ||
      prev.verifiedOnly !== next.verifiedOnly;
    const wasChronos = prev.view === 'chronos';
    const isChronos = next.view === 'chronos';
    if (wasChronos !== isChronos) {
      const layout = this.layoutFor(next.view);
      for (const [id, n] of this.nodes) {
        n.from = n.at;
        n.to = layout.get(id)!;
      }
      this.chronosFrom = this.chronosAmount;
      this.chronosTo = isChronos ? 1 : 0;
      this.morphStart = next.motion ? performance.now() : -Infinity;
      this.hovered = null;
    }
    if (prev.verifiedOnly !== next.verifiedOnly || prev.igniting !== next.igniting) this.crown();
    this.refreshFocus();
    if (prev.motion !== next.motion) this.igniteFollow = true;

    if (next.igniting && !prev.igniting) return this.startIgnite();
    if (!next.igniting && prev.igniting) this.stopIgnite();

    const reframe =
      prev.view !== next.view ||
      pathChanged ||
      prev.selected !== next.selected ||
      prev.royal !== next.royal ||
      prev.soloHouse !== next.soloHouse ||
      (next.view === 'atlas' && prev.atlasHouse !== next.atlasHouse) ||
      (prev.igniting && !next.igniting);
    // Clearing a selection or filter leaves the camera where the reader put it.
    const cleared =
      prev.view === next.view && !next.selected && !this.pathNodes.size && !next.soloHouse && !next.royal;
    if (reframe && !(cleared && !prev.igniting))
      this.flyTo(this.restingShot(), prev.view !== next.view ? MORPH_MS : 950);
  }

  private refreshFocus(): void {
    const s = this.state;
    this.kinship = activeKinship(s);
    this.pathNodes = new Set(this.kinship?.steps.map((p) => p.id));
    this.pathLinks = new Set(this.kinship?.steps.flatMap((p) => (p.link ? [p.link.id] : [])));
    const near = s.selected ? neighbors(s.selected) : [];
    const shown = near.filter((n) => !(s.verifiedOnly && n.link.verification === 'disputed'));
    this.focus = new Set(s.selected ? [s.selected, ...shown.map((n) => n.id)] : []);
  }

  private hidden(p: Person): boolean {
    return this.state.verifiedOnly && !isVerified(p.verification);
  }

  private targetAlpha(n: Node): number {
    const s = this.state;
    const { person: p } = n;
    if (this.hidden(p)) return 0;
    let a = 1;
    if (s.igniting) a = highwayNodes.has(p.id) ? (this.lit(p.id) ? 1 : 0.4) : 0.1;
    else if (this.pathNodes.size) a = this.pathNodes.has(p.id) ? 1 : 0.13;
    else if (s.view === 'atlas') a = p.house === s.atlasHouse ? 0.55 : 0.1;
    else if (s.selected) a = this.focus.has(p.id) ? 1 : s.royal && this.highway.nodes.has(p.id) ? 0.7 : 0.32;
    else if (s.royal) a = this.highway.nodes.has(p.id) ? 1 : 0.16;
    else if (s.soloHouse) a = p.house === s.soloHouse ? 1 : 0.12;
    if (s.view === 'chronos' && placementYear(p.id) > s.scrubYear) a = Math.min(a, 0.1);
    return a;
  }

  private lit(id: string): boolean {
    return this.ignite !== null && isLit(this.ignite, id);
  }

  // ── Ignite ────────────────────────────────────────────────────────────

  /** Crowns and gold lines follow the filter, except in the tour, which tells the whole tradition. */
  private crown(): void {
    const verifiedOnly = this.state.verifiedOnly && !this.state.igniting;
    this.highway = highway(verifiedOnly);
    for (const [id, n] of this.nodes) n.crowned = id !== ID.benedita && royalStatus(id, verifiedOnly) === 'recorded';
    for (const e of this.edges) e.royal = this.highway.links.has(e.link.id);
  }

  private startIgnite(): void {
    this.flight = null;
    this.seekIgnite(0);
    const c = this.target(lourencoLine[0]!);
    const k = this.mobile ? 0.6 : 0.85;
    this.flyTo({ k, x: this.width / 2 - c.x * k, y: this.height / 2 - c.y * k }, 1600);
  }

  /** Move the tour to a moment, playing or paused. */
  seekIgnite(ms: number): void {
    if (!this.state.igniting) return;
    this.igniteMs = clamp(ms, 0, IGNITE_MS);
    this.igniteFollow = true;
    this.calmPage = 0;
    this.flight = null;
    this.dirty = true;
  }
  /** One chapter back or on. Nothing lies past either end. */
  stepIgnite(delta: -1 | 1): void {
    const ms = this.igniteMs === null ? null : chapterStep(this.igniteMs, delta);
    if (ms !== null) this.seekIgnite(ms);
  }
  toggleIgnitePause(): void {
    this.igniteFollow = true;
    actions.toggleIgnitePause();
  }

  private stopIgnite(): void {
    this.igniteMs = null;
    this.ignite = null;
    for (const f of this.igniteFrames) f(null, 0);
  }

  /** The tour's clock. It stands still while paused, and in calm mode it turns pages instead of running. */
  private playIgnite(elapsed: number): void {
    if (this.igniteMs === null || this.state.ignitePaused) return;
    if (this.state.motion) {
      this.igniteMs += elapsed;
      if (this.igniteMs >= IGNITE_MS) actions.endIgnite();
      return;
    }
    this.calmPage += elapsed;
    if (this.calmPage < CALM_CHAPTER_MS) return;
    if (chapterStep(this.igniteMs, 1) === null) actions.endIgnite();
    else this.stepIgnite(1);
  }

  private showIgnite(dt: number): void {
    if (this.igniteMs === null) return;
    const s = igniteState(this.igniteMs);
    this.ignite = s;
    for (const f of this.igniteFrames) f(s, this.igniteMs);
    this.emitYear(s.year);
    if (this.flight || !this.igniteFollow) return;

    const gold = this.pointOnChain(lourencoLine, s.gold);
    const rose = s.rose === null ? gold : this.pointOnChain(mariaRitaLine, s.rose);
    const i = this.insets();
    const w = this.width - i.left - i.right;
    const h = this.height - i.top - i.bottom;
    const spread = Math.max(Math.abs(gold.x - rose.x) / w, Math.abs(gold.y - rose.y) / h, 0.0001);
    // Move in over the last generations before Benedita.
    const closing = clamp((s.gold - (lourencoLine.length - 6)) / 5, 0, 1);
    const k = Math.min(0.62 / spread, lerp(this.mobile ? 0.5 : 0.72, this.mobile ? 0.95 : 1.25, closing));
    const mid = mix(gold, rose, 0.5);
    const want = { k, x: i.left + w / 2 - mid.x * k, y: i.top + h / 2 - mid.y * k };
    const f = this.state.motion ? 1 - Math.exp(-dt * 3.2) : 1;
    // Blend the world-space centre, not the translation, so zooming never swings the shot.
    const c = this.camera;
    const nk = lerp(c.k, want.k, f);
    const cx = this.width / 2;
    const cy = this.height / 2;
    const wx = lerp((cx - c.x) / c.k, (cx - want.x) / want.k, f);
    const wy = lerp((cy - c.y) / c.k, (cy - want.y) / want.k, f);
    this.jumpTo({ k: nk, x: cx - wx * nk, y: cy - wy * nk });
    const arrived = Math.abs(nk / want.k - 1) < 0.002 && Math.hypot(want.x - this.camera.x, want.y - this.camera.y) < 1;
    if (arrived && (this.state.ignitePaused || !this.state.motion)) this.igniteFollow = false;
  }

  private emitYear(year: number): void {
    if (year === this.shownYear) return;
    this.shownYear = year;
    for (const f of this.year) f(year);
  }

  // ── Input ─────────────────────────────────────────────────────────────

  private bindPointer(): void {
    const { canvas } = this;
    let down: { x: number; y: number; at: number; id: number } | null = null;
    const activePointers = new Set<number>();
    const local = (e: PointerEvent) => {
      const r = canvas.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const on = <K extends keyof HTMLElementEventMap>(type: K, f: (e: HTMLElementEventMap[K]) => void) => {
      canvas.addEventListener(type, f);
      this.cleanup.push(() => canvas.removeEventListener(type, f));
    };
    const onWin = <K extends keyof WindowEventMap>(type: K, f: (e: WindowEventMap[K]) => void) => {
      window.addEventListener(type, f);
      this.cleanup.push(() => window.removeEventListener(type, f));
    };
    on('pointerdown', (e) => {
      activePointers.add(e.pointerId);
      down = activePointers.size === 1 && e.button === 0 ? { ...local(e), at: e.timeStamp, id: e.pointerId } : null;
    });
    on('pointerup', (e) => {
      activePointers.delete(e.pointerId);
      const p = local(e);
      if (
        down?.id === e.pointerId &&
        Math.hypot(p.x - down.x, p.y - down.y) < 9 &&
        e.timeStamp - down.at < 600
      ) {
        const mouse = e.pointerType === 'mouse';
        // A fingertip covers about 44 points, so a tap may land 22 from the rim.
        const hit = this.hit(p, mouse ? 4 : 22);
        const { view, igniting, ignitePaused } = this.state;
        // While the tour stands still the reader may look around: only a person ends it.
        const looking = igniting && ignitePaused;
        if (hit) actions.reveal(hit);
        else if (view === 'atlas') actions.setView('astrolabe');
        else if (!looking) actions.select(null);
      }
      if (down?.id === e.pointerId) down = null;
    });
    on('pointercancel', (e) => {
      activePointers.delete(e.pointerId);
      if (down?.id === e.pointerId) down = null;
    });
    onWin('pointerup', (e) => {
      if (activePointers.delete(e.pointerId) && down?.id === e.pointerId) down = null;
    });
    onWin('pointercancel', (e) => {
      if (activePointers.delete(e.pointerId) && down?.id === e.pointerId) down = null;
    });
    onWin('blur', () => {
      activePointers.clear();
      down = null;
    });
    on('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const p = local(e);
      const hit = e.buttons ? null : this.hit(p, 4);
      canvas.style.cursor = hit ? 'pointer' : '';
      if (hit !== this.hovered) {
        this.hovered = hit;
        this.dirty = true;
      }
      this.emitTelemetry(p);
    });
    on('pointerleave', () => {
      this.hovered = null;
      this.dirty = true;
    });
  }

  private hit(p: Point, tolerance: number): string | null {
    let best: string | null = null;
    let bestGap = Infinity;
    for (const [id, n] of this.nodes) {
      if (this.hidden(n.person) || n.alpha < 0.08) continue;
      const s = this.project(n.at);
      // Prefer the nearest rim, so big nodes do not swallow small neighbours.
      const gap = Math.hypot(s.x - p.x, s.y - p.y) - this.screenRadius(n);
      if (gap < tolerance && gap < bestGap) {
        best = id;
        bestGap = gap;
      }
    }
    return best;
  }

  private emitTelemetry(p: Point): void {
    if (!this.telemetry.size) return;
    const wx = (p.x - this.camera.x) / this.camera.k;
    const wy = (p.y - this.camera.y) / this.camera.k;
    const bearing = ((Math.atan2(wy, wx) * 180) / Math.PI + 450) % 360;
    const depth = depthAtRadius(Math.hypot(wx, wy));
    const hours = Math.floor(bearing / 15);
    const minutes = Math.floor(((bearing / 15) % 1) * 60);
    const dec = clamp(90 - depth * 3.6, -90, 90);
    const two = (n: number) => String(n).padStart(2, '0');
    const t: Telemetry = {
      ra: `${two(hours)}h${two(minutes)}m`,
      dec: `${dec < 0 ? '−' : '+'}${Math.abs(dec).toFixed(1).padStart(4, '0').replace('.', ',')}°`,
      depth: `G${two(Math.round(depth))}`,
      zoom: this.camera.k,
    };
    for (const f of this.telemetry) f(t);
  }

  // ── Frame ─────────────────────────────────────────────────────────────

  private resize(): void {
    const { clientWidth, clientHeight } = this.canvas;
    if (!clientWidth || !clientHeight) return;
    const first = this.width === 1;
    const narrowed = !first && Math.abs(clientWidth - this.width) > 60;
    this.width = clientWidth;
    this.height = clientHeight;
    this.dpr = Math.min(window.devicePixelRatio || 1, this.mobile ? 1.5 : 2);
    this.canvas.width = Math.round(clientWidth * this.dpr);
    this.canvas.height = Math.round(clientHeight * this.dpr);
    this.safeBottom =
      parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-bottom-px')) || 0;
    this.dirty = true;
    this.skyAge = Infinity;
    if (narrowed) this.flyTo(this.restingShot(), 0);
  }

  private project(p: Point): Point {
    return { x: p.x * this.camera.k + this.camera.x, y: p.y * this.camera.k + this.camera.y };
  }
  private readonly toScreen = (p: Point): Point => this.project(p);
  private screenRadius(n: Node): number {
    // Chronos is a wider scene seen from further away, so specimens are drawn larger there.
    const grow = n.person.isAnchor ? 1.15 : 1.6;
    if (this.chronosAmount > 0)
      return Math.max(n.radius * this.camera.k * lerp(1, grow, this.chronosAmount), 2.4);
    return Math.max(n.radius * this.camera.k, n.radius * 0.11 + 0.9);
  }

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const elapsed = now - this.last;
    const dt = Math.min(elapsed / 1000, 0.05);
    this.last = now;
    if (this.state.motion) this.time += dt;

    this.playIgnite(elapsed);
    this.showIgnite(dt);
    if (this.flight) {
      const t = clamp((now - this.flight.start) / this.flight.ms, 0, 1);
      const [cx, cy, w] = this.flight.at(this.flight.ease(t));
      const k = this.width / w;
      this.jumpTo({ k, x: this.width / 2 - cx * k, y: this.height / 2 - cy * k });
      if (t >= 1) this.flight = null;
    }

    const m = clamp((now - this.morphStart) / MORPH_MS, 0, 1);
    const morphing = m < 1 || this.chronosAmount !== this.chronosTo;
    if (morphing) {
      const e = easeInOut(m);
      this.chronosAmount = m >= 1 ? this.chronosTo : lerp(this.chronosFrom, this.chronosTo, e);
      for (const n of this.nodes.values()) n.at = m >= 1 ? n.to : mix(n.from, n.to, e);
    }

    let settling = false;
    const ease = this.state.motion ? 1 - Math.exp(-dt * 9) : 1;
    for (const n of this.nodes.values()) {
      const goal = this.targetAlpha(n);
      if (Math.abs(goal - n.alpha) > 0.004) {
        n.alpha = lerp(n.alpha, goal, ease);
        settling = true;
      } else n.alpha = goal;
    }

    // Behind a page there is nothing to animate: draw only what changed.
    if ((!this.state.motion || this.covered) && !this.dirty && !settling && !morphing) return;
    this.dirty = false;
    this.drawSky(dt);
    this.draw();
    if (this.state.igniting) this.emitTelemetry({ x: this.width / 2, y: this.height / 2 });
    for (const f of this.afterFrame) f();
  };

  /** The Atlas, or the era feed on phones, lies over the whole mesh. */
  private get covered(): boolean {
    const { view, chronosMode } = this.state;
    return view === 'atlas' || (view === 'chronos' && chronosMode === 'feed' && this.mobile);
  }

  private drawSky(dt: number): void {
    // The backdrop follows the camera every frame but idles at about 12 fps.
    const { x, y, k } = this.camera;
    const key = `${x}|${y}|${k}|${this.chronosAmount}`;
    this.skyAge += dt;
    if (key === this.skyCamera && this.skyAge < 0.08) return;
    this.skyCamera = key;
    this.skyAge = 0;
    const s = this.state;
    this.sky.draw({
      width: this.width,
      height: this.height,
      dpr: this.mobile ? 1 : Math.min(this.dpr, 1.5),
      camera: this.camera,
      time: this.time,
      chronosAmount: this.chronosAmount,
      scrubYear: s.scrubYear,
      dim: s.view === 'atlas' ? 0.5 : 1,
      top: this.mobile ? (s.pathOpen ? 60 : 114) : 72,
      left: this.mobile ? 10 : s.pathOpen ? 400 : 22,
    });
  }

  private draw(): void {
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, this.width, this.height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (this.chronosAmount > 0.02) this.drawLifeBars();
    ctx.globalCompositeOperation = 'lighter';
    for (const e of this.edges) if (!e.royal) this.drawEdge(e);
    for (const e of this.edges) if (e.royal) this.drawEdge(e);
    this.drawConvergence();
    ctx.globalCompositeOperation = 'source-over';
    for (const n of this.nodes.values()) this.drawNode(n);
    ctx.globalCompositeOperation = 'lighter';
    for (const c of this.comets()) this.drawComet(c);
    if (this.ignite && this.ignite.bloom > 0) this.drawBloom(this.ignite.bloom);
    ctx.globalCompositeOperation = 'source-over';
    if (this.state.view !== 'atlas') this.drawLabels();
    this.drawLaneNames();
    ctx.globalAlpha = 1;
  }

  private onScreen(line: readonly Curve[], margin = 40): boolean {
    const points = line.flatMap((c) => [c.p0, c.c1, c.c2, c.p1]);
    const xs = points.map((p) => p.x);
    const ys = points.map((p) => p.y);
    return (
      Math.max(...xs) > -margin &&
      Math.min(...xs) < this.width + margin &&
      Math.max(...ys) > -margin &&
      Math.min(...ys) < this.height + margin
    );
  }

  /** Starts a path along one curve, or several that follow on. */
  private trace(...line: readonly Curve[]): void {
    const { ctx } = this;
    ctx.beginPath();
    ctx.moveTo(line[0]!.p0.x, line[0]!.p0.y);
    for (const c of line) ctx.bezierCurveTo(c.c1.x, c.c1.y, c.c2.x, c.c2.y, c.p1.x, c.p1.y);
  }

  private routeOf(e: Edge): Route {
    return descentRoute(e.link, e.a.at, e.b.at, this.chronosAmount);
  }

  /** How brightly a link shows, and whether it is being pointed out. */
  private emphasis(e: Edge): { alpha: number; active: boolean } {
    const { selected, verifiedOnly } = this.state;
    // The tour follows doubtful links too: it tells the whole tradition, and its cards say what is proven.
    const shown = !verifiedOnly || isVerified(e.link.verification) || (this.state.igniting && e.link.verification === 'disputed');
    if (!shown) return { alpha: 0, active: false };
    const onPath = this.pathLinks.has(e.link.id);
    const touchesSelected = selected !== null && (e.link.source === selected || e.link.target === selected);
    let alpha = Math.min(e.a.alpha, e.b.alpha);
    if (this.pathLinks.size && !onPath) alpha = Math.min(alpha, 0.12);
    if (selected && !touchesSelected && !onPath) alpha = Math.min(alpha, 0.34);
    return { alpha, active: onPath || touchesSelected || this.hovered === e.link.source || this.hovered === e.link.target };
  }

  /** Of the descents that share a stem or a branch, the one that draws it: the most prominent, or else the first. */
  private leads(e: Edge, others: readonly Edge[]): boolean {
    const ranked = (o: Edge) => {
      const { alpha, active } = this.emphasis(o);
      return { id: o.link.id, rank: alpha * (active ? 2 : 1) + (o.royal ? 0.01 : 0) };
    };
    return drawsShared(ranked(e), others.map(ranked));
  }

  private drawEdge(e: Edge): void {
    const { ctx } = this;
    const { alpha, active } = this.emphasis(e);
    if (alpha < 0.015) return;
    const size = clamp(this.camera.k * 1.25, 0.55, 1.6);
    if (e.link.type === 'parent_child') return this.drawDescent(e, alpha, size, active);

    const { at: from } = e.a;
    const { at: to } = e.b;
    const world = e.link.type === 'sibling' ? siblingCurve(from, to, this.chronosAmount) : straight(from, to);
    const curve = transformCurve(world, this.toScreen);
    if (!this.onScreen([curve])) return;
    switch (e.link.type) {
      case 'marriage':
        return this.drawHelix(curve, Math.hypot(curve.p1.x - curve.p0.x, curve.p1.y - curve.p0.y), alpha, size);
      case 'sibling':
        ctx.setLineDash([2 * size, 6 * size]);
        ctx.strokeStyle = e.a.color;
        ctx.globalAlpha = alpha * (active ? 0.95 : 0.6);
        ctx.lineWidth = 1.7 * size;
        this.trace(curve);
        ctx.stroke();
        return ctx.setLineDash([]);
      case 'heritage_branch': {
        ctx.setLineDash([5 * size, 6 * size]);
        ctx.strokeStyle = IVORY;
        ctx.globalAlpha = alpha * 0.5;
        ctx.lineWidth = 1.2 * size;
        this.trace(curve);
        ctx.stroke();
        ctx.setLineDash([]);
        // An open ring at the midpoint: a reference, not a descent.
        const mid = pointOn(curve, 0.5);
        ctx.beginPath();
        ctx.arc(mid.x, mid.y, 3.5 * size, 0, TAU);
        ctx.stroke();
      }
    }
  }

  private drawDescent(e: Edge, alpha: number, size: number, active: boolean): void {
    const route = this.routeOf(e).map((c) => transformCurve(c, this.toScreen));
    const whole: [Point, Point] = [route[0]!.p0, route[route.length - 1]!.p1];
    const [stem, branch] = route;
    if (!stem || !branch) return this.drawLine(e, route, whole, alpha, size, active);
    // A part shared with brothers and sisters, or with the other parent, is drawn once. On the way to Chronos the
    // lines part, and each fades in as its own.
    const [first, last] = [e.stem, e.branch].map((others) => (this.leads(e, others) ? 1 : this.chronosAmount));
    if (first === last) return this.drawLine(e, route, whole, alpha * first!, size, active);
    this.drawLine(e, [stem], whole, alpha * first!, size, active);
    this.drawLine(e, [branch], whole, alpha * last!, size, active);
  }

  /** Draws one or both parts of a descent, coloured by where they lie between the parent and the child. */
  private drawLine(
    e: Edge,
    line: readonly Curve[],
    [parent, child]: [Point, Point],
    alpha: number,
    size: number,
    active: boolean,
  ): void {
    if (alpha < 0.015 || !this.onScreen(line)) return;
    const { ctx, state: s } = this;
    const royalNow = e.royal && (s.royal || s.igniting);
    const reached = !s.igniting || (this.lit(e.link.source) && this.lit(e.link.target));
    let stroke: string | CanvasGradient = e.a.color;
    if (e.royal) stroke = GOLD;
    else if (e.a.color !== e.b.color) {
      const g = ctx.createLinearGradient(parent.x, parent.y, child.x, child.y);
      g.addColorStop(0.15, e.a.color);
      g.addColorStop(0.85, e.b.color);
      stroke = g;
    }
    const boost = active || (royalNow && reached) ? 1 : e.royal ? 0.72 : 0.6;
    // Broken, and with nothing flowing along it: this descent is contested.
    const disputed = e.link.verification === 'disputed';
    if (disputed) ctx.setLineDash([7 * size, 7 * size]);
    ctx.strokeStyle = stroke;
    this.trace(...line);
    ctx.lineWidth = (royalNow && reached ? 13 : 8) * size;
    ctx.globalAlpha = alpha * 0.1 * boost;
    ctx.stroke();
    ctx.lineWidth = (royalNow && reached ? 5.5 : 3.6) * size;
    ctx.globalAlpha = alpha * 0.22 * boost;
    ctx.stroke();
    ctx.lineWidth = (e.royal ? 1.7 : 1.25) * size;
    ctx.globalAlpha = alpha * boost;
    if (e.royal && reached) ctx.strokeStyle = royalNow ? GOLD_CORE : GOLD;
    ctx.stroke();
    if (disputed) return ctx.setLineDash([]);

    // Base-pair pulses stream from parent to child.
    const length = line.reduce((sum, c) => sum + Math.hypot(c.p1.x - c.p0.x, c.p1.y - c.p0.y), 0);
    const [head, tail] = line;
    const route: Route = tail ? [head!, tail] : [head!];
    if (!s.motion || s.igniting || length < 26 || alpha < 0.2) return;
    const speed = active || royalNow ? 140 : 60;
    const count = clamp(Math.round(length / 150), 1, 5);
    const color = e.royal ? GOLD : e.b.color;
    for (let i = 0; i < count; i++) {
      const t = ((this.time * speed) / length + i / count + e.a.phase) % 1;
      const p = pointOnRoute(route, t);
      const q = pointOnRoute(route, Math.min(t + 0.015, 1));
      const fade = Math.sin(Math.PI * t) * alpha * (active || royalNow ? 1 : 0.75);
      ctx.globalAlpha = fade;
      drawGlow(ctx, color, p.x, p.y, (active || e.royal ? 9 : 7) * size);
      const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
      const nx = (-(q.y - p.y) / d) * 3.4 * size;
      const ny = ((q.x - p.x) / d) * 3.4 * size;
      ctx.strokeStyle = GOLD_CORE;
      ctx.lineWidth = 1.3 * size;
      ctx.beginPath();
      ctx.moveTo(p.x - nx, p.y - ny);
      ctx.lineTo(p.x + nx, p.y + ny);
      ctx.stroke();
    }
  }

  private drawHelix(c: Curve, length: number, alpha: number, size: number): void {
    const { ctx } = this;
    ctx.strokeStyle = PEARL;
    if (length < 30) {
      ctx.globalAlpha = alpha * 0.5;
      ctx.lineWidth = 1;
      this.trace(c);
      return ctx.stroke();
    }
    const dx = (c.p1.x - c.p0.x) / length;
    const dy = (c.p1.y - c.p0.y) / length;
    const amplitude = clamp(7 * size, 3, 10);
    const turns = Math.max(1.5, Math.round(length / (34 * size)) / 2);
    const drift = this.time * 0.15 * TAU;
    const at = (t: number, side: 1 | -1): Point => {
      const swell = Math.min(1, Math.sin(Math.PI * t) * 2.4);
      const w = Math.sin(t * turns * TAU + drift) * amplitude * swell * side;
      return { x: c.p0.x + dx * length * t - dy * w, y: c.p0.y + dy * length * t + dx * w };
    };
    const steps = clamp(Math.round(length / 6), 12, 64);
    ctx.lineWidth = 0.8 * size;
    ctx.globalAlpha = alpha * 0.3;
    ctx.beginPath();
    for (let i = 2; i < steps - 1; i += 2) {
      const p = at(i / steps, 1);
      const q = at(i / steps, -1);
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(q.x, q.y);
    }
    ctx.stroke();
    for (const side of [1, -1] as const) {
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const p = at(i / steps, side);
        if (i) ctx.lineTo(p.x, p.y);
        else ctx.moveTo(p.x, p.y);
      }
      ctx.lineWidth = 4 * size;
      ctx.globalAlpha = alpha * 0.08;
      ctx.stroke();
      ctx.lineWidth = 1.2 * size;
      ctx.globalAlpha = alpha * (side === 1 ? 0.85 : 0.5);
      ctx.stroke();
    }
    if (this.camera.k > 0.8 && length > 50) {
      const mid = pointOn(c, 0.5);
      const r = 5.5 * size;
      ctx.globalCompositeOperation = 'source-over';
      ctx.fillStyle = VOID;
      ctx.globalAlpha = alpha * 0.85;
      ctx.beginPath();
      ctx.arc(mid.x, mid.y, r * 2.1, 0, TAU);
      ctx.fill();
      ctx.lineWidth = 1.5 * size;
      ctx.globalAlpha = alpha;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(mid.x + side * r * 0.55 * dx, mid.y + side * r * 0.55 * dy, r, 0, TAU);
        ctx.stroke();
      }
      ctx.globalCompositeOperation = 'lighter';
    }
  }

  private drawLifeBars(): void {
    const { ctx } = this;
    for (const n of this.nodes.values()) {
      if (n.alpha < 0.05) continue;
      const p = this.project(n.at);
      if (p.y < -20 || p.y > this.height + 20) continue;
      const end = lifeEndX(n.person.id);
      const reach = (end !== null ? end - n.to.x : 74) * this.camera.k;
      if (p.x + reach < 0 || p.x > this.width) continue;
      const g = ctx.createLinearGradient(p.x, 0, p.x + reach, 0);
      g.addColorStop(0, rgba(n.color, 0.5));
      // An unrecorded death fades out instead of ending.
      g.addColorStop(1, rgba(n.color, end !== null ? 0.4 : 0));
      ctx.globalAlpha = n.alpha * this.chronosAmount;
      ctx.fillStyle = g;
      ctx.fillRect(p.x, p.y - 1.5, reach, 3);
      if (end !== null) ctx.fillRect(p.x + reach - 1, p.y - 5, 2, 10);
    }
  }

  private drawConvergence(): void {
    const n = this.nodes.get(ID.benedita)!;
    if (n.alpha < 0.05) return;
    const p = this.project(n.at);
    const r = this.screenRadius(n);
    const { ctx } = this;
    const beat = this.state.motion ? this.time : 0.6;
    ctx.globalAlpha = n.alpha * 0.5;
    drawGlow(ctx, GOLD, p.x, p.y, r * (3.6 + 0.4 * Math.sin(beat * 1.57)));
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 3; i++) {
      const t = (beat * 0.25 + i / 3) % 1;
      ctx.globalAlpha = n.alpha * (1 - t) * 0.55;
      ctx.strokeStyle = i % 2 ? ROSE : GOLD;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * (1.25 + t * 1.9), 0, TAU);
      ctx.stroke();
    }
  }

  private drawNode(n: Node): void {
    if (n.alpha < 0.02) return;
    const { ctx, state: s } = this;
    const id = n.person.id;
    const p = this.project(n.at);
    let r = this.screenRadius(n);
    if (p.x < -r * 4 || p.y < -r * 4 || p.x > this.width + r * 4 || p.y > this.height + r * 4) return;
    const selected = s.selected === id;
    const strong = selected || this.hovered === id;
    if (n.living && s.motion) r *= 1 + 0.045 * Math.sin((this.time / 4) * TAU + n.phase);

    ctx.globalAlpha = n.alpha * (strong ? 0.8 : 0.34);
    drawGlow(ctx, this.highway.nodes.has(id) && (s.royal || s.igniting) ? GOLD : n.color, p.x, p.y, r * (strong ? 3.6 : 2.8));

    if (r < 3.6) {
      ctx.globalAlpha = n.alpha;
      ctx.fillStyle = n.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.8, 0, TAU);
      ctx.fill();
    } else {
      const size = (BODY_SPRITE_SIZE * r) / BODY;
      // Mask links behind translucent, dimmed bodies.
      ctx.globalAlpha = Math.min(1, n.alpha * 1.6);
      ctx.drawImage(bodySprite(n.person.house, n.person.verification), p.x - size / 2, p.y - size / 2, size, size);
      ctx.globalAlpha = n.alpha;
      if (r > 13) {
        ctx.fillStyle = IVORY;
        ctx.font = `500 ${r * 0.72}px ${SERIF}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(initials(id), p.x, p.y + r * 0.05);
      } else {
        ctx.fillStyle = n.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, r * 0.24, 0, TAU);
        ctx.fill();
      }
      if (n.crowned && r > 6) {
        ctx.fillStyle = GOLD;
        for (const i of [-1, 0, 1]) {
          const a = -Math.PI / 2 + i * 0.34;
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(a) * r * 1.52, p.y + Math.sin(a) * r * 1.52, Math.max(1, r * (i ? 0.085 : 0.115)), 0, TAU);
          ctx.fill();
        }
      }
    }
    if (strong) {
      ctx.strokeStyle = IVORY;
      ctx.lineWidth = 1.2;
      ctx.globalAlpha = selected ? 0.95 : 0.55;
      const q = r * 1.75 + 3;
      const turn = selected && s.motion ? this.time * 0.35 : 0;
      for (let i = 0; i < 4; i++) {
        const a = turn + (i * Math.PI) / 2 + 0.35;
        ctx.beginPath();
        ctx.arc(p.x, p.y, q, a, a + 0.85);
        ctx.stroke();
      }
    }
  }

  // ── Comets ────────────────────────────────────────────────────────────

  private pointOnChain(chain: readonly string[], at: number): Point {
    const i = clamp(Math.floor(at), 0, chain.length - 2);
    const t = clamp(at - i, 0, 1);
    const from = chain[i]!;
    const to = chain[i + 1]!;
    const down = this.edgeBetween.get(`${from}>${to}`);
    if (down) return pointOnRoute(this.routeOf(down), t);
    const up = this.edgeBetween.get(`${to}>${from}`);
    if (up) return pointOnRoute(this.routeOf(up), 1 - t);
    return mix(this.nodes.get(from)!.at, this.nodes.get(to)!.at, t);
  }

  private comets(): Comet[] {
    const g = this.ignite;
    if (g) {
      if (g.bloom > 0 || g.gold <= 0) return [];
      return travellers(g).map(({ chain, at, side }) => ({
        chain,
        at,
        color: side === 'gold' ? GOLD : ROSE,
        core: GOLD_CORE,
      }));
    }
    const chain = this.kinship?.steps.map((p) => p.id);
    if (!chain || chain.length < 2 || !this.state.motion) return [];
    const hops = chain.length - 1;
    // Long lineages travel faster, with a short rest at the end of each pass.
    const seconds = clamp(hops * 0.42, 1.6, 9);
    const t = ((this.time % (seconds + 0.7)) / seconds) * hops;
    return t >= hops ? [] : [{ chain, at: t, color: GOLD, core: GOLD_CORE }];
  }

  private drawComet(c: Comet): void {
    const { ctx } = this;
    const tail = 2.6;
    const segments = 34;
    let previous: Point | null = null;
    for (let i = 0; i <= segments; i++) {
      const at = c.at - tail * (1 - i / segments);
      if (at < 0) continue;
      const p = this.project(this.pointOnChain(c.chain, at));
      if (previous) {
        const f = (i / segments) ** 2;
        ctx.strokeStyle = c.color;
        ctx.beginPath();
        ctx.moveTo(previous.x, previous.y);
        ctx.lineTo(p.x, p.y);
        ctx.globalAlpha = f * 0.3;
        ctx.lineWidth = 3 + 9 * f;
        ctx.stroke();
        ctx.globalAlpha = f * 0.95;
        ctx.lineWidth = 0.8 + 2.4 * f;
        ctx.stroke();
      }
      previous = p;
    }
    if (!previous) return;
    ctx.globalAlpha = 1;
    drawGlow(ctx, c.color, previous.x, previous.y, 40);
    drawGlow(ctx, c.core, previous.x, previous.y, 17);
  }

  private drawBloom(t: number): void {
    const { ctx } = this;
    const p = this.project(this.nodes.get(ID.benedita)!.at);
    const reach = Math.min(this.width, this.height) * 0.46;
    const out = easeOut(t);
    ctx.globalAlpha = (1 - t) ** 2 * 0.9;
    drawGlow(ctx, GOLD_CORE, p.x, p.y, 40 + reach * 0.7 * out);
    for (const [delay, color] of [
      [0, GOLD],
      [0.12, ROSE],
    ] as const) {
      const q = clamp((t - delay) / (1 - delay), 0, 1);
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.5 * (1 - q) + 0.5;
      ctx.globalAlpha = (1 - q) * 0.8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20 + reach * easeOut(q), 0, TAU);
      ctx.stroke();
    }
    for (const s of this.particles) {
      const d = 24 + reach * s.speed * out;
      const a = s.angle + t * 0.35;
      const x = p.x + Math.cos(a) * d;
      const y = p.y + Math.sin(a) * d;
      ctx.globalAlpha = (1 - t) ** 1.4;
      ctx.strokeStyle = s.rose ? ROSE : GOLD;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x - Math.cos(a) * 22 * (1 - t), y - Math.sin(a) * 22 * (1 - t));
      ctx.stroke();
      drawGlow(ctx, s.rose ? ROSE : GOLD, x, y, s.size * (1.6 - t));
    }
  }

  // ── Labels ────────────────────────────────────────────────────────────

  private isPathEnd(id: string): boolean {
    const { pathOpen, pathA, pathB } = this.state;
    return pathOpen && (id === pathA || id === pathB);
  }

  private labelPriority(n: Node): number {
    const { person: p } = n;
    const s = this.state;
    if (p.id === s.selected || p.id === this.hovered) return 1000;
    if (this.isPathEnd(p.id)) return 900;
    let score = n.labelAlpha > 0.4 ? 25 : 0;
    if (p.isAnchor) score += 300;
    if (this.focus.has(p.id) || this.pathNodes.has(p.id)) score += 220;
    if (isSovereign(p.id)) score += 130;
    if (LANDMARKS.has(p.id)) score += MONARCHS.has(p.id) ? 200 : 120;
    // Lourenço's own line reads outwards from the centre.
    const depth = depthsFromLourenco.get(p.id);
    if (depth !== undefined) score += Math.max(0, 180 - 60 * depth);
    if (highwayNodes.has(p.id)) score += 30;
    return score - Math.abs(p.generation);
  }

  /** How far a name may move from its node to find room. */
  private labelReach({ person: { id, isAnchor } }: Node): number {
    if (this.focus.has(id) || this.isPathEnd(id)) return 4;
    if (this.camera.k < GIVEN_FROM && (isAnchor || MONARCHS.has(id))) return 12;
    if (isAnchor || LANDMARKS.has(id)) return 3;
    if ((depthsFromLourenco.get(id) ?? 9) <= 2) return 3;
    return this.pathNodes.has(id) ? 1 : 0;
  }

  /** Screen areas covered by floating chrome. */
  private chromeBoxes(): Box[] {
    const { state: s, width: w, height: h } = this;
    // The tour's title card, and its controls from edge to edge below.
    if (s.igniting) {
      const base = h - this.safeBottom;
      if (this.sideways) return [[0, base - 230, 324, h], [0, base - TOUR.row, w, h]];
      return this.mobile ? [[0, base - TOUR.phone, w, h]] : [[0, h - 330, 680, h], [0, h - TOUR.row - 32, w, h]];
    }
    const i = this.insets();
    if (this.mobile) {
      const covered = s.dossierExpanded || (s.view === 'chronos' && s.chronosMode === 'feed' && !s.selected);
      if (covered) return [[0, 0, w, h]];
      const boxes: Box[] = [[0, 0, w, i.top + (s.view === 'chronos' ? 74 : -2)], [0, h - i.bottom - (s.legendOpen ? h * 0.66 : 0), w, h]];
      if (s.view === 'astrolabe' && !s.selected && !s.pathOpen) boxes.push([w - ZOOM_BAR.width, h - i.bottom - ZOOM_BAR.height, w, h]);
      return boxes;
    }
    const boxes: Box[] = [[0, 0, w, TOP_BAR]];
    if (s.pathOpen) boxes.push([0, 0, 400, h]);
    if (s.selected) boxes.push([w - 412, 0, w, h]);
    if (s.view === 'chronos') boxes.push([0, 0, w, 158], [0, h - 112, w, h]);
    else {
      boxes.push([0, h - 44, s.pathOpen ? 730 : 620, h]);
      if (!s.pathOpen) boxes.push([0, 76, 310, 380], [0, h - 164, 270, h]);
    }
    return boxes;
  }

  private textWidth(text: string, font: string): number {
    const key = `${font}|${text}`;
    let w = this.textWidths.get(key);
    if (w === undefined) {
      this.ctx.font = font;
      w = this.ctx.measureText(text).width;
      this.textWidths.set(key, w);
    }
    return w;
  }

  /** What a person's label says at this zoom, or null if it should not compete for space. */
  private labelFor(n: Node, p: Point, timeline: boolean): Pill | null {
    const { state: s, camera } = this;
    const id = n.person.id;
    const chosenHere = id === s.selected || id === this.hovered;
    const end = this.isPathEnd(id);
    const strong = chosenHere || end;
    const near = this.focus.has(id) || this.pathNodes.has(id) || (s.soloHouse !== null && n.person.house === s.soloHouse);
    if (!strong && !near) {
      const chosen = s.selected ? this.project(this.nodes.get(s.selected)!.at) : null;
      if (chosen && Math.hypot(p.x - chosen.x, p.y - chosen.y) < HUSH_RADIUS) return null;
      const landmark = n.person.isAnchor || LANDMARKS.has(id);
      if (camera.k < (timeline ? 0.3 : GIVEN_FROM) && !landmark) return null;
    }
    // Half a phone screen has no room for two full names, and the Traçador spells them out below.
    const brief = this.mobile && end && !chosenHere;
    const roomy = !brief && (strong || timeline);
    const full = roomy || camera.k >= FULL_FROM;
    const years = roomy || (full && (!this.mobile || this.focus.has(id)));
    const main = strong || n.person.isAnchor;
    return { n, text: full ? n.label : n.given, caption: years ? n.caption : '', px: main ? 14.5 : 13 };
  }

  private drawLabels(): void {
    const { state: s } = this;
    const timeline = this.chronosAmount > 0.5;
    const obstacles: Obstacle[] = [...this.chromeBoxes(), ...this.laneTags().map((t) => t.box)].map((box) => ({ box }));
    const pills = new Map<string, Pill>();
    const candidates: LabelCandidate[] = [];
    const { top, bottom } = this.insets();
    for (const n of this.nodes.values()) {
      const id = n.person.id;
      const p = this.project(n.at);
      const r = this.screenRadius(n);
      const inside = p.x > -80 && p.x < this.width + 80 && p.y > top - 30 && p.y < this.height + 30;
      // Faint people take no space.
      if (inside && n.alpha >= 0.1) obstacles.push({ disc: { x: p.x, y: p.y, r } });
      const pill = inside && n.alpha >= 0.3 ? this.labelFor(n, p, timeline) : null;
      if (pill) {
        const w = Math.max(
          this.textWidth(pill.text, `500 ${pill.px}px ${SERIF}`),
          pill.caption ? this.textWidth(pill.caption, `10px ${MONO}`) : 0,
        );
        const chosen = id === s.selected;
        const gap = chosen || id === this.hovered ? r * 0.75 + 9 : r * 0.24 + 4;
        const onScreen = p.x > 0 && p.x < this.width && p.y > top && p.y < this.height - bottom;
        pills.set(id, pill);
        candidates.push({
          id,
          x: p.x,
          y: p.y,
          r,
          w: w + 15,
          h: pill.px + (pill.caption ? 21 : 8),
          gap,
          gapAbove: n.crowned ? Math.max(gap, r * 0.66 + 4) : gap,
          score: this.labelPriority(n),
          anchor: n.anchor,
          reach: this.labelReach(n),
          pinned: (chosen || this.isPathEnd(id)) && onScreen,
        });
      } else {
        n.labelAlpha = 0;
      }
    }
    const placed = placeLabels(candidates, obstacles, { width: this.width, height: this.height });
    const shown = new Set(placed.map((l) => l.id));
    for (const c of candidates) {
      const pill = pills.get(c.id)!;
      // A label that lost its place goes at once: fading out, it would lie under its successor.
      if (!shown.has(c.id)) pill.n.labelAlpha = 0;
    }
    // Every leader goes under every pill, so none is drawn across a name.
    const { ctx } = this;
    ctx.lineWidth = 1;
    for (const { id, anchor, leader } of placed) {
      const { n } = pills.get(id)!;
      n.anchor = anchor;
      n.labelAlpha = s.motion ? lerp(n.labelAlpha, 1, 0.2) : 1;
      if (!leader) continue;
      ctx.globalAlpha = n.labelAlpha * Math.min(1, n.alpha);
      ctx.strokeStyle = rgba(n.color, 0.7);
      ctx.beginPath();
      ctx.moveTo(leader[0].x, leader[0].y);
      ctx.lineTo(leader[1].x, leader[1].y);
      ctx.stroke();
    }
    for (const { id, box } of placed) this.drawPill(pills.get(id)!, box);
  }

  /** Obsidian pill with the house's bar on its left edge, so names never run into the filaments. */
  private drawPill(pill: Pill, box: Box): void {
    const { ctx } = this;
    const { n, text, caption, px } = pill;
    const [x, y, right, bottom] = box;
    const w = right - x;
    const h = bottom - y;
    const alpha = n.labelAlpha * Math.min(1, n.alpha);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 1;
    traceRoundedRect(ctx, x, y, w, h, 3);
    ctx.fillStyle = rgba(VOID, 0.82);
    ctx.fill();
    ctx.strokeStyle = rgba(n.color, 0.34);
    ctx.stroke();
    ctx.textBaseline = 'middle';
    ctx.fillStyle = n.color;
    ctx.fillRect(x, y + 2, 2, h - 4);
    ctx.textAlign = 'left';
    ctx.fillStyle = IVORY;
    ctx.font = `500 ${px}px ${SERIF}`;
    ctx.fillText(text, x + 8, y + (px + 8) / 2 + 0.5);
    if (!caption) return;
    ctx.font = `10px ${MONO}`;
    ctx.globalAlpha = alpha * 0.72;
    ctx.fillText(caption, x + 8, bottom - 9);
  }

  /** House names on the timeline: pinned to the left edge, over whatever scrolls beneath them. */
  private laneTags(): { house: HouseId; name: string; box: Box }[] {
    if (this.chronosAmount <= 0.5) return [];
    const left = this.mobile ? 10 : this.state.pathOpen ? 412 : 22;
    const i = this.insets();
    const ceiling = i.top + 82;
    const floor = this.height - i.bottom;
    return chronos.lanes.flatMap(({ house, top: laneTop, height }) => {
      const top = laneTop * this.camera.k + this.camera.y;
      const y = clamp(top + 15, ceiling, top + height * this.camera.k - 12);
      if (y > floor || y < ceiling) return [];
      const { name } = HOUSES[house];
      const box: Box = [left, y - 11, left + this.textWidth(name, LANE_FONT) + 22, y + 11];
      return [{ house, name, box }];
    });
  }

  private drawLaneNames(): void {
    const { ctx } = this;
    const alpha = clamp(this.chronosAmount * 2 - 1, 0, 1);
    for (const { house, name, box: [x, y, right, bottom] } of this.laneTags()) {
      ctx.globalAlpha = alpha * 0.86;
      ctx.fillStyle = VOID;
      ctx.fillRect(x, y, right - x, bottom - y);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = houseColor(house);
      ctx.fillRect(x, y, 2, bottom - y);
      ctx.fillStyle = IVORY;
      ctx.font = LANE_FONT;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(name, x + 11, (y + bottom) / 2 + 0.5);
    }
  }
}
