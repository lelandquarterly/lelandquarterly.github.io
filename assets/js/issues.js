// Shared helpers: find the issue PDFs in /issues, sort them, and render covers.
//
// To add an issue, drop a PDF named "v<volume> i<issue> <season> <year>.pdf"
// (e.g. "v21 i2 winter 2027.pdf") into the issues/ folder. No code changes are needed.
// Issues spanning two quarters join the seasons with a hyphen: "v6 i2 winter-spring 2012.pdf".

import * as pdfjsLib from 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.min.mjs';
pdfjsLib.GlobalWorkerOptions.workerSrc =
  'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/build/pdf.worker.min.mjs';
export { pdfjsLib };

// Used when the site is not served from <owner>.github.io (e.g. a custom domain).
const DEFAULT_REPO = { owner: 'lelandquarterly', repo: 'lelandquarterly.github.io' };
const ISSUES_DIR = 'issues';

// Academic-year order: Fall of the previous year comes first, then Winter, Spring, Summer.
const SEASONS = { fall: 0, winter: 1, spring: 2, summer: 3 };
// Volume 1 was the 2006–07 academic year (Fall 2006).
const FIRST_VOLUME_YEAR = 2006;

const SEASON = '(?:fall|winter|spring|summer)';
const NAME_PATTERN = new RegExp(
  `^(?:v(\\d+)\\s*i(\\d+)\\s+)?(${SEASON}(?:\\s*[-/:+&]\\s*${SEASON})*)\\s+(\\d{4})$`, 'i');

const capitalize = s => s[0].toUpperCase() + s.slice(1);

export function parseIssue(filename) {
  const name = filename.replace(/\.pdf$/i, '');
  const issue = { name, file: `${ISSUES_DIR}/${encodeURIComponent(filename)}`, title: name };
  const m = name.trim().match(NAME_PATTERN);
  if (!m) {
    issue.sortKey = -Infinity; // unrecognised names go last
    return issue;
  }
  const seasons = m[3].toLowerCase().split(/\s*[-/:+&]\s*/);
  const year = Number(m[4]);
  // A combined issue ("spring-fall 2015") is dated by its last season.
  const last = seasons[seasons.length - 1];
  // Fall 2025 belongs to the 2025–26 academic year, alongside Winter/Spring 2026.
  const academicYear = last === 'fall' ? year : year - 1;
  const volume = m[1] ? Number(m[1]) : academicYear - FIRST_VOLUME_YEAR + 1;
  const number = m[2] ? Number(m[2]) : null;

  const when = `${seasons.map(capitalize).join('/')} ${year}`;
  issue.title = number ? `Vol. ${volume} Issue ${number}, ${when}` : `Vol. ${volume}, ${when}`;
  issue.sortKey = volume * 100 + (number ?? SEASONS[last] + 1);
  return issue;
}

function repoFromLocation() {
  const host = location.hostname;
  if (!host.endsWith('.github.io')) return DEFAULT_REPO;
  const owner = host.split('.')[0];
  const firstPath = location.pathname.split('/').filter(Boolean)[0];
  // Project sites live at <owner>.github.io/<repo>/; user/org sites at the root.
  const repo = firstPath && !firstPath.includes('.') ? firstPath : host;
  return { owner, repo };
}

// Local dev servers (VS Code Live Server, python -m http.server) return an HTML
// directory listing for a folder URL. GitHub Pages does not, so fall back to the
// GitHub API there.
async function listFromDirectoryIndex() {
  const res = await fetch(`${ISSUES_DIR}/`);
  if (!res.ok || !(res.headers.get('content-type') || '').includes('html')) return null;
  const doc = new DOMParser().parseFromString(await res.text(), 'text/html');
  const names = [...doc.querySelectorAll('a[href]')]
    .map(a => decodeURIComponent(a.getAttribute('href').split('?')[0].split('/').filter(Boolean).pop() || ''))
    .filter(n => /\.pdf$/i.test(n));
  return names.length ? [...new Set(names)] : null;
}

async function listFromGitHub() {
  const { owner, repo } = repoFromLocation();
  const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/${ISSUES_DIR}`);
  if (!res.ok) throw new Error(`GitHub API returned ${res.status}`);
  return (await res.json())
    .filter(f => f.type === 'file' && /\.pdf$/i.test(f.name))
    .map(f => f.name);
}

export async function listIssues() {
  let names = null;
  try { names = await listFromDirectoryIndex(); } catch (e) { /* fall through */ }
  if (!names) names = await listFromGitHub();
  return names.map(parseIssue).sort((a, b) => b.sortKey - a.sortKey || a.name.localeCompare(b.name));
}

// Renders page 1 of a PDF into an <img>, fetching as little of the file as possible.
export async function renderCover(issue, img, cssWidth) {
  const pdf = await pdfjsLib.getDocument({
    url: issue.file, disableAutoFetch: true, disableStream: true,
  }).promise;
  try {
    const page = await pdf.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const scale = (cssWidth * Math.min(window.devicePixelRatio || 1, 2)) / base.width;
    const viewport = page.getViewport({ scale });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvasContext: canvas.getContext('2d'), viewport }).promise;
    img.src = canvas.toDataURL('image/jpeg', 0.85);
  } finally {
    pdf.destroy();
  }
}
