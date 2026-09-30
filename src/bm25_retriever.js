/**
 * Code-Aware BM25 Lexical Retriever
 * Sub-tokenizes identifiers (camelCase, snake_case, dot paths) with Okapi BM25 scoring.
 */
export class BM25Retriever {
  constructor(k1 = 1.5, b = 0.75) {
    this.k1 = k1;
    this.b = b;
    this.documents = new Map(); // docId -> { text, length, tokens }
    this.invertedIndex = new Map(); // term -> Map(docId -> freq)
    this.avgDocLength = 0;
    this.totalDocs = 0;
  }

  tokenize(text) {
    if (!text) return [];
    // Split camelCase and snake_case and dot syntax
    const cleaned = text
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/[_\./\\:\-()[\]{}'",;<>!=]/g, ' ')
      .toLowerCase();
    
    return cleaned
      .split(/\s+/)
      .map(t => t.trim())
      .filter(t => t.length > 1 && !/^[0-9]+$/.test(t));
  }

  addDocument(docId, text) {
    const tokens = this.tokenize(text);
    const docLen = tokens.length;
    
    const freqMap = new Map();
    for (const t of tokens) {
      freqMap.set(t, (freqMap.get(t) || 0) + 1);
    }

    this.documents.set(docId, {
      text,
      length: docLen,
      tokens: freqMap
    });

    for (const [term, freq] of freqMap.entries()) {
      if (!this.invertedIndex.has(term)) {
        this.invertedIndex.set(term, new Map());
      }
      this.invertedIndex.get(term).set(docId, freq);
    }

    this.totalDocs = this.documents.size;
    let sumLength = 0;
    for (const doc of this.documents.values()) {
      sumLength += doc.length;
    }
    this.avgDocLength = this.totalDocs > 0 ? sumLength / this.totalDocs : 0;
  }

  score(query) {
    const queryTokens = this.tokenize(query);
    const scores = new Map();

    for (const term of queryTokens) {
      const posting = this.invertedIndex.get(term);
      if (!posting) continue;

      const docFreq = posting.size;
      // Robertson-Jones IDF formula
      const idf = Math.log((this.totalDocs - docFreq + 0.5) / (docFreq + 0.5) + 1);

      for (const [docId, freq] of posting.entries()) {
        const doc = this.documents.get(docId);
        const tf = freq;
        const norm = 1 - this.b + this.b * (doc.length / (this.avgDocLength || 1));
        const termScore = idf * ((tf * (this.k1 + 1)) / (tf + this.k1 * norm));

        scores.set(docId, (scores.get(docId) || 0) + termScore);
      }
    }

    return Array.from(scores.entries())
      .map(([docId, score]) => ({ docId, score }))
      .sort((a, b) => b.score - a.score);
  }
}