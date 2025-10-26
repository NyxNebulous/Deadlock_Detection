
export function detectDeadlock(wfg) {
  const nodes = wfg.getNodes();
  const visited = new Set();
  const recStack = new Set();
  const cycles = [];

  function dfs(node, path = []) {
    visited.add(node);
    recStack.add(node);
    path.push(node);

    const neighbors = wfg.getNeighbors(node);
    for (const neighbor of neighbors) {
      if (!visited.has(neighbor)) {
        if (dfs(neighbor, [...path])) return true;
      } else if (recStack.has(neighbor)) {
        const cycleStartIndex = path.indexOf(neighbor);
        const cycle = path.slice(cycleStartIndex);
        cycle.push(neighbor);
        if (!isCycleDuplicate(cycles, cycle)) {
          cycles.push(cycle);
        }
        return true;
      }
    }
    recStack.delete(node);
    return false;
  }

  for (const node of nodes) {
    if (!visited.has(node)) {
      dfs(node, []);
    }
  }

  return { hasCycle: cycles.length > 0, cycles };
}

export function isCycleDuplicate(existingCycles, newCycle) {
  const newCycleSet = new Set(newCycle.slice(0, -1));
  for (const cycle of existingCycles) {
    const cycleSet = new Set(cycle.slice(0, -1));
    if (newCycleSet.size === cycleSet.size &&
      [...newCycleSet].every(node => cycleSet.has(node))) {
      return true;
    }
  }
  return false;
}

/**
 * Get edges that are part of deadlock cycles (for highlighting in visualization)
 */
export function getDeadlockEdges(cycles, wfg) {
  const deadlockEdges = new Set();

  cycles.forEach(cycle => {
    for (let i = 0; i < cycle.length - 1; i++) {
      const from = cycle[i];
      const to = cycle[i + 1];
      deadlockEdges.add(`${from}->${to}`);
    }
  });

  return Array.from(deadlockEdges).map(edge => {
    const [from, to] = edge.split('->');
    return { from, to, isDeadlock: true };
  });
}

/**
 * Get node colors based on deadlock involvement
 */
export function getNodeColors(nodes, cycles) {
  const colors = {};
  const deadlockedNodes = new Set();

  cycles.forEach(cycle => {
    cycle.forEach(node => {
      if (node) deadlockedNodes.add(node);
    });
  });

  nodes.forEach(node => {
    colors[node] = deadlockedNodes.has(node) ? 'red' : 'green';
  });

  return colors;
}