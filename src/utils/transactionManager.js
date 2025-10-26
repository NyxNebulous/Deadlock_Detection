import { detectDeadlock } from './deadlockDetection'
export class TransactionManager {
  constructor(wfg, transactions, resources) {
    this.wfg = wfg;
    this.transactions = transactions.map(tx => ({
      ...tx,
      heldLocks: [],
      waitingFor: null,
      status: 'active',
    }));
    this.resources = resources.map(res => ({
      ...res,
      lockedBy: null,
      waitQueue: [],
    }));
    this.metrics = {
      operations: 0,
      conflicts: 0,
      avgTime: 0,
      memoryUsage: 0,
      deadlocksDetected: 0,
    };
  }

  acquireLock(txId, resId) {
    const tx = this.transactions.find(t => t.id === txId);
    const res = this.resources.find(r => r.id === resId);

    if (!tx || !res) return { success: false, updated: false };
    if (tx.status !== 'active' && tx.status !== 'waiting') return { success: false, updated: false };
    if (tx.heldLocks.includes(resId)) return { success: true, updated: false };

    if (res.lockedBy === null) {
      res.lockedBy = txId;
      tx.heldLocks.push(resId);
      tx.status = 'active';
      tx.waitingFor = null;
      this.removeWaitEdges(txId);
      return { success: true, updated: true };
    } else {
      if (!res.waitQueue.includes(txId)) {
        res.waitQueue.push(txId);
      }
      tx.waitingFor = resId;
      tx.status = 'waiting';
      const holderTxId = res.lockedBy;
      this.wfg.addEdge(txId, holderTxId);
      this.metrics.conflicts++;
      return { success: false, updated: true };
    }
  }

  releaseLock(txId, resId) {
    const tx = this.transactions.find(t => t.id === txId);
    const res = this.resources.find(r => r.id === resId);

    if (!tx || !res || res.lockedBy !== txId) return { success: false, updated: false };

    res.lockedBy = null;
    tx.heldLocks = tx.heldLocks.filter(id => id !== resId);
    this.removeWaitEdges(txId);

    if (res.waitQueue.length > 0) {
      const nextTxId = res.waitQueue.shift();
      const nextTx = this.transactions.find(t => t.id === nextTxId);
      if (nextTx) {
        res.lockedBy = nextTxId;
        nextTx.heldLocks.push(resId);
        nextTx.status = 'active';
        nextTx.waitingFor = null;
        this.removeWaitEdges(nextTxId);
      }
    }

    return { success: true, updated: true };
  }

  removeWaitEdges(txId) {
    this.wfg.getNeighbors(txId).forEach(neighbor => {
      this.wfg.removeEdge(txId, neighbor);
    });
  }

  detectDeadlock() {
    const result = detectDeadlock(this.wfg);
    if (result.hasCycle) {
      this.metrics.deadlocksDetected += result.cycles.length;
    }
    return result;
  }

  getState() {
    const wfgMetrics = this.wfg.getMetrics();
    return {
      transactions: [...this.transactions],
      resources: [...this.resources],
      wfgEdges: this.wfg.getAllEdges(),
      metrics: {
        ...this.metrics,
        ...wfgMetrics,
      },
    };
  }

  reset() {
    this.transactions.forEach(tx => {
      tx.status = 'active';
      tx.heldLocks = [];
      tx.waitingFor = null;
    });
    this.resources.forEach(res => {
      res.lockedBy = null;
      res.waitQueue = [];
    });
    this.wfg.clear();
    this.metrics = {
      operations: 0,
      conflicts: 0,
      avgTime: 0,
      memoryUsage: 0,
      deadlocksDetected: 0,
    };
  }
}
