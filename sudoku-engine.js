// Sudoku engine: generator + solver + uniqueness check
(function () {
  const N = 9;

  function emptyGrid() {
    return Array.from({ length: 81 }, () => 0);
  }

  function cloneGrid(g) { return g.slice(); }

  function rowOf(i) { return Math.floor(i / 9); }
  function colOf(i) { return i % 9; }
  function boxOf(i) { return Math.floor(rowOf(i) / 3) * 3 + Math.floor(colOf(i) / 3); }

  function isSafe(grid, idx, val) {
    const r = rowOf(idx), c = colOf(idx), b = boxOf(idx);
    for (let k = 0; k < 9; k++) {
      if (grid[r * 9 + k] === val) return false;
      if (grid[k * 9 + c] === val) return false;
      const br = Math.floor(b / 3) * 3 + Math.floor(k / 3);
      const bc = (b % 3) * 3 + (k % 3);
      if (grid[br * 9 + bc] === val) return false;
    }
    return true;
  }

  function shuffled(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  // Fill a complete valid solution via randomized backtracking
  function fillSolution(grid) {
    for (let i = 0; i < 81; i++) {
      if (grid[i] === 0) {
        const nums = shuffled([1, 2, 3, 4, 5, 6, 7, 8, 9]);
        for (const v of nums) {
          if (isSafe(grid, i, v)) {
            grid[i] = v;
            if (fillSolution(grid)) return true;
            grid[i] = 0;
          }
        }
        return false;
      }
    }
    return true;
  }

  // Count solutions (stops at 2)
  function countSolutions(grid, limit = 2) {
    let count = 0;
    function recurse() {
      if (count >= limit) return;
      let idx = -1;
      for (let i = 0; i < 81; i++) {
        if (grid[i] === 0) { idx = i; break; }
      }
      if (idx === -1) { count++; return; }
      for (let v = 1; v <= 9; v++) {
        if (isSafe(grid, idx, v)) {
          grid[idx] = v;
          recurse();
          grid[idx] = 0;
          if (count >= limit) return;
        }
      }
    }
    recurse();
    return count;
  }

  // Remove cells from a full solution to create a puzzle with unique solution
  // targetGivens: number of clues to leave
  function carvePuzzle(solution, targetGivens) {
    const puzzle = cloneGrid(solution);
    const indices = shuffled(Array.from({ length: 81 }, (_, i) => i));
    let givens = 81;
    for (const idx of indices) {
      if (givens <= targetGivens) break;
      const backup = puzzle[idx];
      if (backup === 0) continue;
      puzzle[idx] = 0;
      // check uniqueness
      const test = cloneGrid(puzzle);
      if (countSolutions(test, 2) !== 1) {
        puzzle[idx] = backup; // revert
      } else {
        givens--;
      }
    }
    return puzzle;
  }

  // Generate puzzle for difficulty
  // Each difficulty has a target number of clues (lower = harder)
  const DIFFICULTY_GIVENS = {
    easy: 42,
    medium: 34,
    hard: 30,
    master: 27,
    extreme: 24,
  };

  function generate(difficulty) {
    const target = DIFFICULTY_GIVENS[difficulty] || 34;
    const solution = emptyGrid();
    fillSolution(solution);
    const puzzle = carvePuzzle(solution, target);
    return { puzzle, solution };
  }

  // Given a partial puzzle grid, compute which numbers are "complete" (used 9 times correctly)
  function numberCounts(grid) {
    const counts = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < 81; i++) {
      if (grid[i] >= 1 && grid[i] <= 9) counts[grid[i]]++;
    }
    return counts;
  }

  // Check whether the user-completed grid equals the solution
  function isComplete(grid, solution) {
    for (let i = 0; i < 81; i++) {
      if (grid[i] !== solution[i]) return false;
    }
    return true;
  }

  // Peer cells (same row, col, box) of an index — for auto pencil-mark removal
  function peers(idx) {
    const out = new Set();
    const r = rowOf(idx), c = colOf(idx);
    const br = Math.floor(r / 3) * 3;
    const bc = Math.floor(c / 3) * 3;
    for (let k = 0; k < 9; k++) {
      out.add(r * 9 + k);
      out.add(k * 9 + c);
      out.add((br + Math.floor(k / 3)) * 9 + (bc + (k % 3)));
    }
    out.delete(idx);
    return Array.from(out);
  }

  // ---------------- Killer Sudoku ----------------

  // Neighbors of a cell (orthogonal)
  function neighbors(idx) {
    const r = rowOf(idx), c = colOf(idx);
    const out = [];
    if (r > 0) out.push((r - 1) * 9 + c);
    if (r < 8) out.push((r + 1) * 9 + c);
    if (c > 0) out.push(r * 9 + (c - 1));
    if (c < 8) out.push(r * 9 + (c + 1));
    return out;
  }

  // Carve cages from a complete solution. Each cage is a connected region
  // where the solution digits don't repeat. Returns {cages, cellToCage}.
  function carveCages(solution, sizeBuckets) {
    const cellToCage = new Array(81).fill(-1);
    const cages = [];
    let next = 0;

    function pickTargetSize() {
      return sizeBuckets[Math.floor(Math.random() * sizeBuckets.length)];
    }

    while (true) {
      // find first unassigned cell
      let seed = -1;
      for (let i = next; i < 81; i++) {
        if (cellToCage[i] === -1) { seed = i; break; }
      }
      if (seed === -1) break;
      next = seed + 1;
      const target = pickTargetSize();
      const cage = [seed];
      const digitsUsed = new Set([solution[seed]]);
      cellToCage[seed] = cages.length;
      while (cage.length < target) {
        // Frontier: unassigned neighbors of any cage cell whose digit isn't already used
        const frontierSet = new Set();
        for (const cellIdx of cage) {
          for (const nb of neighbors(cellIdx)) {
            if (cellToCage[nb] === -1 && !digitsUsed.has(solution[nb])) {
              frontierSet.add(nb);
            }
          }
        }
        if (frontierSet.size === 0) break;
        const frontier = Array.from(frontierSet);
        const pick = frontier[Math.floor(Math.random() * frontier.length)];
        cage.push(pick);
        digitsUsed.add(solution[pick]);
        cellToCage[pick] = cages.length;
      }
      const sum = cage.reduce((s, i) => s + solution[i], 0);
      const sorted = cage.slice().sort((a, b) => a - b);
      cages.push({ id: cages.length, cells: sorted, sum });
    }

    // Post-process: merge any 1-cell cages with smallest neighboring cage
    // (single-cell cages are essentially givens; keep some for easy, eliminate for harder)
    return { cages, cellToCage };
  }

  function mergeSingletons(cages, cellToCage, solution, allowSingles) {
    if (allowSingles) return { cages, cellToCage };
    let changed = true;
    while (changed) {
      changed = false;
      for (let i = 0; i < cages.length; i++) {
        const cage = cages[i];
        if (cage.cells.length !== 1) continue;
        const idx = cage.cells[0];
        // find a neighbor cage whose digits don't conflict with this cell's digit
        const myDigit = solution[idx];
        let target = -1;
        const seen = new Set();
        for (const nb of neighbors(idx)) {
          const nbCageId = cellToCage[nb];
          if (nbCageId === i || seen.has(nbCageId)) continue;
          seen.add(nbCageId);
          const nbCage = cages[nbCageId];
          if (nbCage.cells.some((c) => solution[c] === myDigit)) continue;
          if (target === -1 || nbCage.cells.length < cages[target].cells.length) target = nbCageId;
        }
        if (target === -1) continue;
        // merge i into target
        const tgt = cages[target];
        tgt.cells = tgt.cells.concat([idx]).sort((a, b) => a - b);
        tgt.sum += myDigit;
        cellToCage[idx] = target;
        // remove cage i (mark for removal)
        cages.splice(i, 1);
        // reindex
        for (let k = 0; k < cages.length; k++) cages[k].id = k;
        for (let k = 0; k < 81; k++) {
          // anything > i is now offset
          if (cellToCage[k] > i) cellToCage[k]--;
        }
        changed = true;
        break;
      }
    }
    return { cages, cellToCage };
  }

  // Killer solver — counts solutions up to `limit`
  function solveKiller(initial, cages, cellToCage, limit = 2) {
    const grid = initial.slice();
    const cageCount = cages.length;
    const cageSum = new Array(cageCount).fill(0);
    const cageMask = new Array(cageCount).fill(0);
    const cageEmpty = new Array(cageCount).fill(0);
    for (let c = 0; c < cageCount; c++) cageEmpty[c] = cages[c].cells.length;

    const rowMask = new Array(9).fill(0);
    const colMask = new Array(9).fill(0);
    const boxMask = new Array(9).fill(0);

    for (let i = 0; i < 81; i++) {
      const v = grid[i];
      if (v) {
        const r = Math.floor(i / 9), c = i % 9, b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
        const bit = 1 << (v - 1);
        rowMask[r] |= bit; colMask[c] |= bit; boxMask[b] |= bit;
        const ci = cellToCage[i];
        cageSum[ci] += v; cageMask[ci] |= bit; cageEmpty[ci]--;
      }
    }

    let count = 0;
    function recurse() {
      if (count >= limit) return;
      // Find empty cell with fewest candidates (MRV)
      let bestIdx = -1, bestCands = 10, bestList = 0;
      for (let i = 0; i < 81; i++) {
        if (grid[i]) continue;
        const r = Math.floor(i / 9), c = i % 9, b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
        const ci = cellToCage[i];
        const remEmpty = cageEmpty[ci];
        const remSum = cages[ci].sum - cageSum[ci];
        const forbidden = rowMask[r] | colMask[c] | boxMask[b] | cageMask[ci];
        let cands = 0, list = 0;
        for (let v = 1; v <= 9; v++) {
          const bit = 1 << (v - 1);
          if (forbidden & bit) continue;
          if (remEmpty === 1) { if (v !== remSum) continue; }
          else { if (v >= remSum) continue; }
          cands++;
          list |= bit;
        }
        if (cands === 0) return;
        if (cands < bestCands) { bestCands = cands; bestIdx = i; bestList = list; if (cands === 1) break; }
      }
      if (bestIdx === -1) { count++; return; }
      const i = bestIdx;
      const r = Math.floor(i / 9), c = i % 9, b = Math.floor(r / 3) * 3 + Math.floor(c / 3);
      const ci = cellToCage[i];
      for (let v = 1; v <= 9; v++) {
        const bit = 1 << (v - 1);
        if (!(bestList & bit)) continue;
        grid[i] = v;
        rowMask[r] |= bit; colMask[c] |= bit; boxMask[b] |= bit;
        cageMask[ci] |= bit; cageSum[ci] += v; cageEmpty[ci]--;
        recurse();
        grid[i] = 0;
        rowMask[r] &= ~bit; colMask[c] &= ~bit; boxMask[b] &= ~bit;
        cageMask[ci] &= ~bit; cageSum[ci] -= v; cageEmpty[ci]++;
        if (count >= limit) return;
      }
    }
    recurse();
    return count;
  }

  const KILLER_PROFILES = {
    // sizeBuckets weight which cage sizes are picked; givens = pre-filled digits revealed.
    // More givens + smaller cages = easier. Extreme is a pure (no-given) killer.
    easy:    { sizes: [2, 2, 2, 3, 3],       allowSingles: true,  givens: 26, maxTries: 6 },
    medium:  { sizes: [2, 2, 3, 3, 4],       allowSingles: true,  givens: 14, maxTries: 6 },
    hard:    { sizes: [2, 3, 3, 4, 4],       allowSingles: false, givens: 7,  maxTries: 8 },
    master:  { sizes: [3, 3, 4, 4, 5],       allowSingles: false, givens: 2,  maxTries: 10 },
    extreme: { sizes: [3, 4, 4, 5, 5, 6],    allowSingles: false, givens: 0,  maxTries: 12 },
  };

  // Reveal `count` givens from the solution such that they're spread around the grid.
  function pickGivens(solution, count) {
    if (count <= 0) return emptyGrid();
    const puzzle = emptyGrid();
    const indices = shuffled(Array.from({ length: 81 }, (_, i) => i));
    // Spread: prefer not clustering — greedily take cells, lightly avoiding
    // putting too many in the same box early.
    const boxCounts = new Array(9).fill(0);
    const chosen = [];
    for (const idx of indices) {
      if (chosen.length >= count) break;
      const b = boxOf(idx);
      // soft cap of ceil(count/9)+1 per box for even spread
      const cap = Math.ceil(count / 9) + 1;
      if (boxCounts[b] >= cap) continue;
      chosen.push(idx);
      boxCounts[b]++;
    }
    // top up if spread constraint left us short
    if (chosen.length < count) {
      for (const idx of indices) {
        if (chosen.length >= count) break;
        if (!chosen.includes(idx)) chosen.push(idx);
      }
    }
    for (const idx of chosen) puzzle[idx] = solution[idx];
    return puzzle;
  }

  function generateKiller(difficulty) {
    const profile = KILLER_PROFILES[difficulty] || KILLER_PROFILES.medium;
    for (let tryIdx = 0; tryIdx < profile.maxTries; tryIdx++) {
      const solution = emptyGrid();
      fillSolution(solution);
      let { cages, cellToCage } = carveCages(solution, profile.sizes);
      ({ cages, cellToCage } = mergeSingletons(cages, cellToCage, solution, profile.allowSingles));
      const puzzle = pickGivens(solution, profile.givens);
      // Verify unique solution given the cages + givens
      const count = solveKiller(puzzle, cages, cellToCage, 2);
      if (count === 1) {
        return { puzzle, solution, cages, cellToCage };
      }
    }
    // Fall back: regenerate once more and accept (givens only make it more constrained)
    const solution = emptyGrid();
    fillSolution(solution);
    let { cages, cellToCage } = carveCages(solution, profile.sizes);
    ({ cages, cellToCage } = mergeSingletons(cages, cellToCage, solution, profile.allowSingles));
    const puzzle = pickGivens(solution, profile.givens);
    return { puzzle, solution, cages, cellToCage };
  }

  // Compute live cage stats from the user grid (for hinting / coloring)
  function cageStats(cells, cages, cellToCage) {
    const stats = cages.map((cage) => {
      let filled = 0, sum = 0, hasDup = false;
      const seen = new Set();
      for (const i of cage.cells) {
        const v = cells[i];
        if (v) {
          filled++; sum += v;
          if (seen.has(v)) hasDup = true;
          seen.add(v);
        }
      }
      const complete = filled === cage.cells.length;
      const overSum = sum > cage.sum;
      const wrongSumComplete = complete && sum !== cage.sum;
      return { filled, sum, hasDup, complete, overSum, wrongSumComplete };
    });
    return stats;
  }

  window.SudokuEngine = {
    generate,
    generateKiller,
    isComplete,
    numberCounts,
    peers,
    rowOf, colOf, boxOf,
    cageStats,
  };
})();
