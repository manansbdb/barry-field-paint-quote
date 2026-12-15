import config from './config.json';
import { MAKES, modelsFor } from './data/models';
import { htmlLang, translate } from './i18n';
import { edgesFor, pinForEdge } from './pricing/edges';
import { buildQuote, heroExampleInput, pricing, type Finish, type QuoteResult } from './pricing/engine';
import { downloadQuotePdf } from './quote/pdf';
import { formatMoney, mailtoHref, quoteMessage, vatPercent, whatsappHref } from './quote/text';
import type { BodyStyle, MarkTool, StageApi, Stroke, ViewPreset } from './scene/types';
import { readIrishPlate } from './vehicle/plate';

type Step = 'home' | 'vehicle' | 'damage' | 'quote' | 'contact' | 'book';
type Defect = 'scratch' | 'deepScratch' | 'chip' | 'dent' | 'scuff' | 'crack' | 'peelingClear';
type MarkSize = 'S' | 'M' | 'L';
const DEFECTS: Defect[] = ['scratch', 'deepScratch', 'chip', 'dent', 'scuff', 'crack', 'peelingClear'];
const SIZES: MarkSize[] = ['S', 'M', 'L'];
const PANELS = ['bonnet', 'roof', 'bootTailgate', 'frontBumper', 'rearBumper', 'frontWingL', 'frontDoorL', 'rearDoorL', 'rearQuarterL', 'mirrorL', 'sillL', 'frontWingR', 'frontDoorR', 'rearDoorR', 'rearQuarterR', 'mirrorR', 'sillR', 'wheels'];
const PRESETS: ViewPreset[] = ['threeQuarter', 'side', 'front', 'rear', 'top'];
const SWATCHES = ['#d01218', '#1f4fa3', '#f4f5f7', '#16181d', '#9aa3af', '#3e4650', '#1f6b45', '#c4a15a', '#f3e6cf'];
const WHOLE = ['fullRespraySameColour', 'colourChange', 'paintCorrectionFull', 'ceramicCoating'] as const;

interface Photo { id: string; name: string; url: string; file: File }
interface PanelJob {
  defect: Defect;
  size: MarkSize;
  strokes: Stroke[];
  photos: Photo[];
  snapshot: string | null;
  mapShot: string | null;
}
interface WheelJob {
  count: number;
  service: 'kerbRepairPaint' | 'diamondCut';
  finish: string;
  aquaBlast: boolean;
  photos: Photo[];
}
interface State {
  step: Step;
  payer: '' | 'private' | 'insurance';
  registration: string;
  make: string;
  model: string;
  year: number;
  body: BodyStyle;
  bodyLocked: boolean;
  mileage: string;
  color: string;
  paintCode: string;
  finish: Finish;
  name: string;
  phone: string;
  email: string;
  panels: Record<string, PanelJob>;
  panelOrder: string[];
  activePanel: string | null;
  wheels: WheelJob | null;
  wholeCar: string[];
  reply: 'whatsapp' | 'call' | 'email';
  day: string;
  time: string;
  notes: string;
  consent: boolean;
  ref: string;
  extraPhotos: Photo[];
  tool: MarkTool;
  paused: boolean;
}

const state: State = {
  step: 'home',
  payer: '',
  registration: '',
  make: '',
  model: '',
  year: 2019,
  body: 'hatchback',
  bodyLocked: false,
  mileage: '',
  color: '#d01218',
  paintCode: '',
  finish: 'metallic',
  name: '',
  phone: '',
  email: '',
  panels: {},
  panelOrder: [],
  activePanel: null,
  wheels: null,
  wholeCar: [],
  reply: 'whatsapp',
  day: '',
  time: '09:00',
  notes: '',
  consent: false,
  ref: makeRef(),
  extraPhotos: [],
  tool: 'pen',
  paused: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
};

let gl: StageApi | null = null;
let lastAnnounce = '';

