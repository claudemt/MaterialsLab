import {mkdir, readFile, readdir, writeFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const root = fileURLToPath(new URL('../', import.meta.url));
const source = path.join(root, 'web/docs');
const target = path.join(root, 'web/data/document-index.json');
const entities = {amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' '};

function decode(text) {
  return text.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, entity) => {
    if (!entity.startsWith('#')) return entities[entity.toLowerCase()] ?? whole;
    const value = entity[1].toLowerCase() === 'x' ? parseInt(entity.slice(2), 16) : Number(entity.slice(1));
    return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : '';
  });
}

function plainText(html) {
  return decode(html.replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<(script|style|nav|footer)\b[^>]*>[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<[^>]+>/g, ' '))
    .replace(/\\[()[\]]/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

function sections(html, filename) {
  const body = html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? html;
  const headings = [...body.matchAll(/<h([1-4])\b([^>]*)>([\s\S]*?)<\/h\1>/gi)];
  const title = plainText(headings.find(h => h[1] === '1')?.[3] ?? html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? filename)
    .replace(/\s*·\s*MaterialsLab\s*$/i, '');
  const documents = [];
  let current = {title, section: '', path: 'docs/' + filename, text: ''};
  if (!headings.length) current.text = plainText(body);
  for (let i = 0; i < headings.length; i++) {
    const heading = headings[i];
    const id = decode(heading[2].match(/\bid\s*=\s*["']([^"']+)["']/i)?.[1] ?? '');
    const label = plainText(heading[3]);
    if (id || heading[1] === '1') {
      if (current.text) documents.push(current);
      current = {title, section: heading[1] === '1' ? '' : label, path: 'docs/' + filename + (id ? '#' + encodeURIComponent(id) : ''), text: ''};
    } else {
      
      current.text += ' ' + label;
    }
    const end = headings[i + 1]?.index ?? body.length;
    current.text += ' ' + plainText(body.slice(heading.index + heading[0].length, end));
    current.text = current.text.trim();
  }
  if (current.text) documents.push(current);
  return documents;
}

try {
  const filenames = (await readdir(source)).filter(name => name.endsWith('.html')).sort();
  if (!filenames.length) throw new Error('No lecture HTML files found.');
  const documents = [];
  for (const filename of filenames) documents.push(...sections(await readFile(path.join(source, filename), 'utf8'), filename));
  if (!documents.length) throw new Error('The document index is empty.');
  if (new Set(documents.map(document => document.path)).size !== documents.length) throw new Error('Duplicate section anchors in the document index.');
  await mkdir(path.dirname(target), {recursive: true});
  await writeFile(target, JSON.stringify({version: 1, documents}) + '\n');
  console.log(`Indexed ${filenames.length} lectures / ${documents.length} sections.`);
} catch (error) {
  console.error('Search index failed:', error.message);
  process.exitCode = 1;
}
