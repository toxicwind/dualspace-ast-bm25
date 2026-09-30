/**
 * AST Structural Graph Indexer
 * Extracts call graphs, async routines, classes, methods, and lexical boundaries.
 */
export class ASTGraphIndexer {
  constructor() {
    this.nodes = new Map(); // id -> node metadata
    this.edges = [];        // { from, to, type }
    this.fileMap = new Map(); // filepath -> [node_ids]
  }

  parsePython(filepath, content) {
    const lines = content.split('\n');
    const fileNodes = [];
    let currentClass = null;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const trimmed = line.trim();

      // Detect Class definition
      const classMatch = trimmed.match(/^class\s+([A-Za-z0-9_]+)(\((.*?)\))?:/);
      if (classMatch) {
        const className = classMatch[1];
        const bases = classMatch[3] ? classMatch[3].split(',').map(s => s.trim()).filter(Boolean) : [];
        const nodeId = `${filepath}::class::${className}`;
        const node = {
          id: nodeId,
          type: 'class',
          name: className,
          filepath,
          line: i + 1,
          bases,
          docstring: '',
          bodySnippet: lines.slice(i, Math.min(i + 15, lines.length)).join('\n')
        };
        this.nodes.set(nodeId, node);
        fileNodes.push(nodeId);
        currentClass = className;
        continue;
      }

      // Detect async or sync function definition
      const fnMatch = trimmed.match(/^(async\s+)?def\s+([A-Za-z0-9_]+)\s*\((.*?)\)(\s*->\s*.*?)?:/);
      if (fnMatch) {
        const isAsync = !!fnMatch[1];
        const fnName = fnMatch[2];
        const params = fnMatch[3] ? fnMatch[3].split(',').map(s => s.trim()).filter(Boolean) : [];
        const qualifiedName = currentClass ? `${currentClass}.${fnName}` : fnName;
        const nodeId = `${filepath}::fn::${qualifiedName}`;
        
        let doc = '';
        if (i + 1 < lines.length && lines[i + 1].trim().startsWith('"""')) {
          doc = lines[i + 1].trim();
        }

        const node = {
          id: nodeId,
          type: isAsync ? 'async_function' : 'function',
          name: qualifiedName,
          isAsync,
          filepath,
          line: i + 1,
          params,
          docstring: doc,
          bodySnippet: lines.slice(i, Math.min(i + 20, lines.length)).join('\n')
        };
        this.nodes.set(nodeId, node);
        fileNodes.push(nodeId);

        if (currentClass) {
          const classNodeId = `${filepath}::class::${currentClass}`;
          this.edges.push({ from: classNodeId, to: nodeId, type: 'defines_method' });
        }
      }

      // Reset class context if unindented non-comment/empty line encountered
      if (currentClass && line.length > 0 && !line.startsWith(' ') && !line.startsWith('\t') && !line.startsWith('#')) {
        if (!classMatch) {
          currentClass = null;
        }
      }
    }

    // Extract call edges across the file
    for (const [id, node] of this.nodes.entries()) {
      if (node.filepath !== filepath) continue;
      for (const [otherId, otherNode] of this.nodes.entries()) {
        if (id === otherId) continue;
        const baseName = otherNode.name.split('.').pop();
        const callRegex = new RegExp(`\\b${baseName}\\s*\\(`, 'g');
        if (callRegex.test(node.bodySnippet)) {
          this.edges.push({ from: id, to: otherId, type: 'calls' });
        }
      }
    }

    this.fileMap.set(filepath, fileNodes);
    return {
      nodeCount: fileNodes.length,
      edgeCount: this.edges.filter(e => e.from.startsWith(filepath)).length
    };
  }

  getNeighbors(nodeId, depth = 1) {
    const visited = new Set([nodeId]);
    let currentLevel = [nodeId];

    for (let d = 0; d < depth; d++) {
      const nextLevel = [];
      for (const curr of currentLevel) {
        for (const edge of this.edges) {
          if (edge.from === curr && !visited.has(edge.to)) {
            visited.add(edge.to);
            nextLevel.push(edge.to);
          }
          if (edge.to === curr && !visited.has(edge.from)) {
            visited.add(edge.from);
            nextLevel.push(edge.from);
          }
        }
      }
      currentLevel = nextLevel;
    }

    return Array.from(visited).map(id => this.nodes.get(id)).filter(Boolean);
  }
}