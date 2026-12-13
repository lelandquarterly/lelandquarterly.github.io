// Issuu-style flipbook reader for read.html?issue=<Season Year>
import { pdfjsLib, parseIssue } from './issues.js';

const FLIP_MS = 700;

const params = new URLSearchParams(location.search);
const issueName = params.get('issue') || '';
const el = id => document.getElementById(id);
const stage = el('stage'), book = el('book'), leftSlot = el('left'), rightSlot = el('right');
const status = el('status'), indicator = el('indicator');
const prevBtn = el('prev'), nextBtn = el('next');

let pdf, numPages, aspect, pageW, pageH;
let views = [], current = 0, busy = false;
const cache = new Map(); // page number -> Promise<object URL>

function fail(msg) {
  status.textContent = msg;
  status.hidden = false;
}

// A view is what is visible at once. null = no page (closed book side),
// 0 = blank page (pads an odd page count), n = page n.
function buildViews(n) {
  const v = [{ L: null, R: 1 }];
  for (let p = 2; p <= n - 1; p += 2) v.push({ L: p, R: p + 1 <= n - 1 ? p + 1 : 0 });
  if (n > 1) v.push({ L: n, R: null });
  return v;
}

function renderPage(p) {
  if (!cache.has(p)) {
    cache.set(p, (async () => {
      const page = await pdf.getPage(p);
      const base = page.getViewport({ scale: 1 });
      const targetW = Math.min(pageW * Math.min(window.devicePixelRatio || 1, 2), 1800);
      const viewport = page.getViewport({ scale: targetW / base.width });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(viewport.width);
      canvas.height = Math.round(viewport.height);
      await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
      const blob = await new Promise(r => canvas.toBlob(r, 'image/jpeg', 0.9));
      return URL.createObjectURL(blob);
    })());
  }
  return cache.get(p);
}

function fillFace(face, p) {
  face.dataset.page = p === null ? '' : p;
  face.className = face.className.replace(/\b(empty|blank|loading)\b/g, '').trim();
  face.innerHTML = '';
  if (p === null) { face.classList.add('empty'); return; }
  if (p === 0) { face.classList.add('blank'); return; }
  face.classList.add('loading');
  renderPage(p).then(url => {
    if (face.dataset.page !== String(p)) return;
    const img = new Image();
    img.src = url;
    img.alt = `Page ${p}`;
    img.draggable = false;
    face.classList.remove('loading');
    face.appendChild(img);
  }).catch(() => {});
}

function prefetch(i) {
  for (const j of [i - 1, i + 1, i + 2]) {
    const v = views[j];
    if (!v) continue;
    if (v.L) renderPage(v.L);
    if (v.R) renderPage(v.R);
  }
}

// Closed covers sit in the middle of the stage, not on one side of the spine.
function bookShift(v) {
  if (v.L === null) return -pageW / 2;
  if (v.R === null) return pageW / 2;
  return 0;
}

function updateChrome() {
  const v = views[current];
  const shown = [v.L, v.R].filter(p => p);
  indicator.textContent = v.L === null ? `Cover · ${numPages} pages`
    : v.R === null ? `Back cover`
    : `${shown.join('–')} / ${numPages}`;
  prevBtn.disabled = current === 0;
  nextBtn.disabled = current === views.length - 1;
  book.classList.toggle('closed', v.L === null || v.R === null);
}

function show(i) {
  current = i;
  const v = views[i];
  fillFace(leftSlot, v.L);
  fillFace(rightSlot, v.R);
  book.style.transform = `translateX(${bookShift(v)}px)`;
  updateChrome();
  prefetch(i);
}

function makeLeaf(side, front, back) {
  const leaf = document.createElement('div');
  leaf.className = `leaf ${side}`;
  leaf.innerHTML = '<div class="face front"></div><div class="face back"></div>';
  fillFace(leaf.children[0], front);
  fillFace(leaf.children[1], back);
  return leaf;
}

function go(dir) {
  const target = current + dir;
  if (busy || target < 0 || target >= views.length) return;
  busy = true;
  const from = views[current], to = views[target];

  // The leaf is the sheet being turned: it starts on top of the current page
  // and lands on the other side of the spine showing the page on its back.
  const leaf = dir > 0 ? makeLeaf('right', from.R, to.L) : makeLeaf('left', from.L, to.R);
  book.appendChild(leaf);
  // Reveal what lies under the turning sheet.
  if (dir > 0) fillFace(rightSlot, to.R); else fillFace(leftSlot, to.L);

  book.style.transition = `transform ${FLIP_MS}ms ease-in-out`;
  leaf.style.transition = `transform ${FLIP_MS}ms ease-in-out`;
  void leaf.offsetWidth; // start the transition from the initial state
  leaf.classList.add('turned');
  book.style.transform = `translateX(${bookShift(to)}px)`;

  setTimeout(() => {
    leaf.remove();
    book.style.transition = '';
    show(target);
    busy = false;
  }, FLIP_MS + 30);
}

function layout() {
  const toolbarH = el('toolbar').offsetHeight;
  const availW = window.innerWidth - 2 * 64; // room for the arrow buttons
  const availH = window.innerHeight - toolbarH - 48;
  pageH = Math.max(120, Math.min(availH, availW / 2 / aspect));
  pageW = pageH * aspect;
  stage.style.setProperty('--page-w', `${pageW}px`);
  stage.style.setProperty('--page-h', `${pageH}px`);
  book.style.transition = '';
  book.style.transform = `translateX(${bookShift(views[current])}px)`;
}

async function init() {
  if (!issueName || /[\/\\]|\.\./.test(issueName)) return fail('No issue selected.');
  const issue = parseIssue(`${issueName}.pdf`);
  document.title = `${issue.title} · Leland Quarterly`;
  el('title').textContent = `Leland Quarterly, ${issue.title}`;
  el('download').href = issue.file;

  try {
    pdf = await pdfjsLib.getDocument({ url: issue.file }).promise;
  } catch (e) {
    return fail(`Couldn't load “${issue.title}”.`);
  }
  numPages = pdf.numPages;
  const first = (await pdf.getPage(1)).getViewport({ scale: 1 });
  aspect = first.width / first.height;
  views = buildViews(numPages);

  layout();
  show(0);
  status.hidden = true;
  stage.hidden = false;

  prevBtn.addEventListener('click', () => go(-1));
  nextBtn.addEventListener('click', () => go(1));
  leftSlot.addEventListener('click', () => go(-1));
  rightSlot.addEventListener('click', () => go(1));
  document.addEventListener('keydown', e => {
    if (e.key === 'ArrowRight') go(1);
    else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Escape') location.href = 'issues.html';
  });
  let touchX = null;
  stage.addEventListener('touchstart', e => { touchX = e.touches[0].clientX; }, { passive: true });
  stage.addEventListener('touchend', e => {
    if (touchX === null) return;
    const dx = e.changedTouches[0].clientX - touchX;
    if (Math.abs(dx) > 40) go(dx < 0 ? 1 : -1);
    touchX = null;
  });
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(layout, 100);
  });
}

init();
