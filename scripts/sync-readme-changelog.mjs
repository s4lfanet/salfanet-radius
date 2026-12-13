import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = process.cwd();
const changelogPath = resolve(root, 'CHANGELOG.md');
const readmePath = resolve(root, 'README.md');

const startMarker = '<!-- AUTO-CHANGELOG:START -->';
const endMarker = '<!-- AUTO-CHANGELOG:END -->';
const maxEntries = 5;

function extractEntries(changelogText) {
  const rawSections = changelogText
    // Judul entri bisa "## [5.51.0] - ..." (rilis web) atau "## 13 Des 2026 (42)" (rilis harian).
    .split('\n## ')
    .slice(1)
    .map((part) => `## ${part}`)
    .map((section) => section.split('\n---\n')[0].trim())
    .filter(Boolean);

  return rawSections.slice(0, maxEntries).map((section) => {
    const lines = section.split('\n');
    const header = (lines[0] || '').trim();
    const body = lines.slice(1).join('\n').trim();

    const headingMatch = header.match(/^## \[([^\]]+)\]\s*[—-]\s*(.+)$/);
    const heading = headingMatch
      ? `### v${headingMatch[1]} — ${headingMatch[2]}`
      : header.replace(/^##\s*/, '### ');

    return `${heading}\n\n${body}`.trim();
  });
}

function updateReadme(readmeText, renderedEntries) {
  const block = `${startMarker}\n\n${renderedEntries}\n\n${endMarker}`;
  const pattern = new RegExp(`${startMarker}[\\s\\S]*?${endMarker}`);

  if (!pattern.test(readmeText)) {
    throw new Error('README marker block not found. Add AUTO-CHANGELOG markers first.');
  }

  return readmeText.replace(pattern, block);
}

// A Windows checkout has CRLF line ends; entries are split on "\n---\n", so normalise first.
const changelogText = readFileSync(changelogPath, 'utf8').replace(/\r\n/g, '\n');
const readmeText = readFileSync(readmePath, 'utf8');

const entries = extractEntries(changelogText);
if (entries.length === 0) {
  throw new Error('No version entries found in CHANGELOG.md');
}

const rendered = entries.join('\n\n');
let nextReadme = updateReadme(readmeText, rendered);

// Versi APK terbaru diambil dari pubspec Admin; kelima aplikasi selalu dinaikkan bersama.
try {
  const pubspec = readFileSync(resolve(root, 'mobile/admin_app/pubspec.yaml'), 'utf8');
  const apk = pubspec.match(/^version:\s*([0-9.]+)\+/m)?.[1];
  if (apk) {
    nextReadme = nextReadme.replace(/^> \*\*APK terbaru:\*\*.*$/m, `> **APK terbaru:** ${apk} (Admin, Teknisi, Kolektor, Agen, Pelanggan)`);
  }
} catch {
  // Tanpa pubspec (checkout parsial), biarkan baris APK apa adanya.
}

if (nextReadme !== readmeText) {
  writeFileSync(readmePath, nextReadme, 'utf8');
  console.log('README.md updated from CHANGELOG.md');
} else {
  console.log('README.md already up to date');
}
