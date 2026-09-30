import { ASTGraphIndexer } from './ast_indexer.js';
import { BM25Retriever } from './bm25_retriever.js';

/**
 * Dual-Space Reciprocal Rank Fusion Engine
 * Fuses structural AST call-graph proximity and BM25 lexical relevance.
 */
export class DualSpaceEngine {
  constructor(options = {}) {
    this.alpha = options.alpha !== undefined ? options.alpha : 0.6; // AST vs BM25 weight
    this.rrfConstant = options.rrfConstant || 60;
    this.ast = new ASTGraphIndexer();
    this.bm25 = new BM25Retriever();
  }

  addFile(filepath, content) {
    const astSummary = this.ast.parsePython(filepath, content);
    
    // Index each AST node into BM25
    for (const [nodeId, node] of this.ast.nodes.entries()) {
      if (node.filepath !== filepath) continue;
      const indexableText = `${node.name} ${node.params ? node.params.join(' ') : ''} ${node.docstring} ${node.bodySnippet}`;
      this.bm25.addDocument(nodeId, indexableText);
    }

    return astSummary;
  }

  retrieve(query, topK = 5, maxContextChars = 3500) {
    const bm25Results = this.bm25.score(query);
    
    // If query mentions direct function or class names, extract them for structural seed
    const tokens = this.bm25.tokenize(query);

    // Score AST structural proximity
    const astScores = new Map();
    for (const token of tokens) {
      for (const [nodeId, node] of this.ast.nodes.entries()) {
        const lowerName = node.name.toLowerCase();
        if (lowerName.includes(token)) {
          // Direct name hit
          astScores.set(nodeId, (astScores.get(nodeId) || 0) + 10.0);
          // Boost 1-hop structural neighbors
          const neighbors = this.ast.getNeighbors(nodeId, 1);
          for (const neighbor of neighbors) {
            astScores.set(neighbor.id, (astScores.get(neighbor.id) || 0) + 4.0);
          }
        }
      }
    }

    const astRanked = Array.from(astScores.entries())
      .map(([nodeId, score]) => ({ docId: nodeId, score }))
      .sort((a, b) => b.score - a.score);

    // Compute Reciprocal Rank Fusion (RRF)
    const rrfScores = new Map();

    astRanked.forEach((item, rank) => {
      const rrf = this.alpha / (this.rrfConstant + rank + 1);
      rrfScores.set(item.docId, (rrfScores.get(item.docId) || 0) + rrf);
    });

    bm25Results.forEach((item, rank) => {
      const rrf = (1 - this.alpha) / (this.rrfConstant + rank + 1);
      rrfScores.set(item.docId, (rrfScores.get(item.docId) || 0) + rrf);
    });

    const fused = Array.from(rrfScores.entries())
      .map(([nodeId, rrfScore]) => {
        const node = this.ast.nodes.get(nodeId);
        return {
          nodeId,
          score: rrfScore,
          node
        };
      })
      .sort((a, b) => b.score - a.score)
      .slice(0, topK);

    // Bounded Context Window Packing
    let totalChars = 0;
    const packedNodes = [];

    for (const match of fused) {
      if (!match.node) continue;
      const snippet = match.node.bodySnippet;
      if (totalChars + snippet.length <= maxContextChars) {
        packedNodes.push({
          id: match.nodeId,
          name: match.node.name,
          filepath: match.node.filepath,
          line: match.node.line,
          snippet
        });
        totalChars += snippet.length;
      }
    }

    return {
      query,
      results: fused.map(f => ({
        id: f.nodeId,
        score: f.score,
        name: f.node ? f.node.name : 'unknown',
        filepath: f.node ? f.node.filepath : 'unknown'
      })),
      packed: {
        packedCount: packedNodes.length,
        totalChars,
        packedPrompt: packedNodes.map(p => `# File: ${p.filepath}:${p.line}\n${p.snippet}`).join('\n\n')
      }
    };
  }
}