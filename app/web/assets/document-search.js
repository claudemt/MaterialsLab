const INDEX_URL = new URL('../data/document-index.json', import.meta.url);
const normalize = text => String(text ?? '').normalize('NFKC').toLowerCase().replace(/[\u2010-\u2015\u2212]/g, '-').replace(/\s+/g, ' ').trim();
let indexPromise;

async function documents() {
  if (!indexPromise) {
    indexPromise = fetch(INDEX_URL).then(async response => {
      if (!response.ok) throw new Error('讲义索引读取失败。');
      const index = await response.json();
      if (index.version !== 1 || !Array.isArray(index.documents)) throw new Error('讲义索引格式不正确。');
      return index.documents.map(document => ({
        ...document,
        normalized: {title: normalize(document.title), section: normalize(document.section), text: normalize(document.text)}
      }));
    }).catch(error => { indexPromise = undefined; throw error; });
  }
  return indexPromise;
}

function excerpt(text, terms) {
  const normalized = normalize(text);
  const hits = terms.map(term => normalized.indexOf(term)).filter(index => index >= 0);
  const start = Math.max(0, (hits.length ? Math.min(...hits) : 0) - 35);
  const end = Math.min(text.length, start + 135);
  return (start ? '…' : '') + text.slice(start, end).trim() + (end < text.length ? '…' : '');
}


export async function searchDocuments(query, {limit = 6} = {}) {
  const phrase = normalize(query).slice(0, 160);
  const terms = [...new Set(phrase.split(' ').filter(Boolean))].slice(0, 8);
  const count = Number.isFinite(Number(limit)) ? Math.max(0, Math.min(20, Math.floor(Number(limit)))) : 6;
  if (!terms.length || !count) return [];
  const matches = [];
  for (const document of await documents()) {
    const {title, section, text} = document.normalized;
    if (!terms.every(term => title.includes(term) || section.includes(term) || text.includes(term))) continue;
    let score = 0;
    for (const term of terms) {
      if (title.includes(term)) score += 5;
      if (section.includes(term)) score += 12;
      if (text.includes(term)) score += 3;
    }
    if (section.includes(phrase)) score += 15;
    if (title.includes(phrase)) score += 8;
    if (text.includes(phrase)) score += 4;
    matches.push({document, score});
  }
  matches.sort((a, b) => b.score - a.score);
  return matches.slice(0, count).map(({document}) => ({title: document.title, section: document.section, path: document.path, excerpt: excerpt(document.text, terms)}));
}
