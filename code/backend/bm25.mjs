const stopWords = new Set(
  'а без бы в во да для до и из или как к какие какой какие-то может мне мой на над не но о об от перед по под при про с со то у что чтобы это я дай подскажи подбери подготовь потренировать вопросы вопрос junior backend бэкенд собеседование интервью'.split(' ')
);

function tokenize(text) {
  const words = text.toLowerCase().replaceAll('ё', 'е').match(/[\p{L}\p{N}]+/gu) ?? [];
  return words.filter(word => word.length > 1 && !stopWords.has(word));
}

export function createBm25(documents, { k1 = 1.2, b = 0.75 } = {}) {
  const postings = new Map();
  const lengths = new Map();
  for (const document of documents) {
    const tokens = tokenize(`${document.title} ${document.topic} ${document.text} ${document.question}`);
    lengths.set(document.id, tokens.length);
    for (const token of tokens) {
      if (!postings.has(token)) postings.set(token, new Map());
      const frequencies = postings.get(token);
      frequencies.set(document.id, (frequencies.get(document.id) ?? 0) + 1);
    }
  }
  const average = [...lengths.values()].reduce((sum, length) => sum + length, 0) / (documents.length || 1);
  const byId = new Map(documents.map(doc => [doc.id, doc]));

  return {
    search(query, k) {
      const scores = new Map();
      for (const token of new Set(tokenize(query))) {
        const frequencies = postings.get(token);
        if (!frequencies) continue;
        const df = frequencies.size;
        const idf = Math.log1p((documents.length - df + 0.5) / (df + 0.5));
        for (const [id, tf] of frequencies) {
          const norm = 1 - b + b * lengths.get(id) / average;
          const score = idf * tf * (k1 + 1) / (tf + k1 * norm);
          scores.set(id, (scores.get(id) ?? 0) + score);
        }
      }
      return [...scores].sort(([idA, a], [idB, b]) => b - a || idA.localeCompare(idB))
        .slice(0, k).map(([id, score]) => ({ document: byId.get(id), score }));
    }
  };
}