const t = (key: string, vars?: Record<string, string | number>) => translate(key, vars);
const vatLabel = () => t('quote.vat', { rate: vatPercent() });
const esc = (value: string) => value.replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch] || ch));
const safeHex = (value: string) => (/^#[0-9a-fA-F]{6}$/.test(value) ? value : '#d01218');

function makeRef(): string {
  const d = new Date();
  return `BF-${String(d.getFullYear()).slice(2)}${String(d.getMonth() + 1).padStart(2, '0')}-${String(1000 + Math.floor(Math.random() * 9000))}`;
}

function panelLabel(id: string): string {
  if (state.body === 'van' && id === 'rearDoorL') return t('panels.slidingL');
  if (state.body === 'van' && id === 'rearDoorR') return t('panels.slidingR');
  return t(`panels.${id}`);
}

function toInput() {
  return {
    payer: state.payer || 'private' as const,
    finish: state.finish,
    panels: state.panelOrder.filter((id) => state.panels[id]).map((id) => ({
      panelId: id,
      defect: state.panels[id].defect,
      size: state.panels[id].size,
      marks: state.panels[id].strokes.flatMap((stroke) => stroke.points),
    })),
    wheels: state.wheels ? {
      count: state.wheels.count,
      service: state.wheels.service,
      customColour: state.wheels.finish === 'custom',
      aquaBlast: state.wheels.aquaBlast,
    } : null,
    wholeCar: [...state.wholeCar],
  };
}

function currentQuote(): QuoteResult {
  return buildQuote(toInput());
}

function marksRecord(): Record<string, Stroke[]> {
  return Object.fromEntries(state.panelOrder.map((id) => [id, state.panels[id]?.strokes ?? []]));
}

function photoCount(): number {
  return state.extraPhotos.length + state.panelOrder.reduce((sum, id) => sum + (state.panels[id]?.photos.length ?? 0), 0) + (state.wheels?.photos.length ?? 0);
}

function snapshotCount(): number {
  return state.panelOrder.filter((id) => state.panels[id]?.snapshot || state.panels[id]?.mapShot).length;
}

export function boot(): void {
  const params = new URLSearchParams(location.search);
  if (params.get('fresh') !== '1') restore();
  state.step = stepFromHash();
  document.body.classList.toggle('is-paused', state.paused);
  document.body.append(stageNode(), dialogNode(), announcer());
  render();
  document.body.addEventListener('click', onClick);
  document.body.addEventListener('input', onInput);
  document.body.addEventListener('change', onChange);
  document.body.addEventListener('submit', onSubmit);
  document.body.addEventListener('focusout', onBlur);
  document.body.addEventListener('invalid', onInvalid, true);
  window.addEventListener('popstate', () => {
    state.step = stepFromHash();
    render();
  });
  const launch = () => { void bootGL(); };
  if ('requestIdleCallback' in window) window.requestIdleCallback(launch, { timeout: 900 });
  else globalThis.setTimeout(launch, 250);
}

function stepFromHash(): Step {
  const name = location.hash.replace(/^#\/?/, '');
  if (name === 'vehicle' || name === 'damage' || name === 'quote' || name === 'contact' || name === 'book') return name;
  return 'home';
}

function stepIndex(step: Step): number {
  return ['home', 'vehicle', 'damage', 'quote', 'contact', 'book'].indexOf(step);
}

function go(step: Step, direction?: 'forward' | 'backward') {
  const dir = direction || (stepIndex(step) >= stepIndex(state.step) ? 'forward' : 'backward');
  const apply = () => {
    state.step = step;
    const hash = step === 'home' ? '#/' : `#/${step}`;
    if (location.hash !== hash) history.pushState({ step }, '', hash);
    render();
    document.getElementById('content')?.focus();
  };
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const start = document.startViewTransition?.bind(document);
  if (reduced || !start) { apply(); return; }
  try { start({ update: apply, types: [dir] }); } catch { start(apply); }
}

function render(): void {
  const activeId = document.activeElement instanceof HTMLElement ? document.activeElement.id : '';
  const stage = document.getElementById('stage');
  if (stage) document.body.appendChild(stage);
  const app = document.getElementById('app');
  if (!app) return;
  app.innerHTML = shell(page());
  const slot = document.querySelector('[data-stage-slot]');
  const liveStage = stage || stageNode();
  if (slot) {
    slot.appendChild(liveStage);
    liveStage.hidden = false;
  } else {
    liveStage.hidden = true;
  }
  document.body.classList.toggle('has-hud', state.step !== 'home');
  document.documentElement.lang = htmlLang();
  document.title = t(`meta.${state.step}`);
  syncStage(false);
  refreshHud();
  bindMarkCanvas();
  hydrateImages();
  if (activeId) document.getElementById(activeId)?.focus();
}

function shell(main: string): string {
  return `${header()}<main>${main}</main>${state.step === 'home' ? '' : hud()}${footer()}`;
}

function header(): string {
  const links = ['services', 'how', 'finishes', 'contact'].map((id) => `<li><a href="#${id}" data-action="section" data-section="${id}">${esc(t(`nav.${id}`))}</a></li>`).join('');
  return `<a class="skip-link" href="#content">${esc(t('nav.skip'))}</a>
  <header class="site-header">
    <a href="#/" data-action="home" aria-label="${esc(t('nav.home'))}">${logo()}</a>
    <nav aria-label="${esc(t('nav.primary'))}">
      <button type="button" class="btn-ghost menu-btn" data-action="menu" aria-expanded="false" aria-controls="site-nav">${esc(t('nav.menu'))}</button>
      <ul id="site-nav" class="nav-links">${links}</ul>
    </nav>
    <div class="header-actions">
      <button type="button" class="btn-primary" data-action="start">${esc(t('nav.quote'))}</button>
    </div>
  </header>`;
}

function logo(): string {
  return `<svg class="logo" viewBox="0 0 250 48" role="img" aria-label="${esc(t('a11y.logo'))}">
    <rect width="48" height="48" rx="8" fill="#12161C"/>
    <rect width="48" height="8" fill="#FFC400"/>
    <rect y="40" width="48" height="8" fill="#E31B23"/>
    <text x="24" y="32" text-anchor="middle" fill="#fff" font-size="18" font-style="italic" font-weight="800" font-family="Inter, sans-serif">BF</text>
    <text x="58" y="20" fill="#F4F5F7" font-size="15" font-weight="800" font-family="Inter, sans-serif">Barry Field</text>
    <text x="58" y="38" fill="#FFC400" font-size="11" font-weight="700" letter-spacing="1.4" font-family="Inter, sans-serif">CRASH REPAIRS · CORK</text>
  </svg>`;
}

function footer(): string {
  const phone = config.whatsappConfigured ? config.whatsappNumber : config.whatsappPlaceholderLabel;
  return `<footer class="wrap footer-grid" id="contact">
    <div>${logo()}<p class="muted">${esc(t('footer.blurb'))}</p><p class="muted">${esc(t('footer.privacy'))}</p></div>
    <div><h2>${esc(t('footer.visit'))}</h2><p>${esc(config.address.line1)}<br>${esc(config.address.city)}, ${esc(config.address.region)}<br>Eircode ${esc(config.address.eircode)}</p><p>${esc(t('footer.near'))}</p>
      <p><a href="${esc(config.mapsUrl)}">${esc(t('footer.visit'))}</a><br><a href="${esc(config.instagram)}">Instagram</a></p></div>
    <div><h2>${esc(t('footer.hours'))}</h2>
      <p class="hours-row"><span>${esc(t('footer.week'))}</span><span>09:00–17:30</span></p>
      <p class="hours-row"><span>${esc(t('footer.sat'))}</span><span>09:00–13:00</span></p>
      <p class="hours-row"><span>${esc(t('footer.sun'))}</span><span>${esc(t('footer.closed'))}</span></p></div>
    <div><h2>${esc(t('footer.whatsapp'))}</h2><p>${esc(t('footer.placeholder', { number: phone }))}</p><p>${esc(t('footer.emailPlaceholder', { email: config.emailConfigured ? config.email : config.emailPlaceholderLabel }))}</p><p class="muted">${esc(t('footer.rights'))}</p><p class="muted">${esc(t('footer.models'))}</p></div>
  </footer>`;
}

function hud(): string {
  return `<aside class="live-hud glass" aria-live="polite">
    <div><p class="kicker" id="hud-kicker">${esc(t('hud.live'))}</p><p id="hud-note" class="muted"></p></div>
    <strong id="live-total" data-testid="live-total" data-mode="empty" data-cents="">${esc(t('hud.empty'))}</strong>
  </aside>`;
}

function page(): string {
  if (state.step === 'vehicle') return vehiclePage();
  if (state.step === 'damage') return damagePage();
  if (state.step === 'quote') return quotePage();
  if (state.step === 'contact') return contactPage();
  if (state.step === 'book') return bookPage();
  return homePage();
}

function homePage(): string {
  const hero = buildQuote(heroExampleInput);
  const total = formatMoney(hero.totals?.total ?? 0);
  const cards = [
    ['sprayTitle', 'sprayBody'],
    ['panelTitle', 'panelBody'],
    ['wheelTitle', 'wheelBody'],
    ['aquaTitle', 'aquaBody'],
  ].map(([title, body]) => `<article class="card glass"><h3>${esc(t(`services.${title}`))}</h3><p>${esc(t(`services.${body}`))}</p></article>`).join('');
  const steps = [1, 2, 3, 4].map((n) => `<article class="step glass"><p class="num">0${n}</p><h3>${esc(t(`how.s${n}t`))}</h3><p>${esc(t(`how.s${n}b`))}</p></article>`).join('');
  const finishes = ['solid', 'metallic', 'pearl', 'matte'].map((id) => `<article class="finish glass"><h3>${esc(t(`finishes.${id}`))}</h3><p>${esc(t(`finishes.${id}Body`))}</p></article>`).join('');
  return `<section class="wrap hero">
      <div class="hero-copy">
        <p class="kicker">${esc(t('hero.kicker'))}</p>
        <h1 id="content" tabindex="-1">${esc(t('hero.title'))}</h1>
        <p class="lede">${esc(t('hero.lede'))}</p>
        <div class="actions">
          <button type="button" class="btn-primary" data-action="start">${esc(t('hero.start'))}</button>
          <a class="btn-wa" data-testid="whatsapp" href="${esc(whatsappHref(t('hero.photos')))}">${esc(t('hero.photos'))}</a>
        </div>
        <ul class="trust"><li>${esc(t('hero.free'))}</li><li>${esc(t('hero.vat', { rate: vatPercent() }))}</li><li>Eircode ${esc(config.address.eircode)}</li></ul>
      </div>
      <div class="hero-visual">
        <div class="stage-slot" data-stage-slot></div>
        <aside class="estimate-card glass">
          <p class="kicker">${esc(t('hero.live'))} · ${esc(t('hero.items', { n: 3 }))}</p>
          <strong>${esc(total)}</strong>
          <p>${esc(t('hero.example'))}</p>
          <p>${esc(t('hero.calloutDoor'))}</p>
          <p>${esc(t('hero.calloutBonnet'))}</p>
          <p>${esc(t('hero.calloutWheels'))}</p>
        </aside>
      </div>
    </section>
    <section class="wrap section" id="services"><p class="kicker">${esc(t('services.kicker'))}</p><h2>${esc(t('services.title'))}</h2><div class="cards">${cards}</div></section>
    <section class="wrap section" id="how"><p class="kicker">${esc(t('how.kicker'))}</p><h2>${esc(t('how.title'))}</h2><div class="steps">${steps}</div></section>
    <section class="wrap section" id="finishes"><p class="kicker">${esc(t('finishes.kicker'))}</p><h2>${esc(t('finishes.title'))}</h2><div class="finish-row">${finishes}</div></section>`;
}

function stepper(): string {
  const items = ['vehicle', 'damage', state.payer === 'insurance' ? 'contact' : 'quote', 'book'] as const;
  return `<ol class="stepper" aria-label="${esc(t('steps.label'))}">${items.map((id, index) => {
    const on = state.step === id || (id === 'contact' && state.step === 'contact') || (id === 'quote' && state.step === 'quote');
    const done = stepIndex(state.step) > stepIndex(id === 'contact' ? 'contact' : id);
    return `<li class="${on ? 'on' : ''} ${done ? 'done' : ''}"><span>${index + 1}</span> ${esc(t(`steps.${id}`))}</li>`;
  }).join('')}</ol>`;
}

function vehiclePage(): string {
  const years = Array.from({ length: 29 }, (_, i) => 2026 - i).map((year) => `<option ${year === state.year ? 'selected' : ''}>${year}</option>`).join('');
  const bodies = (['hatchback', 'saloon', 'estate', 'suv', 'van'] as BodyStyle[]).map((id) => `<label class="choice"><input type="radio" name="body" value="${id}" ${state.body === id ? 'checked' : ''}>${esc(t(`body.${id}`))}</label>`).join('');
  const finishes = (['solid', 'metallic', 'pearl3', 'matte'] as Finish[]).map((id) => `<label class="choice"><input type="radio" name="finish" value="${id}" ${state.finish === id ? 'checked' : ''}>${esc(t(`finish.${id}`))}</label>`).join('');
  const swatches = SWATCHES.map((hex) => `<button type="button" class="swatch" data-action="color" data-color="${hex}" style="background:${hex}" aria-pressed="${state.color.toLowerCase() === hex}" aria-label="${hex}"></button>`).join('');
  return `<section class="wrap section"><div class="stepper-wrap">${stepper()}</div>
    <h1 id="content" tabindex="-1">${esc(t('vehicle.title'))}</h1>
    <div class="layout">
      <form class="form-card glass" id="vehicle-form" novalidate>
        <fieldset><legend>${esc(t('vehicle.payLegend'))}</legend>
          <div class="choices">
            <label class="choice"><input type="radio" name="payer" value="private" ${state.payer === 'private' ? 'checked' : ''} required>${esc(t('vehicle.private'))}</label>
            <label class="choice"><input type="radio" name="payer" value="insurance" ${state.payer === 'insurance' ? 'checked' : ''}>${esc(t('vehicle.insurance'))}</label>
          </div>
          <p id="insurance-note" class="banner" ${state.payer === 'insurance' ? '' : 'hidden'}>${esc(t('vehicle.insuranceNote'))}</p>
          <p class="error" id="pay-error">${esc(t('errors.pay'))}</p>
        </fieldset>
        <div class="field">
          <label for="reg">${esc(t('vehicle.reg'))}</label>
          <span class="hint" id="reg-hint">${esc(t('vehicle.regHint'))}</span>
          <div class="plate"><span class="plate-band" aria-hidden="true">IRL</span>
            <input id="reg" name="registration" required minlength="2" maxlength="16" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-describedby="reg-hint" data-error="reg-error" value="${esc(state.registration)}">
          </div>
          <p class="error" id="reg-error">${esc(t('errors.reg'))}</p>
        </div>
        <div class="grid-2">
          <div class="field"><label for="make">${esc(t('vehicle.make'))}</label>
            <input id="make" name="make" required list="makes" value="${esc(state.make)}" data-error="make-error" aria-describedby="make-error">
            <datalist id="makes">${MAKES.map((make) => `<option value="${esc(make.name)}"></option>`).join('')}</datalist>
            <p class="error" id="make-error">${esc(t('errors.make'))}</p>
          </div>
          <div class="field"><label for="year">${esc(t('vehicle.year'))}</label><select id="year" name="year">${years}</select></div>
        </div>
        <div class="field"><label for="model">${esc(t('vehicle.model'))}</label>
          <input id="model" name="model" required value="${esc(state.model)}" data-error="model-error">
          <div id="model-chips" class="chips">${chipsHtml()}</div>
          <p class="error" id="model-error">${esc(t('errors.model'))}</p>
        </div>
        <fieldset><legend>${esc(t('vehicle.body'))}</legend><span class="hint">${esc(t('vehicle.bodyHint'))}</span><div class="choices">${bodies}</div></fieldset>
        <div class="field"><label for="mileage">${esc(t('vehicle.mileage'))} <span class="hint">${esc(t('common.optional'))}</span></label>
          <span class="hint" id="mile-hint">${esc(t('vehicle.mileageHint'))}</span>
          <input id="mileage" name="mileage" inputmode="numeric" min="0" aria-describedby="mile-hint" value="${esc(state.mileage)}">
        </div>
        <fieldset><legend>${esc(t('vehicle.colour'))}</legend><div class="swatches">${swatches}<label class="choice">${esc(t('vehicle.custom'))}<input id="custom-color" type="color" value="${safeHex(state.color)}"></label></div>
          <p data-testid="colour-readout">${esc(safeHex(state.color))} · ${esc(t(`finish.${state.finish}`))}</p>
        </fieldset>
        <div class="field"><label for="paint-code">${esc(t('vehicle.paintCode'))}</label>
          <span class="hint" id="paint-hint">${esc(t('vehicle.paintHint'))}</span>
          <input id="paint-code" name="paintCode" aria-describedby="paint-hint" value="${esc(state.paintCode)}">
        </div>
        <fieldset><legend>${esc(t('vehicle.finish'))}</legend><div class="choices">${finishes}</div><p class="hint">${esc(t('vehicle.clearcoat'))}</p></fieldset>
        <h2>${esc(t('vehicle.about'))}</h2>
        ${personFields()}
        <button class="btn-primary" type="submit">${esc(t('vehicle.continue'))}</button>
      </form>
      <div class="stage-slot" data-stage-slot></div>
    </div>
  </section>`;
}

function personFields(): string {
  return `<div class="field"><label for="name">${esc(t('vehicle.name'))}</label>
      <input id="name" name="name" required minlength="2" autocomplete="name" value="${esc(state.name)}" data-error="name-error">
      <p class="error" id="name-error">${esc(t('errors.name'))}</p></div>
    <div class="grid-2">
      <div class="field"><label for="phone">${esc(t('vehicle.phone'))}</label>
        <span class="hint" id="phone-hint">${esc(t('vehicle.phoneHint'))}</span>
        <input id="phone" name="phone" type="tel" required minlength="6" autocomplete="tel" inputmode="tel" placeholder="+353 87 123 4567" aria-describedby="phone-hint" value="${esc(state.phone)}" data-error="phone-error">
        <p class="error" id="phone-error">${esc(t('errors.phone'))}</p></div>
      <div class="field"><label for="email">${esc(t('vehicle.email'))}</label>
        <span class="hint" id="email-hint">you@example.com</span>
        <input id="email" name="email" type="email" required autocomplete="email" aria-describedby="email-hint" data-error="email-error" value="${esc(state.email)}">
        <p class="error" id="email-error">${esc(t('errors.email'))}</p></div>
    </div>`;
}

function chipsHtml(): string {
  return modelsFor(state.make).map((model) => `<button type="button" class="chip" data-action="model" data-model="${esc(model.name)}" data-body="${model.body}" aria-pressed="${state.model === model.name}">${esc(model.name)}</button>`).join('');
}

function damagePage(): string {
  return `<section class="wrap section">
    ${stepper()}
    <h1 id="content" tabindex="-1">${esc(t('damage.title'))}</h1>
    <p class="lede">${esc(t('damage.lead'))}</p>
    <div class="layout damage">
      <div>
        <div class="stage-slot tall" data-stage-slot></div>
        <h2>${esc(t('damage.list'))}</h2>
        <div class="panel-list" id="panel-list">${PANELS.map((id) => {
          const on = id === 'wheels' ? !!state.wheels : !!state.panels[id];
          return `<button type="button" data-action="panel" data-panel="${id}" aria-pressed="${on}">${esc(panelLabel(id))}</button>`;
        }).join('')}</div>
        <h2>${esc(t('damage.wholeTitle'))}</h2>
        <p>${esc(t('damage.wholeBody'))}</p>
        <div class="choices">${WHOLE.map((id) => `<label class="choice"><input type="checkbox" name="whole" value="${id}" ${state.wholeCar.includes(id) ? 'checked' : ''}>${esc(t(`whole.${id}`))} — ${esc(t('whole.note'))}</label>`).join('')}</div>
      </div>
      <div class="side-card glass" id="editor">${editorHtml()}</div>
    </div>
    <p class="error" id="panels-error" hidden>${esc(t('errors.panels'))}</p>
    <div class="btn-row">
      <button type="button" class="btn-ghost" data-action="back" data-step="vehicle">${esc(t('common.back'))}</button>
      <button type="button" class="btn-primary" data-action="continue-damage">${esc(t(currentQuote().assessment ? 'damage.continueContact' : 'damage.continueQuote'))}</button>
    </div>
  </section>`;
}

function editorHtml(): string {
  const id = state.activePanel;
  if (!id) return `<p>${esc(t('damage.lead'))}</p><div id="live-lines"></div>`;
  if (id === 'wheels' && state.wheels) return wheelEditor();
  const job = state.panels[id];
  if (!job) return '';
  const defects = DEFECTS.map((defect) => `<label class="choice"><input type="radio" name="defect" value="${defect}" ${job.defect === defect ? 'checked' : ''}><span><strong>${esc(t(`defects.${defect}`))}</strong><br><span class="hint">${esc(t(`defects.${defect === 'peelingClear' ? 'peelingHint' : `${defect}Hint`}`))}</span></span></label>`).join('');
  const sizes = SIZES.map((size) => `<label class="choice"><input type="radio" name="size" value="${size}" ${job.size === size ? 'checked' : ''}>${esc(t(`sizes.${size}`))} <span class="hint">${esc(t(`sizes.${size}Hint`))}</span></label>`).join('');
  const tools = (['pen', 'pin', 'orbit'] as MarkTool[]).map((tool) => `<label class="choice"><input type="radio" name="tool" value="${tool}" ${state.tool === tool ? 'checked' : ''}>${esc(t(`damage.${tool === 'pen' ? 'draw' : tool === 'pin' ? 'pin' : 'orbit'}`))}</label>`).join('');
  const seen = new Set<string>();
  const pins = [`<button type="button" class="chip" data-action="pin" data-pin="centre">${esc(t('damage.centre'))}</button>`];
  edgesFor(id).forEach((edge) => {
    if (seen.has(edge.neighbour)) return;
    seen.add(edge.neighbour);
    const point = pinForEdge(edge);
    pins.push(`<button type="button" class="chip" data-action="pin" data-pin="${esc(edge.neighbour)}" data-u="${point.u}" data-v="${point.v}">${esc(t('damage.near', { name: panelLabel(edge.neighbour) }))}</button>`);
  });
  return `<p class="kicker">${esc(t('damage.selected'))} · ${esc(panelLabel(id))}</p>
    ${job.strokes.length === 0 ? `<p class="hint">${esc(t('damage.unmarked'))}</p>` : ''}
    <fieldset><legend>${esc(t('damage.what'))}</legend><div class="choices">${defects}</div></fieldset>
    <fieldset><legend>${esc(t('damage.size'))}</legend><div class="choices">${sizes}</div></fieldset>
    <fieldset><legend>${esc(t('damage.tool'))}</legend><div class="choices">${tools}</div></fieldset>
    <p class="hint">${esc(t('damage.map'))}</p>
    <div class="mark-pad" style="--blend:${(pricing.blendDistance ?? 0.15) * 100}%">
      <canvas id="mark-canvas" width="640" height="360" aria-label="${esc(t('damage.map'))}"></canvas>
      <div class="blend-zone" aria-hidden="true"></div>
    </div>
    <p class="hint">${esc(t('damage.zones'))}</p>
    <div class="chips">${pins.join('')}</div>
    <div class="btn-row">
      <button type="button" class="btn-ghost" data-action="undo">${esc(t('damage.undo'))}</button>
      <button type="button" class="btn-ghost" data-action="clear-marks">${esc(t('damage.clear'))}</button>
      <button type="button" class="btn-ghost" data-action="remove">${esc(t('damage.remove'))}</button>
    </div>
    <p id="blend-note" class="banner" hidden></p>
    <div id="live-lines"></div>
    ${photoBlock(`panel:${id}`)}
    <img id="snap-preview" class="shot" alt="${esc(t('quote.snapAlt', { panel: panelLabel(id) }))}" hidden>
  `;
}

function wheelEditor(): string {
  const wheel = state.wheels;
  if (!wheel) return '';
  const counts = [1, 2, 3, 4].map((n) => `<label class="choice"><input type="radio" name="wheel-count" value="${n}" ${wheel.count === n ? 'checked' : ''}>${n}</label>`).join('');
  const finishes = ['silver', 'gunmetal', 'gloss', 'satin', 'custom'].map((id) => `<option value="${id}" ${wheel.finish === id ? 'selected' : ''}>${esc(t(`wheels.${id === 'gloss' ? 'gloss' : id === 'satin' ? 'satin' : id}`))}</option>`).join('');
  return `<p class="kicker">${esc(t('wheels.title'))}</p>
    <fieldset><legend>${esc(t('wheels.count'))}</legend><div class="choices">${counts}</div></fieldset>
    <fieldset><legend>${esc(t('wheels.service'))}</legend>
      <label class="choice"><input type="radio" name="wheel-service" value="kerbRepairPaint" ${wheel.service === 'kerbRepairPaint' ? 'checked' : ''}>${esc(t('wheels.kerb'))}</label>
      <label class="choice"><input type="radio" name="wheel-service" value="diamondCut" ${wheel.service === 'diamondCut' ? 'checked' : ''}>${esc(t('wheels.diamond'))}</label>
    </fieldset>
    <div class="field"><label for="wheel-finish">${esc(t('wheels.finish'))}</label><select id="wheel-finish" name="wheel-finish">${finishes}</select></div>
    <label class="choice"><input type="checkbox" switch id="aqua" name="aqua" ${wheel.aquaBlast ? 'checked' : ''}>${esc(t('wheels.aqua'))} — ${esc(t('wheels.aquaHint'))}</label>
    <div id="live-lines"></div>
    ${photoBlock('wheels')}
    <button type="button" class="btn-ghost" data-action="remove">${esc(t('damage.remove'))}</button>`;
}

function photoBlock(scope: string): string {
  return `<div class="field"><label for="photos-${scope}">${esc(t('damage.photos'))}</label>
    <span class="hint">${esc(t('damage.photosHint'))}</span>
    <input id="photos-${scope}" data-photos="${scope}" class="visually-hidden" type="file" accept="image/*" multiple>
    <label class="btn-ghost" for="photos-${scope}">${esc(t('damage.addPhoto'))}</label>
    <div class="thumbs" data-thumbs="${scope}"></div></div>`;
}

function quotePage(): string {
  const quote = currentQuote();
  if (quote.assessment || !quote.totals) return contactPage();
  const rows = quote.lines.map((line) => `<tr class="${line.kind === 'blend' ? 'subline' : ''}"><th scope="row">${esc(lineTitle(line))}</th><td>${line.kind === 'wheel' || line.kind === 'wheelAddon' ? esc(t('common.dash')) : esc(t('quote.hours', { h: line.hours, money: formatMoney(line.labour) }))}</td><td class="num">${line.kind === 'wheel' || line.kind === 'wheelAddon' ? esc(t('common.dash')) : esc(formatMoney(line.materials))}</td><td class="num">${esc(t('common.dash'))}</td><td class="num">${esc(formatMoney(line.total))}</td></tr>`).join('');
  const totals = quote.totals;
  return `<section class="wrap section">${stepper()}
    <h1 id="content" tabindex="-1">${esc(t('quote.title'))}</h1>
    ${config.examplePrices ? `<p class="banner">${esc(t('quote.example'))}</p>` : ''}
    <p>${esc(state.ref)} · ${esc(vehicleLine())} · ${esc(state.registration)}</p>
    <div class="layout">
      <div class="glass" style="padding:1rem">
        <table><caption>${esc(t('quote.caption'))}</caption>
          <thead><tr><th scope="col">${esc(t('quote.panel'))}</th><th scope="col">${esc(t('quote.labour'))}</th><th scope="col">${esc(t('quote.paint'))}</th><th scope="col">${esc(t('quote.parts'))}</th><th scope="col">${esc(t('quote.line'))}</th></tr></thead>
          <tbody>${rows}</tbody></table>
        <div class="totals">
          <div><span>${esc(t('quote.labourSum', { h: totals.hours }))}</span><span>${esc(formatMoney(totals.labour))}</span></div>
          <div><span>${esc(t('quote.materials'))}</span><span>${esc(formatMoney(totals.materials))}</span></div>
          <div><span>${esc(t('quote.wheels'))}</span><span>${esc(formatMoney(totals.wheels))}</span></div>
          <div><span>${esc(t('quote.subtotal'))}</span><span>${esc(formatMoney(totals.subtotal))}</span></div>
          <div><span>${esc(vatLabel())}</span><span>${esc(formatMoney(totals.vat))}</span></div>
          <div class="grand"><span>${esc(t('quote.total'))}</span><span data-testid="quote-total" data-cents="${Math.round(totals.total * 100)}">${esc(formatMoney(totals.total))}</span></div>
        </div>
        <p>${esc(t('quote.range', { low: formatMoney(totals.low), high: formatMoney(totals.high) }))}</p>
        <p><strong>${esc(t('quote.notInvoice'))}</strong> ${esc(t('quote.disclaimer', { rate: vatPercent() }))}</p>
        <div id="shot-row" class="thumbs"></div>
      </div>
      <aside class="glass" style="padding:1rem">
        <div class="stage-slot thumb" data-stage-slot></div>
        <h2>${esc(t('quote.sendTitle'))}</h2>
        <p>${esc(t('quote.sendBody'))}</p>
        ${sendActions(false)}
        <button type="button" class="btn-primary" data-action="go" data-step="book">${esc(t('quote.book'))}</button>
      </aside>
    </div>
  </section>`;
}

function contactPage(): string {
  const quote = currentQuote();
  const reasons = quote.reasons.map((reason) => `<li>${esc(t(`reasons.${reason}`))}</li>`).join('');
  const work = quote.work.map((item) => `<li>${esc(item.panelId ? panelLabel(item.panelId) : t(`whole.${item.service}`))} — ${esc(item.defect ? t(`defects.${item.defect}`) : t(`reasons.${item.service}`,) || item.service)}</li>`).join('');
  return `<section class="wrap section">${stepper()}
    <h1 id="content" tabindex="-1">${esc(t('contact.title'))}</h1>
    <p class="lede">${esc(t('contact.lead'))}</p>
    <div class="layout">
      <form class="form-card glass" id="send-form">
        <h2>${esc(t('contact.reasons'))}</h2><ul>${reasons}</ul>
        <h2>${esc(t('damage.title'))}</h2><ul>${work}</ul>
        <p>${esc(vehicleLine())}</p><p class="plate" style="max-width:240px"><span class="plate-band">IRL</span><strong style="padding:0.6rem;color:#111">${esc(state.registration)}</strong></p>
        ${personFields()}
        ${photoBlock('extra')}
        <div class="field"><label for="notes">${esc(t('book.notes'))}</label><textarea id="notes" name="notes">${esc(state.notes)}</textarea></div>
        <label class="choice"><input id="consent" name="consent" type="checkbox" required ${state.consent ? 'checked' : ''}>${esc(t('book.consent'))}</label>
        <p class="error" id="consent-error">${esc(t('errors.consent'))}</p>
        ${sendActions(true)}
      </form>
      <aside class="map-card glass"><h2>Barry Field Crash Repairs</h2><p>${esc(config.address.line1)}, ${esc(config.address.eircode)}</p><p><a href="${esc(config.mapsUrl)}">${esc(t('footer.visit'))}</a></p><div id="shot-row" class="thumbs"></div></aside>
    </div>
  </section>`;
}

function bookPage(): string {
  const times = timeSlots(state.day).map((slot) => `<option ${slot === state.time ? 'selected' : ''}>${slot}</option>`).join('');
  return `<section class="wrap section">${stepper()}
    <h1 id="content" tabindex="-1">${esc(t('book.title'))}</h1>
    <p>${esc(t('book.lead', { ref: state.ref }))}</p>
    <form class="form-card glass" id="send-form">
      ${personFields()}
      <div class="grid-2">
        <div class="field"><label for="day">${esc(t('book.day'))}</label><input id="day" name="day" type="date" required value="${esc(state.day)}" data-error="day-error"><p class="error" id="day-error">${esc(t('errors.day'))}</p></div>
        <div class="field"><label for="time">${esc(t('book.time'))}</label><span class="hint">${esc(t('book.timeHint'))}</span><select id="time" name="time">${times}</select></div>
      </div>
      <fieldset><legend>${esc(t('book.reply'))}</legend>
        ${(['whatsapp', 'call', 'email'] as const).map((id) => `<label class="choice"><input type="radio" name="reply" value="${id}" ${state.reply === id ? 'checked' : ''}>${esc(t(`book.${id}`))}</label>`).join('')}
      </fieldset>
      <div class="field"><label for="notes">${esc(t('book.notes'))}</label><span class="hint">${esc(t('book.notesHint'))}</span><textarea id="notes">${esc(state.notes)}</textarea></div>
      ${photoBlock('extra')}
      <label class="choice"><input id="consent" type="checkbox" required ${state.consent ? 'checked' : ''}>${esc(t('book.consent'))}</label>
      ${sendActions(false)}
    </form>
  </section>`;
}

function sendActions(assessment: boolean): string {
  const text = message();
  return `<p class="banner">${esc(t('quote.placeholder'))}</p>
    <div class="btn-row">
      <a class="btn-wa" data-testid="whatsapp" id="wa-link" href="${esc(whatsappHref(text))}" target="_blank" rel="noopener">${esc(t(assessment ? 'contact.whatsapp' : 'quote.whatsapp'))}</a>
      <button type="button" class="btn-ghost" data-action="pdf" data-testid="pdf">${esc(t(assessment ? 'contact.pdf' : 'quote.pdf'))}</button>
      <a class="btn-ghost" data-testid="email" href="${esc(mailtoHref(text, state.ref))}">${esc(t(assessment ? 'contact.email' : 'quote.email'))}</a>
      <button type="button" class="btn-ghost" data-action="share">${esc(t('quote.share'))}</button>
    </div>
    <p class="hint">${esc(t('quote.shareNote'))}</p>`;
}

function lineTitle(line: QuoteResult['lines'][number]): string {
  if (line.kind === 'blend') {
    const names = (line.blendTargets ?? []).map(panelLabel).join(', ');
    return `${t('quote.blend', { n: line.blendTargets?.length ?? 0 })} (${names})`;
  }
  if (line.panelId && state.panels[line.panelId]) {
    const job = state.panels[line.panelId];
    return `${panelLabel(line.panelId)} — ${t(`defects.${job.defect}`)} · ${t(`sizes.${job.size}`)}`;
  }
  if (line.service === 'diamondCut' || line.service === 'kerbRepairPaint' || line.service === 'aquaBlast' || line.service === 'colourChange') {
    return `${panelLabel('wheels')} ×${line.count ?? 1} — ${t(line.service === 'diamondCut' ? 'wheels.diamond' : line.service === 'aquaBlast' ? 'wheels.aqua' : line.service === 'colourChange' ? 'wheels.custom' : 'wheels.kerb')}`;
  }
  return line.service;
}

function vehicleLine(): string {
  return [state.year, state.make, state.model, `(${t(`body.${state.body}`)})`].filter(Boolean).join(' ');
}

function message(): string {
  const quote = currentQuote();
  const lines = quote.assessment
    ? quote.work.map((item) => item.panelId ? `${panelLabel(item.panelId)}: ${item.defect ? t(`defects.${item.defect}`) : item.service}` : t(`whole.${item.service}`))
    : quote.lines.map((line) => `${lineTitle(line)} — ${formatMoney(line.total)}`);
  const totals = !quote.assessment && quote.totals ? [
    `${t('quote.subtotal')}: ${formatMoney(quote.totals.subtotal)}`,
    `${vatLabel()}: ${formatMoney(quote.totals.vat)}`,
    `${t('quote.total')}: ${formatMoney(quote.totals.total)}`,
  ] : [];
  const blend = quote.blendNotes.map((note) => `${t('damage.blendExplain')} (${note.neighbours.map(panelLabel).join(', ')})`);
  return quoteMessage({
    ref: state.ref,
    assessment: quote.assessment,
    vehicle: vehicleLine(),
    plate: state.registration,
    mileage: state.mileage ? t('common.km', { n: state.mileage }) : '',
    colour: `${safeHex(state.color)} · ${t(`finish.${state.finish}`)}${state.paintCode ? ` · ${state.paintCode}` : ''}`,
    payer: state.payer === 'insurance' ? t('vehicle.insurance') : t('vehicle.private'),
    lines: [...lines, ...blend],
    totals,
    notes: state.notes,
    customer: [state.name, state.phone, state.email, state.day && state.time ? `${state.day} ${state.time}` : ''].filter(Boolean).join(' · '),
    snapshots: snapshotCount(),
    photos: photoCount(),
    example: config.examplePrices,
  });
}

function refreshHud(): void {
  const quote = currentQuote();
  const total = document.getElementById('live-total');
  const note = document.getElementById('hud-note');
  const kicker = document.getElementById('hud-kicker');
  if (total && note && kicker) {
    kicker.textContent = config.examplePrices ? `${t('hud.live')} · ${t('hud.example')}` : t('hud.live');
    if (quote.assessment) {
      total.dataset.mode = 'assessment';
      total.dataset.cents = '';
      total.textContent = t('hud.assessment');
      note.textContent = t('hud.assessmentBody');
      announce(t('hud.assessment'));
    } else if (quote.empty || !quote.totals) {
      total.dataset.mode = 'empty';
      total.dataset.cents = '';
      total.textContent = t('hud.empty');
      note.textContent = '';
    } else {
      total.dataset.mode = 'price';
      total.dataset.cents = String(Math.round(quote.totals.total * 100));
      total.textContent = formatMoney(quote.totals.total);
      const count = quote.lines.length;
      note.textContent = count === 1 ? t('hud.item') : t('hud.items', { n: count });
      announce(`${t('hud.live')} ${formatMoney(quote.totals.total)}`);
    }
  }
  const lines = document.getElementById('live-lines');
  if (lines) {
    lines.innerHTML = quote.assessment ? '' : `<ul>${quote.lines.map((line) => `<li>${esc(lineTitle(line))} — ${esc(formatMoney(line.total))}</li>`).join('')}</ul>`;
  }
  const blend = document.getElementById('blend-note');
  if (blend) {
    const names = [...new Set(quote.blendNotes.flatMap((note) => note.neighbours))].map(panelLabel);
    blend.hidden = names.length === 0;
    blend.textContent = names.length ? `${t('damage.blendExplain')} ${names.join(', ')}.` : '';
  }
  const ids = [...new Set(quote.blendNotes.flatMap((note) => note.neighbours))];
  gl?.setHighlights(ids);
  document.querySelectorAll('.car-svg [data-panel]').forEach((node) => {
    const id = node.getAttribute('data-panel') || '';
    node.classList.toggle('is-on', !!state.panels[id] || (id === 'wheels' && !!state.wheels) || id === state.activePanel);
    node.classList.toggle('is-blend', ids.includes(id));
  });
  const cont = document.querySelector('[data-action="continue-damage"]');
  if (cont) cont.textContent = t(quote.assessment ? 'damage.continueContact' : 'damage.continueQuote');
}

function announce(text: string): void {
  if (text === lastAnnounce) return;
  lastAnnounce = text;
  const node = document.getElementById('announce');
  if (!node) return;
  window.setTimeout(() => { node.textContent = text; }, 250);
}

function syncStage(animatePaint: boolean): void {
  const stage = document.getElementById('stage');
  if (stage) {
    stage.style.setProperty('--paint', safeHex(state.color));
    stage.dataset.hero = state.step === 'home' ? 'true' : 'false';
    stage.dataset.body = state.body;
    stage.classList.toggle('is-paused', state.paused);
  }
  document.querySelectorAll('.car-svg [data-panel]').forEach((node) => {
    if (node instanceof SVGElement) node.style.fill = safeHex(state.color);
  });
  const badge = document.getElementById('view-badge');
  if (badge) badge.hidden = !!gl;
  gl?.setBody(state.body);
  gl?.setPaint(safeHex(state.color), state.finish, animatePaint);
  gl?.setSelected(state.activePanel);
  gl?.setMarks(marksRecord());
  gl?.setTool(state.tool);
  gl?.setPaused(state.paused);
  gl?.setWheels(state.wheels?.service === 'diamondCut' || state.wheels?.finish === 'diamond', state.wheels?.finish || 'silver');
  const pause = document.getElementById('pause-motion');
  if (pause) pause.textContent = t(state.paused ? 'hero.play' : 'hero.pause');
  document.querySelector('.gl-canvas')?.setAttribute('aria-label', t('a11y.canvas'));
}

async function bootGL(): Promise<void> {
  if (new URLSearchParams(location.search).get('view') === '2d') return;
  try {
    const probe = document.createElement('canvas');
    if (!(probe.getContext('webgl2') || probe.getContext('webgl'))) return;
    const { mountWebGL } = await import('./scene/viewer');
    const stage = document.getElementById('stage');
    if (!stage) return;
    gl = mountWebGL(stage);
    const badge = document.getElementById('view-badge');
    if (badge) badge.textContent = t('hero.view3d');
    gl.onPick((id) => selectPanel(id));
    gl.onStroke((id, stroke) => addStroke(id, stroke));
    syncStage(false);
    refreshHud();
  } catch (error) {
    console.error(error);
  }
}

function stageNode(): HTMLElement {
  const existing = document.getElementById('stage');
  if (existing) return existing;
  const el = document.createElement('div');
  el.id = 'stage';
  el.className = 'stage';
  el.innerHTML = `<p class="stage-badge" id="view-badge">${esc(t('hero.view2d'))}</p>
    <div class="scanline" aria-hidden="true"></div>
    <svg class="car-svg" viewBox="0 0 800 340" aria-hidden="true">${carSvg()}</svg>
    <div class="stage-tools">
      ${PRESETS.map((preset) => `<button type="button" class="chip" data-action="preset" data-preset="${preset}">${esc(t(`presets.${preset}`))}</button>`).join('')}
      <button type="button" class="chip" id="pause-motion" data-action="pause">${esc(t(state.paused ? 'hero.play' : 'hero.pause'))}</button>
    </div>`;
  return el;
}

function carSvg(): string {
  const path = (id: string, d: string) => `<path data-action="panel" data-panel="${id}" d="${d}"/>`;
  return `${path('frontBumper', 'M30,190 L95,170 L110,250 L36,258 Z')}
    ${path('frontWingL', 'M100,168 L230,150 L235,210 L175,230 L110,214 Z')}
    ${path('bonnet', 'M120,150 L250,118 L270,150 L150,168 Z')}
    ${path('frontDoorL', 'M245,150 L390,146 L392,236 L248,240 Z')}
    ${path('rearDoorL', 'M400,146 L545,150 L540,238 L402,236 Z')}
    ${path('rearQuarterL', 'M555,152 L690,168 L684,240 L548,236 Z')}
    ${path('bootTailgate', 'M560,118 L700,150 L690,170 L548,152 Z')}
    ${path('roof', 'M270,112 L560,108 L548,148 L250,150 Z')}
    ${path('rearBumper', 'M688,176 L760,196 L754,258 L684,246 Z')}
    ${path('sillL', 'M180,236 L620,236 L620,252 L180,252 Z')}
    ${path('mirrorL', 'M300,118 h46 v28 h-46 Z')}
    <circle cx="190" cy="262" r="36" fill="#111" data-action="panel" data-panel="wheels"/>
    <circle cx="600" cy="262" r="36" fill="#111" data-action="panel" data-panel="wheels"/>`;
}

function dialogNode(): HTMLDialogElement {
  const existing = document.getElementById('shot-dialog');
  if (existing instanceof HTMLDialogElement) return existing;
  const dialog = document.createElement('dialog');
  dialog.id = 'shot-dialog';
  dialog.innerHTML = `<h1 id="shot-title"></h1><img id="shot-img" alt=""><form method="dialog"><button class="btn-primary" type="submit">${esc(t('a11y.close'))}</button></form>`;
  dialog.setAttribute('aria-labelledby', 'shot-title');
  return dialog;
}

function announcer(): HTMLElement {
  const node = document.createElement('div');
  node.id = 'announce';
  node.className = 'visually-hidden';
  node.setAttribute('aria-live', 'polite');
  return node;
}

function selectPanel(id: string): void {
  if (id === 'wheels') {
    if (!state.wheels) state.wheels = { count: 4, service: 'diamondCut', finish: 'silver', aquaBlast: false, photos: [] };
  } else if (!state.panels[id]) {
    state.panels[id] = { defect: 'scratch', size: 'M', strokes: [], photos: [], snapshot: null, mapShot: null };
    state.panelOrder.push(id);
  }
  state.activePanel = id;
  const editor = document.getElementById('editor');
  if (editor) editor.innerHTML = editorHtml();
  updatePressed();
  bindMarkCanvas();
  hydrateImages();
  gl?.setSelected(id);
  gl?.focus(id);
  gl?.setWheels(state.wheels?.service === 'diamondCut', state.wheels?.finish || 'silver');
  refreshHud();
  persist();
}

function updatePressed(): void {
  document.querySelectorAll<HTMLButtonElement>('#panel-list [data-panel]').forEach((btn) => {
    const id = btn.dataset.panel || '';
    btn.setAttribute('aria-pressed', String(id === 'wheels' ? !!state.wheels : !!state.panels[id]));
  });
}

function addStroke(id: string, stroke: Stroke): void {
  if (id === 'wheels') { selectPanel('wheels'); return; }
  if (!state.panels[id]) selectPanel(id);
  state.panels[id].strokes.push(stroke);
  paintMap();
  const map = document.getElementById('mark-canvas');
  if (map instanceof HTMLCanvasElement) state.panels[id].mapShot = map.toDataURL('image/jpeg', 0.72);
  gl?.setMarks(marksRecord());
  refreshHud();
  persist();
  void shoot(id);
}

function paintMap(extra?: Stroke): void {
  const canvas = document.getElementById('mark-canvas') as HTMLCanvasElement | null;
  const job = state.activePanel ? state.panels[state.activePanel] : undefined;
  const ctx = canvas?.getContext('2d');
  if (!canvas || !job || !ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const strokes = extra ? [...job.strokes, extra] : job.strokes;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 16;
  strokes.forEach((stroke) => {
    if (stroke.tool === 'pin' || stroke.points.length < 2) {
      const p = stroke.points[0];
      if (!p) return;
      ctx.fillStyle = '#ffc400';
      ctx.beginPath();
      ctx.arc(p.u * canvas.width, (1 - p.v) * canvas.height, 10, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    ctx.strokeStyle = '#ff3140';
    ctx.beginPath();
    stroke.points.forEach((p, index) => {
      const x = p.u * canvas.width;
      const y = (1 - p.v) * canvas.height;
      if (index === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    });
    ctx.stroke();
  });
}

function bindMarkCanvas(): void {
  const canvas = document.getElementById('mark-canvas') as HTMLCanvasElement | null;
  if (!canvas) return;
  paintMap();
  let current: Stroke | null = null;
  const point = (event: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    return {
      u: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
      v: Math.min(1, Math.max(0, 1 - (event.clientY - rect.top) / rect.height)),
    };
  };
  canvas.onpointerdown = (event) => {
    if (state.tool === 'orbit' || !state.activePanel) return;
    current = { id: `m${Date.now()}`, tool: state.tool === 'pin' ? 'pin' : 'pen', points: [point(event)] };
    canvas.setPointerCapture(event.pointerId);
  };
  canvas.onpointermove = (event) => {
    if (!current || current.tool === 'pin') return;
    current.points.push(point(event));
    paintMap(current);
  };
  canvas.onpointerup = () => {
    if (!current || !state.activePanel) return;
    const done = current;
    current = null;
    addStroke(state.activePanel, done);
  };
}

async function shoot(id: string): Promise<void> {
  const job = state.panels[id];
  const canvas = document.getElementById('mark-canvas') as HTMLCanvasElement | null;
  if (job && canvas) job.mapShot = canvas.toDataURL('image/jpeg', 0.72);
  if (job && gl) job.snapshot = await gl.snapshot();
  const img = document.getElementById('snap-preview');
  if (img instanceof HTMLImageElement && job && (job.snapshot || job.mapShot)) {
    img.hidden = false;
    img.src = job.snapshot || job.mapShot || '';
  }
}

function onClick(event: Event): void {
  const el = (event.target as HTMLElement).closest<HTMLElement>('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (action === 'home') { event.preventDefault(); go('home'); }
  if (action === 'start') go('vehicle');
  if (action === 'section') {
    event.preventDefault();
    const id = el.dataset.section || '';
    if (state.step !== 'home') go('home');
    window.setTimeout(() => document.getElementById(id)?.scrollIntoView(), 30);
  }
  if (action === 'menu') {
    const nav = document.getElementById('site-nav');
    const open = nav?.classList.toggle('open');
    el.setAttribute('aria-expanded', open ? 'true' : 'false');
  }
  if (action === 'back' || action === 'go') go((el.dataset.step as Step) || 'home');
  if (action === 'color') setColor(el.dataset.color || state.color);
  if (action === 'model') {
    state.model = el.dataset.model || '';
    if (!state.bodyLocked && el.dataset.body) state.body = el.dataset.body as BodyStyle;
    const input = document.getElementById('model');
    if (input instanceof HTMLInputElement) input.value = state.model;
    const chips = document.getElementById('model-chips');
    if (chips) chips.innerHTML = chipsHtml();
    syncStage(false);
    persist();
  }
  if (action === 'panel') selectPanel(el.dataset.panel || '');
  if (action === 'pin' && state.activePanel && state.activePanel !== 'wheels') {
    if (el.dataset.pin === 'centre') addStroke(state.activePanel, { id: `c${Date.now()}`, tool: 'pin', points: [{ u: 0.5, v: 0.5 }] });
    else addStroke(state.activePanel, { id: `e${Date.now()}`, tool: 'pin', points: [{ u: Number(el.dataset.u), v: Number(el.dataset.v) }] });
  }
  if (action === 'undo') {
    const job = state.activePanel ? state.panels[state.activePanel] : undefined;
    job?.strokes.pop();
    paintMap();
    gl?.setMarks(marksRecord());
    refreshHud();
    persist();
  }
  if (action === 'clear-marks') {
    const job = state.activePanel ? state.panels[state.activePanel] : undefined;
    if (job) job.strokes = [];
    paintMap();
    gl?.setMarks(marksRecord());
    refreshHud();
    persist();
  }
  if (action === 'remove' && state.activePanel) {
    const id = state.activePanel;
    if (id === 'wheels') state.wheels = null;
    else {
      delete state.panels[id];
      state.panelOrder = state.panelOrder.filter((item) => item !== id);
    }
    state.activePanel = null;
    const editor = document.getElementById('editor');
    if (editor) editor.innerHTML = editorHtml();
    updatePressed();
    gl?.setMarks(marksRecord());
    gl?.setSelected(null);
    refreshHud();
    persist();
  }
  if (action === 'preset') gl?.preset((el.dataset.preset as ViewPreset) || 'threeQuarter');
  if (action === 'pause') {
    state.paused = !state.paused;
    document.body.classList.toggle('is-paused', state.paused);
    syncStage(false);
  }
  if (action === 'continue-damage') {
    const quote = currentQuote();
    const error = document.getElementById('panels-error');
    if (quote.assessment) {
      go('contact');
      return;
    }
    if (quote.empty) {
      if (error) error.hidden = false;
      document.getElementById('panel-list')?.querySelector('button')?.focus();
      return;
    }
    go('quote');
  }
  if (action === 'pdf') void makePdf();
  if (action === 'share') void shareOut();
  if (action === 'preview') openPreview(el.dataset.preview || '', el.dataset.kind || 'snap');
}

function onInput(event: Event): void {
  const target = event.target;
  if (!(target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement)) return;
  if (target.id === 'reg') state.registration = target.value;
  if (target.id === 'make') {
    state.make = target.value;
    const host = document.getElementById('model-chips');
    if (host) host.innerHTML = chipsHtml();
  }
  if (target.id === 'model') state.model = target.value;
  if (target.id === 'mileage') state.mileage = target.value;
  if (target.id === 'paint-code') state.paintCode = target.value;
  if (target.id === 'name') state.name = target.value;
  if (target.id === 'phone') state.phone = target.value;
  if (target.id === 'email') state.email = target.value;
  if (target.id === 'notes') state.notes = target.value;
  if (target instanceof HTMLInputElement && target.dataset.error && target.getAttribute('aria-invalid') === 'true') {
    linkError(target, !target.checkValidity());
  }
  persist();
}

function onChange(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLInputElement && target.name === 'payer') {
    state.payer = target.value === 'insurance' ? 'insurance' : 'private';
    document.getElementById('insurance-note')?.toggleAttribute('hidden', state.payer !== 'insurance');
    refreshHud();
  }
  if (target instanceof HTMLInputElement && target.name === 'body') {
    state.body = target.value as BodyStyle;
    state.bodyLocked = true;
    syncStage(false);
  }
  if (target instanceof HTMLInputElement && target.name === 'finish') {
    state.finish = target.value as Finish;
    syncStage(true);
    const readout = document.querySelector('[data-testid="colour-readout"]');
    if (readout) readout.textContent = `${safeHex(state.color)} · ${t(`finish.${state.finish}`)}`;
    refreshHud();
  }
  if (target instanceof HTMLInputElement && target.id === 'custom-color') setColor(target.value);
  if (target instanceof HTMLSelectElement && target.id === 'year') state.year = Number(target.value);
  if (target instanceof HTMLInputElement && target.name === 'defect' && state.activePanel && state.panels[state.activePanel]) {
    state.panels[state.activePanel].defect = target.value as Defect;
    refreshHud();
  }
  if (target instanceof HTMLInputElement && target.name === 'size' && state.activePanel && state.panels[state.activePanel]) {
    state.panels[state.activePanel].size = target.value as MarkSize;
    refreshHud();
  }
  if (target instanceof HTMLInputElement && target.name === 'tool') {
    state.tool = target.value as MarkTool;
    gl?.setTool(state.tool);
  }
  if (target instanceof HTMLInputElement && target.name === 'whole') {
    state.wholeCar = [...document.querySelectorAll<HTMLInputElement>('input[name="whole"]:checked')].map((box) => box.value);
    refreshHud();
  }
  if (state.wheels) {
    if (target instanceof HTMLInputElement && target.name === 'wheel-count') state.wheels.count = Number(target.value);
    if (target instanceof HTMLInputElement && target.name === 'wheel-service') state.wheels.service = target.value === 'diamondCut' ? 'diamondCut' : 'kerbRepairPaint';
    if (target instanceof HTMLSelectElement && target.id === 'wheel-finish') state.wheels.finish = target.value;
    if (target instanceof HTMLInputElement && target.name === 'aqua') state.wheels.aquaBlast = target.checked;
    if (target instanceof HTMLInputElement && (target.name === 'wheel-count' || target.name === 'wheel-service' || target.name === 'aqua')) {
      gl?.setWheels(state.wheels.service === 'diamondCut', state.wheels.finish);
      refreshHud();
    }
    if (target instanceof HTMLSelectElement && target.id === 'wheel-finish') {
      gl?.setWheels(state.wheels.service === 'diamondCut', state.wheels.finish);
      refreshHud();
    }
  }
  if (target instanceof HTMLInputElement && target.type === 'file' && target.files) void addPhotos(target);
  if (target instanceof HTMLInputElement && target.name === 'reply') state.reply = target.value as State['reply'];
  if (target instanceof HTMLInputElement && target.id === 'day') {
    state.day = target.value;
    const select = document.getElementById('time');
    if (select instanceof HTMLSelectElement) {
      const slots = timeSlots(state.day);
      select.innerHTML = slots.map((slot) => `<option>${slot}</option>`).join('');
      state.time = slots[0] || '';
    }
  }
  if (target instanceof HTMLSelectElement && target.id === 'time') state.time = target.value;
  if (target instanceof HTMLInputElement && target.id === 'consent') state.consent = target.checked;
  persist();
}

function onSubmit(event: Event): void {
  const form = event.target;
  if (!(form instanceof HTMLFormElement)) return;
  event.preventDefault();
  if (!form.checkValidity()) {
    form.reportValidity();
    return;
  }
  if (form.id === 'vehicle-form') {
    if (!state.payer) return;
    go('damage');
    return;
  }
  if (form.id === 'send-form') {
    if (state.day && timeSlots(state.day).length === 0) {
      const day = document.getElementById('day');
      if (day instanceof HTMLInputElement) {
        day.setCustomValidity(t('errors.sunday'));
        day.reportValidity();
        day.setCustomValidity('');
      }
      return;
    }
    const link = document.getElementById('wa-link');
    if (link instanceof HTMLAnchorElement) link.href = whatsappHref(message());
    link?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    window.open(whatsappHref(message()), '_blank', 'noopener');
  }
}

function onBlur(event: Event): void {
  const target = event.target;
  if (!(target instanceof HTMLInputElement) || target.id !== 'reg') return;
  const read = readIrishPlate(target.value);
  if (read.formatted) {
    target.value = read.formatted;
    state.registration = read.formatted;
  }
  const hint = document.getElementById('reg-hint');
  if (hint) hint.textContent = state.registration ? (read.recognized ? t('vehicle.regOk') : t('vehicle.regFree')) : t('vehicle.regHint');
  persist();
}

function onInvalid(event: Event): void {
  const target = event.target;
  if (target instanceof HTMLInputElement || target instanceof HTMLSelectElement || target instanceof HTMLTextAreaElement) {
    linkError(target, true);
  }
}

function linkError(el: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement, on: boolean): void {
  const errorId = el.dataset.error;
  if (!errorId) return;
  const ids = (el.getAttribute('aria-describedby') || '').split(/\s+/).filter((id) => id && id !== errorId);
  if (on) ids.push(errorId);
  if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
  el.setAttribute('aria-invalid', on ? 'true' : 'false');
  const node = document.getElementById(errorId);
  if (node) node.hidden = !on;
}

function setColor(value: string): void {
  state.color = safeHex(value);
  document.querySelectorAll<HTMLButtonElement>('.swatch').forEach((swatch) => {
    swatch.setAttribute('aria-pressed', String((swatch.dataset.color || '').toLowerCase() === state.color.toLowerCase()));
  });
  const readout = document.querySelector('[data-testid="colour-readout"]');
  if (readout) readout.textContent = `${state.color} · ${t(`finish.${state.finish}`)}`;
  const picker = document.getElementById('custom-color');
  if (picker instanceof HTMLInputElement) picker.value = state.color;
  syncStage(true);
  persist();
}

async function addPhotos(input: HTMLInputElement): Promise<void> {
  const scope = input.dataset.photos || '';
  const bucket = scope === 'extra' ? state.extraPhotos : scope === 'wheels' ? state.wheels?.photos : state.panels[scope.replace('panel:', '')]?.photos;
  if (!bucket || !input.files) return;
  for (const file of input.files) {
    try { bucket.push(await compress(file)); } catch { /* skip unreadable files */ }
  }
  input.value = '';
  hydrateImages();
  persist();
}

async function compress(file: File): Promise<Photo> {
  const bitmap = await createImageBitmap(file);
  const max = 1280;
  const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('canvas');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((value) => (value ? resolve(value) : reject(new Error('blob'))), 'image/jpeg', 0.72));
  const out = new File([blob], `${file.name.replace(/\.\w+$/, '')}.jpg`, { type: 'image/jpeg' });
  return { id: `p${Date.now()}${Math.random().toString(16).slice(2)}`, name: out.name, url: URL.createObjectURL(out), file: out };
}

function hydrateImages(): void {
  document.querySelectorAll<HTMLElement>('[data-thumbs]').forEach((host) => {
    const scope = host.dataset.thumbs || '';
    const photos = scope === 'extra' ? state.extraPhotos : scope === 'wheels' ? state.wheels?.photos ?? [] : state.panels[scope.replace('panel:', '')]?.photos ?? [];
    host.innerHTML = photos.map((photo) => `<button type="button" data-action="preview" data-preview="${photo.id}"><img alt="${esc(t('quote.photoAlt', { panel: photo.name }))}" src="${photo.url}"></button>`).join('');
  });
  const row = document.getElementById('shot-row');
  if (row) {
    row.innerHTML = state.panelOrder.map((id) => {
      const job = state.panels[id];
      if (!job?.snapshot && !job?.mapShot) return '';
      return `<button type="button" data-action="preview" data-preview="${id}" data-kind="snap"><img alt="${esc(t('quote.snapAlt', { panel: panelLabel(id) }))}" data-shot="${id}"></button>`;
    }).join('');
    row.querySelectorAll<HTMLImageElement>('[data-shot]').forEach((img) => {
      const job = state.panels[img.dataset.shot || ''];
      if (job) img.src = job.snapshot || job.mapShot || '';
    });
  }
  const snap = document.getElementById('snap-preview');
  const active = state.activePanel ? state.panels[state.activePanel] : undefined;
  if (snap instanceof HTMLImageElement && active && (active.snapshot || active.mapShot)) {
    snap.hidden = false;
    snap.src = active.snapshot || active.mapShot || '';
  }
}

function openPreview(id: string, kind: string): void {
  const dialog = document.getElementById('shot-dialog');
  const img = document.getElementById('shot-img');
  const title = document.getElementById('shot-title');
  if (!(dialog instanceof HTMLDialogElement) || !(img instanceof HTMLImageElement) || !title) return;
  let src = '';
  let label = t('a11y.preview');
  if (kind === 'snap' && state.panels[id]) {
    src = state.panels[id].snapshot || state.panels[id].mapShot || '';
    label = t('quote.snapAlt', { panel: panelLabel(id) });
  } else {
    const photo = [...state.extraPhotos, ...state.panelOrder.flatMap((panelId) => state.panels[panelId]?.photos ?? []), ...(state.wheels?.photos ?? [])].find((item) => item.id === id);
    src = photo?.url || '';
    label = photo?.name || label;
  }
  img.src = src;
  img.alt = label;
  title.textContent = label;
  dialog.showModal();
}

async function fitJpeg(dataUrl: string): Promise<string> {
  const image = await loadDataUrl(dataUrl);
  const max = 1200;
  const scale = Math.min(1, max / Math.max(image.width, image.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) return dataUrl;
  ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.75);
}

function loadDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => resolve(image);
    image.onerror = () => reject(new Error('image'));
    image.src = dataUrl;
  });
}

async function jpegPicture(caption: string, dataUrl: string): Promise<{ caption: string; dataUrl: string }> {
  return { caption, dataUrl: await fitJpeg(dataUrl) };
}

function panelCaption(id: string): string {
  const job = state.panels[id];
  if (!job) return panelLabel(id);
  return `${panelLabel(id)} — ${t(`defects.${job.defect}`)} — ${t(`sizes.${job.size}Hint`)}`;
}

async function makePdf(): Promise<void> {
  const quote = currentQuote();
  const byPanel = new Map<string, { caption: string; dataUrl: string }[]>();
  const gallery: { caption: string; dataUrl: string }[] = [];
  const add = async (id: string, caption: string, dataUrl: string | null | undefined) => {
    if (!dataUrl) return;
    const picture = await jpegPicture(caption, dataUrl);
    gallery.push(picture);
    const list = byPanel.get(id) ?? [];
    list.push(picture);
    byPanel.set(id, list);
  };
  for (const id of state.panelOrder) {
    const job = state.panels[id];
    const caption = panelCaption(id);
    await add(id, caption, job?.snapshot);
    await add(id, caption, job?.mapShot);
    for (const photo of job?.photos ?? []) await add(id, caption, await fileUrl(photo.file));
  }
  if (state.wheels) {
    const caption = `${panelLabel('wheels')} — ${t(state.wheels.service === 'diamondCut' ? 'wheels.diamond' : 'wheels.kerb')} — ×${state.wheels.count}`;
    for (const photo of state.wheels.photos) await add('wheels', caption, await fileUrl(photo.file));
  }
  for (const photo of state.extraPhotos) {
    gallery.push(await jpegPicture(photo.name, await fileUrl(photo.file)));
  }
  const wheelServices = new Set(['diamondCut', 'kerbRepairPaint', 'aquaBlast', 'colourChange']);
  const takePictures = (id: string | undefined, service?: string, blend = false) => {
    if (blend) return [];
    const key = id || (service && wheelServices.has(service) ? 'wheels' : '');
    if (!key) return [];
    const pictures = byPanel.get(key) ?? [];
    byPanel.delete(key);
    return pictures;
  };
  const priced = quote.assessment
    ? quote.work.map((item) => ({
      text: item.panelId ? `${panelLabel(item.panelId)} — ${item.defect ? t(`defects.${item.defect}`) : item.service}` : t(`whole.${item.service}`),
      pictures: takePictures(item.panelId, item.service),
    }))
    : quote.lines.map((line) => ({
      text: `${lineTitle(line)}  ${formatMoney(line.total)}`,
      pictures: takePictures(line.panelId, line.service, line.kind === 'blend'),
    }));
  const totals = !quote.assessment && quote.totals ? [
    `${t('quote.subtotal')}: ${formatMoney(quote.totals.subtotal)}`,
    `${vatLabel()}: ${formatMoney(quote.totals.vat)}`,
    `${t('quote.total')}: ${formatMoney(quote.totals.total)}`,
  ] : [t('hud.assessment')];
  await downloadQuotePdf({
    title: quote.assessment ? t('contact.title') : t('quote.title'),
    ref: `${state.ref} · ${vehicleLine()} · ${state.registration}`,
    assessment: quote.assessment,
    example: config.examplePrices,
    lines: [
      { text: vehicleLine(), pictures: [] },
      { text: state.name, pictures: [] },
      { text: state.phone, pictures: [] },
      { text: state.email, pictures: [] },
      ...priced,
      ...quote.blendNotes.map((note) => ({ text: `${t('damage.blendExplain')} ${note.neighbours.map(panelLabel).join(', ')}`, pictures: [] })),
    ],
    totals,
    disclaimer: quote.assessment ? t('contact.lead') : t('quote.disclaimer', { rate: vatPercent() }),
    photosTitle: t('quote.photosTitle'),
    gallery,
  });
}

function fileUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

async function shareOut(): Promise<void> {
  const files = [
    ...state.panelOrder.flatMap((id) => state.panels[id]?.photos.map((photo) => photo.file) ?? []),
    ...(state.wheels?.photos.map((photo) => photo.file) ?? []),
    ...state.extraPhotos.map((photo) => photo.file),
  ];
  const text = message();
  if (files.length && navigator.canShare?.({ files })) {
    try {
      await navigator.share({ files, text, title: state.ref });
      return;
    } catch { /* user dismissed the sheet */ }
  }
  window.open(whatsappHref(text), '_blank', 'noopener');
}

function timeSlots(day: string): string[] {
  if (!day) return ['09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '12:30', '13:00', '13:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00', '17:30'];
  const date = new Date(`${day}T12:00:00`);
  const dow = date.getDay();
  if (Number.isNaN(dow) || dow === 0) return [];
  const end = dow === 6 ? 13 * 60 : 17 * 60 + 30;
  const slots: string[] = [];
  for (let minute = 9 * 60; minute <= end; minute += 30) {
    slots.push(`${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`);
  }
  return slots;
}

function persist(): void {
  const slim = {
    ...state,
    panels: Object.fromEntries(state.panelOrder.map((id) => [id, { defect: state.panels[id].defect, size: state.panels[id].size, strokes: state.panels[id].strokes }])),
    wheels: state.wheels ? { count: state.wheels.count, service: state.wheels.service, finish: state.wheels.finish, aquaBlast: state.wheels.aquaBlast } : null,
    extraPhotos: [],
  };
  localStorage.setItem('bf.draft', JSON.stringify(slim));
}

function restore(): void {
  try {
    const raw = localStorage.getItem('bf.draft');
    if (!raw) return;
    const data = JSON.parse(raw) as Partial<State> & { panels?: Record<string, Partial<PanelJob>> };
    Object.assign(state, data, { extraPhotos: [], paused: state.paused });
    state.panels = {};
    state.panelOrder = data.panelOrder ?? [];
    Object.entries(data.panels ?? {}).forEach(([id, job]) => {
      state.panels[id] = {
        defect: (job.defect as Defect) || 'scratch',
        size: (job.size as MarkSize) || 'M',
        strokes: job.strokes ?? [],
        photos: [],
        snapshot: null,
        mapShot: null,
      };
    });
    if (data.wheels) {
      const wheel = data.wheels as WheelJob;
      state.wheels = { count: wheel.count, service: wheel.service, finish: wheel.finish, aquaBlast: wheel.aquaBlast, photos: [] };
    }
  } catch { /* ignore broken drafts */ }
}
