
export class BaseWFG {
  constructor(name) {
    this.name = name;
    this.operationCount = 0;
    this.totalTime = 0;
    this.operations = [];
  }

  trackOperation(operationName, fn) {
    const startTime = performance.now();
    const result = fn();
    const endTime = performance.now();
    const duration = endTime - startTime;

    this.operationCount++;
    this.totalTime += duration;
    this.operations.push({ name: operationName, duration, timestamp: Date.now() });

    return result;
  }

  getAverageTime() {
    return this.operationCount > 0 ? this.totalTime / this.operationCount : 0;
  }

  getMetrics() {
    return {
      operations: this.operationCount,
      totalTime: this.totalTime,
      avgTime: this.getAverageTime(),
      memoryUsage: this.estimateMemoryUsage(),
    };
  }

  estimateMemoryUsage() {
    return 0;
  }

  resetMetrics() {
    this.operationCount = 0;
    this.totalTime = 0;
    this.operations = [];
  }
}

export  class AdjacencyListWFG extends BaseWFG {
  constructor() {
    super('Adjacency List');
    this.adjacencyList = {};
  }

  addEdge(from, to) {
    return this.trackOperation('addEdge', () => {
      if (!this.adjacencyList[from]) {
        this.adjacencyList[from] = [];
      }
      if (!this.adjacencyList[from].includes(to)) {
        this.adjacencyList[from].push(to);
      }
      if (!this.adjacencyList[to]) {
        this.adjacencyList[to] = [];
      }
    });
  }

  removeEdge(from, to) {
    return this.trackOperation('removeEdge', () => {
      if (this.adjacencyList[from]) {
        this.adjacencyList[from] = this.adjacencyList[from].filter(node => node !== to);
      }
    });
  }

  hasEdge(from, to) {
    return this.trackOperation('hasEdge', () => {
      return this.adjacencyList[from] ? this.adjacencyList[from].includes(to) : false;
    });
  }

  getNeighbors(node) {
    return this.trackOperation('getNeighbors', () => {
      return this.adjacencyList[node] || [];
    });
  }

  getAllEdges() {
    return this.trackOperation('getAllEdges', () => {
      const edges = [];
      for (const from in this.adjacencyList) {
        for (const to of this.adjacencyList[from]) {
          edges.push({ from, to });
        }
      }
      return edges;
    });
  }

  getNodes() {
    return Object.keys(this.adjacencyList);
  }

  clear() {
    this.adjacencyList = {};
    this.resetMetrics();
  }

  estimateMemoryUsage() {
    const nodes = Object.keys(this.adjacencyList).length;
    const edges = this.getAllEdges().length;
    return (nodes * 50) + (edges * 20);
  }
}

export class AdjacencyMatrixWFG extends BaseWFG {
  constructor(nodes = []) {
    super('Adjacency Matrix');
    this.nodes = [...nodes];
    this.nodeIndexMap = {};
    this.matrix = [];
    this.initializeMatrix();
  }

  initializeMatrix() {
    const size = this.nodes.length;
    this.matrix = Array(size).fill(null).map(() => Array(size).fill(0));
    this.nodes.forEach((node, index) => {
      this.nodeIndexMap[node] = index;
    });
  }

  addNode(nodeId) {
    if (this.nodeIndexMap[nodeId] !== undefined) return;
    const newIndex = this.nodes.length;
    this.nodes.push(nodeId);
    this.nodeIndexMap[nodeId] = newIndex;
    const newSize = this.nodes.length;
    for (let i = 0; i < this.matrix.length; i++) {
      this.matrix[i].push(0);
    }
    this.matrix.push(Array(newSize).fill(0));
  }

  addEdge(from, to) {
    return this.trackOperation('addEdge', () => {
      if (this.nodeIndexMap[from] === undefined) this.addNode(from);
      if (this.nodeIndexMap[to] === undefined) this.addNode(to);
      const fromIndex = this.nodeIndexMap[from];
      const toIndex = this.nodeIndexMap[to];
      this.matrix[fromIndex][toIndex] = 1;
    });
  }

  removeEdge(from, to) {
    return this.trackOperation('removeEdge', () => {
      if (this.nodeIndexMap[from] === undefined || this.nodeIndexMap[to] === undefined) return;
      const fromIndex = this.nodeIndexMap[from];
      const toIndex = this.nodeIndexMap[to];
      this.matrix[fromIndex][toIndex] = 0;
    });
  }

  hasEdge(from, to) {
    return this.trackOperation('hasEdge', () => {
      if (this.nodeIndexMap[from] === undefined || this.nodeIndexMap[to] === undefined) return false;
      const fromIndex = this.nodeIndexMap[from];
      const toIndex = this.nodeIndexMap[to];
      return this.matrix[fromIndex][toIndex] === 1;
    });
  }

  getNeighbors(node) {
    return this.trackOperation('getNeighbors', () => {
      if (this.nodeIndexMap[node] === undefined) return [];
      const fromIndex = this.nodeIndexMap[node];
      const neighbors = [];
      for (let i = 0; i < this.matrix[fromIndex].length; i++) {
        if (this.matrix[fromIndex][i] === 1) {
          neighbors.push(this.nodes[i]);
        }
      }
      return neighbors;
    });
  }

  getAllEdges() {
    return this.trackOperation('getAllEdges', () => {
      const edges = [];
      for (let i = 0; i < this.matrix.length; i++) {
        for (let j = 0; j < this.matrix[i].length; j++) {
          if (this.matrix[i][j] === 1) {
            edges.push({ from: this.nodes[i], to: this.nodes[j] });
          }
        }
      }
      return edges;
    });
  }

  getNodes() {
    return [...this.nodes];
  }

  clear() {
    this.initializeMatrix();
    this.resetMetrics();
  }

  estimateMemoryUsage() {
    const size = this.nodes.length;
    return (size * size * 4) + (size * 50);
  }
}

export class HashMapSetsWFG extends BaseWFG {
  constructor() {
    super('HashMap of Sets');
    this.adjacencyMap = new Map();
  }

  addEdge(from, to) {
    return this.trackOperation('addEdge', () => {
      if (!this.adjacencyMap.has(from)) {
        this.adjacencyMap.set(from, new Set());
      }
      this.adjacencyMap.get(from).add(to);
      if (!this.adjacencyMap.has(to)) {
        this.adjacencyMap.set(to, new Set());
      }
    });
  }

  removeEdge(from, to) {
    return this.trackOperation('removeEdge', () => {
      if (this.adjacencyMap.has(from)) {
        this.adjacencyMap.get(from).delete(to);
      }
    });
  }

  hasEdge(from, to) {
    return this.trackOperation('hasEdge', () => {
      return this.adjacencyMap.has(from) && this.adjacencyMap.get(from).has(to);
    });
  }

  getNeighbors(node) {
    return this.trackOperation('getNeighbors', () => {
      if (!this.adjacencyMap.has(node)) return [];
      return Array.from(this.adjacencyMap.get(node));
    });
  }

  getAllEdges() {
    return this.trackOperation('getAllEdges', () => {
      const edges = [];
      for (const [from, neighbors] of this.adjacencyMap.entries()) {
        for (const to of neighbors) {
          edges.push({ from, to });
        }
      }
      return edges;
    });
  }

  getNodes() {
    return Array.from(this.adjacencyMap.keys());
  }

  clear() {
    this.adjacencyMap.clear();
    this.resetMetrics();
  }

  estimateMemoryUsage() {
    const nodes = this.adjacencyMap.size;
    const edges = this.getAllEdges().length;
    return (nodes * 60) + (edges * 25);
  }
}
