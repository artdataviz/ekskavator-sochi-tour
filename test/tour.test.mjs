// Checks the published files. Run: npm test
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const read = (f) => readFileSync(f, 'utf8');
const strip = (xml) => xml.replace(/<!--[\s\S]*?-->/g, '');
const attrs = (s) => Object.fromEntries([...s.matchAll(/([\w.]+)="([^"]*)"/g)].map(([, k, v]) => [k, v]));

const tour = strip(read('tour.xml'));
const rippa = strip(read('skin/rippa.xml'));
const i18n = strip(read('i18n.xml'));

const scenes = [...tour.matchAll(/<scene ([^>]*)>([\s\S]*?)<\/scene>/g)].map(([, head, body]) => ({
  ...attrs(head),
  body,
  hotspots: [...body.matchAll(/<hotspot ([^>]*?)\/>/g)].map(([, h]) => attrs(h)),
})).map((s) => ({
  ...s,
  links: s.hotspots.filter((h) => h.style === 'nav_spot'),
  photos: s.hotspots.filter((h) => h.style === 'photo_spot'),
}));
const byName = Object.fromEntries(scenes.map((s) => [s.name, s]));
const names = (part) => scenes.filter((s) => s.part === part).map((s) => s.name);

test('the two parts hold the agreed scenes, in order, showroom 3 first', () => {
  assert.deepEqual(names('showroom'), [
    'showroom3', 'showroom4', 'showroom5', 'showroom6', 'showroom7', 'showroom8', 'showroom9',
    'shipping', 'sales', 'showroom2', 'r06',
  ]);
  assert.deepEqual(names('production'), [
    'history', 'mini1', 'mini2', 'mini3', 'mini4', 'mini_store', 'warehouse', 'assembly',
    'large_base', 'forging', 'painting', 'large_store', 'welding',
  ]);
  assert.equal(scenes.length, 24);
  assert.equal(scenes[0].name, 'showroom3');
});

test('each part names its first scene, and only the first part has thumbnails at start', () => {
  const parts = [...tour.matchAll(/<part ([^>]*?)\/>/g)].map(([, p]) => attrs(p));
  assert.deepEqual(parts.map((p) => [p.name, p.first]), [['showroom', 'showroom3'], ['production', 'history']]);
  for (const s of scenes) assert.equal(s.skipthumb === 'true', s.part === 'production', s.name);
});

test('hotspots are links inside the part or photos', () => {
  for (const s of scenes) {
    assert.equal(s.links.length + s.photos.length, s.hotspots.length, `${s.name}: hotspot of another kind`);
    for (const h of s.links) assert.equal(byName[h.linkedscene]?.part, s.part, `${s.name} -> ${h.linkedscene}`);
    assert.equal(new Set(s.hotspots.map((h) => h.name)).size, s.hotspots.length, `${s.name}: duplicate hotspot name`);
  }
});

test('R06 shows its four photos, and every photo file is used', () => {
  assert.deepEqual(byName.r06.photos.map((h) => h.photo), ['r06_maintenance', 'r06_lights', 'r06_seat', 'r06_swing']);
  const used = scenes.flatMap((s) => s.photos.map((h) => `${h.photo}.jpg`));
  assert.deepEqual(readdirSync('photos').filter((f) => !f.startsWith('.')).sort(), used.sort());
});

test('photo files carry no metadata', () => {
  for (const f of readdirSync('photos').filter((f) => f.endsWith('.jpg'))) {
    const head = readFileSync(`photos/${f}`).subarray(0, 4096).toString('latin1');
    assert.doesNotMatch(head, /Exif|ns\.adobe\.com|Photoshop/, f);
  }
});

test('every scene is reachable by hotspots from the start of its part and back', () => {
  for (const [part, first] of [['showroom', 'showroom3'], ['production', 'history']]) {
    const walk = (from) => {
      const seen = new Set([from]);
      for (const n of seen) for (const h of byName[n].links) seen.add(h.linkedscene);
      return seen;
    };
    assert.deepEqual([...walk(first)].sort(), names(part).sort());
    for (const n of names(part)) assert.ok(walk(n).has(first), `${n} cannot get back to ${first}`);
  }
});

test('nothing opens a web page, except the contact button, which is off', () => {
  assert.doesNotMatch(tour + rippa + i18n, /https?:\/\/|product_spot|open_catalog|catalog/);
  assert.equal((tour + rippa).match(/openurl\(/g)?.length, 1);
  assert.match(rippa, /openurl\(get\(distributor\.contact_url\)/);
  assert.match(tour, /<distributor contact_url=""/);
});

test('the interface is #0f5fc2', () => {
  const all = tour + rippa + read('skin/hs_nav.svg') + read('skin/hs_photo.svg');
  assert.doesNotMatch(all, /2D3E50|182D83/i);
  assert.match(rippa, /design_bgcolor="0x0F5FC2"/);
  assert.match(rippa, /design_bgalpha="0\.9"/);
  for (const f of ['skin/hs_nav.svg', 'skin/hs_photo.svg']) assert.match(read(f), /#0F5FC2/, f);
});

test('every text exists in all three languages, with no leftovers', () => {
  const want = ['tour_title', 'contact', 'part_showroom', 'part_production', ...scenes.map((s) => `scene_${s.name}`),
    ...scenes.flatMap((s) => s.photos.map((h) => `photo_${h.photo}`))].sort();
  const tables = [...i18n.matchAll(/<languages ([\s\S]*?)\/>/g)].map(([, t]) => attrs(t));
  assert.deepEqual(tables.map((t) => t.name), ['ru', 'en', 'zh']);
  for (const { name, displayname, ...keys } of tables) assert.deepEqual(Object.keys(keys).sort(), want, name);
});

test('every panorama is complete and none is spare', () => {
  assert.deepEqual(readdirSync('panos').filter((f) => !f.startsWith('.')).sort(), scenes.map((s) => s.pano_id).sort());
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
