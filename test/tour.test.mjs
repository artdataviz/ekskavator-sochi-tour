// Checks the published files. Run: npm test
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const read = (f) => readFileSync(f, 'utf8');
const strip = (xml) => xml.replace(/<!--[\s\S]*?-->/g, '');
const attrs = (s) => Object.fromEntries([...s.matchAll(/([\w.]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]));
const files = (dir) => readdirSync(dir).filter((f) => !f.startsWith('.')).sort();

const tour = strip(read('tour.xml'));
const models = strip(read('models.xml'));
const solo = strip(read('solo.xml'));
const rippa = strip(read('skin/rippa.xml'));
const i18n = strip(read('i18n.xml'));

const scenes = [...(tour + models).matchAll(/<scene ([^>]*)>([\s\S]*?)<\/scene>/g)].map(([, head, body]) => {
  const hotspots = [...body.matchAll(/<hotspot ([^>]*?)\/>/g)].map(([, h]) => attrs(h));
  return {
    ...attrs(head),
    body,
    hotspots,
    links: hotspots.filter((h) => h.style === 'nav_spot'),
    photos: hotspots.filter((h) => h.style === 'photo_spot'),
  };
});
const byName = Object.fromEntries(scenes.map((s) => [s.name, s]));
const names = (part) => scenes.filter((s) => s.part === part).map((s) => s.name);

const MODELS = ['r10', 'r13', 'r15', 'r18', 'r22', 'r32'];
const PARTS = [['showroom', 'showroom3'], ['production', 'history'], ['models', 'r10']];

test('the three parts hold the agreed scenes, in order, showroom 3 first', () => {
  assert.deepEqual(names('showroom'), [
    'showroom3', 'showroom4', 'showroom5', 'showroom6', 'showroom7', 'showroom8', 'showroom9',
    'shipping', 'sales', 'showroom2',
  ]);
  assert.deepEqual(names('production'), [
    'history', 'mini1', 'mini2', 'mini3', 'mini4', 'mini_store', 'warehouse', 'assembly',
    'large_base', 'forging', 'painting', 'large_store', 'welding',
  ]);
  assert.deepEqual(names('models'), MODELS);
  assert.equal(scenes.length, 29);
  assert.equal(scenes[0].name, 'showroom3');
  assert.match(tour, /<include url="models\.xml" \/>/);
});

test('each part names its first scene, and only the first part has thumbnails at start', () => {
  const parts = [...tour.matchAll(/<part ([^>]*?)\/>/g)].map(([, p]) => attrs(p));
  assert.deepEqual(parts.map((p) => [p.name, p.first]), PARTS);
  for (const s of scenes) assert.equal(s.skipthumb === 'true', s.part !== 'showroom', s.name);
});

test('hotspots are links inside the part or photos', () => {
  for (const s of scenes) {
    assert.equal(s.links.length + s.photos.length, s.hotspots.length, `${s.name}: hotspot of another kind`);
    for (const h of s.links) assert.equal(byName[h.linkedscene]?.part, s.part, `${s.name} -> ${h.linkedscene}`);
    assert.equal(new Set(s.hotspots.map((h) => h.name)).size, s.hotspots.length, `${s.name}: duplicate hotspot name`);
  }
});

test('every scene is reachable by hotspots from the start of its part and back', () => {
  for (const [part, first] of PARTS) {
    const walk = (from) => {
      const seen = new Set([from]);
      for (const n of seen) for (const h of byName[n].links) seen.add(h.linkedscene);
      return seen;
    };
    assert.deepEqual([...walk(first)].sort(), names(part).sort());
    for (const n of names(part)) assert.ok(walk(n).has(first), `${n} cannot get back to ${first}`);
  }
});

test('each model links to its own landing page, other scenes have no page', () => {
  for (const s of scenes) {
    assert.equal(s.page, MODELS.includes(s.name) ? `https://ekskavator-sochi.ru/${s.name}/` : undefined, s.name);
    assert.equal(s.model, MODELS.includes(s.name) ? s.name.toUpperCase() : undefined, s.name);
  }
});

test('nothing else opens a web page; the contact button calls the phone', () => {
  const all = tour + models + solo + rippa + i18n;
  const urls = [...all.matchAll(/https?:\/\/[^"\s]*/g)].map(([u]) => u);
  assert.deepEqual(urls, MODELS.map((m) => `https://ekskavator-sochi.ru/${m}/`));
  assert.doesNotMatch(all, /product_spot|open_catalog|catalog/);
  assert.equal(all.match(/openurl\(/g)?.length, 2);
  assert.match(rippa, /openurl\(get\(distributor\.contact_url\), _self\)/);
  assert.match(tour, /<distributor contact_url="tel:\+79180028650"/);
  assert.equal(i18n.match(/contact="\+7 918 002-86-50"/g)?.length, 3);
  assert.match(rippa, /icons\/phone\.svg/);
  assert.match(read('skin/icons/phone.svg'), /<svg/);
  assert.match(rippa, /openurl\(get\(scene\[get\(xml\.scene\)\]\.page\), _top\)/);
  // a container without bgcapture ignores clicks
  for (const b of ['ui_page', 'ui_contact']) assert.match(rippa, new RegExp(`<layer name="${b}" [^>]*bgcapture="true"`), b);
  // the landing around a separate tour has the phone
  assert.match(solo, /<distributor contact_url=""/);
});

test('each model has a separate page with only that model', () => {
  for (const m of MODELS) {
    const html = read(`${m}/index.html`);
    assert.match(html, /<script src="\.\.\/tour\.js">/, m);
    assert.match(html, /xml: "\.\.\/solo\.xml"/, m);
    assert.match(html, new RegExp(`solo: "${m}"`), m);
    assert.match(html, new RegExp(`<title>Мини-экскаватор ${m.toUpperCase()} `), m);
    assert.match(html, /mwheel: false/, `${m}: the wheel must scroll the landing, not zoom`);
    assert.doesNotMatch(html, /https?:\/\//, m);
    assert.equal(byName[m].if, `!solo OR solo == ${m}`);
    for (const h of byName[m].links) assert.equal(h.if, '!solo', `${m}/${h.name}`);
    for (const h of byName[m].photos) assert.equal(h.if, undefined, `${m}/${h.name}`);
  }
  assert.match(solo, /<include url="models\.xml" \/>/);
  assert.doesNotMatch(solo, /<scene |<part /);
  assert.match(solo, /littleplanetintro="false"/);
  assert.match(solo, /thumbs="false"/);
});

test('every model shows all its photos, and every photo file is used', () => {
  assert.deepEqual(MODELS.map((m) => byName[m].photos.length), [9, 10, 11, 9, 10, 8]);
  for (const s of scenes) if (!MODELS.includes(s.name)) assert.equal(s.photos.length, 0, s.name);
  assert.deepEqual(files('photos'), scenes.flatMap((s) => s.photos.map((h) => `${s.name}_${h.photo}.jpg`)).sort());
});

test('photo files carry no metadata', () => {
  for (const f of files('photos')) {
    const head = readFileSync(`photos/${f}`).subarray(0, 4096).toString('latin1');
    assert.doesNotMatch(head, /Exif|ns\.adobe\.com|Photoshop/, f);
  }
});

test('the interface is #0f5fc2', () => {
  const icons = ['skin/hs_nav.svg', 'skin/hs_photo.svg', 'skin/icons/arrow_forward.svg'].map(read);
  assert.doesNotMatch(tour + models + solo + rippa + icons.join(''), /2D3E50|182D83/i);
  assert.match(rippa, /design_bgcolor="0x0F5FC2"/);
  assert.match(rippa, /design_bgalpha="0\.9"/);
  for (const svg of icons) assert.match(svg, /#0F5FC2/);
});

test('every text exists in all three languages, with no leftovers', () => {
  const want = [...new Set([
    'tour_title', 'contact', 'model_page', 'photo_note', ...PARTS.map(([p]) => `part_${p}`),
    ...scenes.map((s) => `scene_${s.name}`),
    ...scenes.flatMap((s) => s.photos.map((h) => `photo_${h.photo}`)),
  ])].sort();
  const tables = [...i18n.matchAll(/<languages ([\s\S]*?)\/>/g)].map(([, t]) => attrs(t));
  assert.deepEqual(tables.map((t) => t.name), ['ru', 'en', 'zh']);
  for (const { name, displayname, ...keys } of tables) assert.deepEqual(Object.keys(keys).sort(), want, name);
});

test('photo captions hold no numbers', () => {
  for (const [, k, v] of i18n.matchAll(/(photo_\w+)="([^"]*)"/g)) assert.doesNotMatch(v, /\d|%/, k);
});

test('every panorama is complete and none is spare', () => {
  assert.deepEqual(files('panos'), scenes.map((s) => s.pano_id).sort());
  for (const s of scenes) {
    const dir = `panos/${s.pano_id}`;
    for (const f of ['preview.jpg', 'thumb.jpg']) assert.ok(existsSync(`${dir}/${f}`), `${dir}/${f}`);
    const [tile, ...levels] = s.body.match(/multires="([\d,]+)"/)[1].split(',').map(Number);
    levels.forEach((size, i) => {
      const n = Math.ceil(size / tile);
      for (const face of 'lfrbud') {
        for (let v = 1; v <= n; v++) {
          for (let h = 1; h <= n; h++) {
            const f = `${dir}/mres_${face}/l${i + 1}/${v}/l${i + 1}_${face}_${v}_${h}.jpg`;
            assert.ok(existsSync(f), f);
          }
        }
      }
    });
  }
});

test('files named in the skin exist', () => {
  for (const [, f] of rippa.matchAll(/url="([\w/]+\.(?:svg|png))"/g)) assert.ok(existsSync(`skin/${f}`), f);
});
