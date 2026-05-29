/* Main app */

const { useState, useEffect, useRef, useCallback, useMemo } = React;

const DIFF_CONFIG = {
  easy:    { perCell: 5,  completion: 500,   mistake: 50,  hint: 100, targetTime: 600,  timeBonus: 1 },
  medium:  { perCell: 10, completion: 1200,  mistake: 100, hint: 200, targetTime: 900,  timeBonus: 2 },
  hard:    { perCell: 20, completion: 2500,  mistake: 200, hint: 400, targetTime: 1500, timeBonus: 4 },
  master:  { perCell: 40, completion: 5000,  mistake: 400, hint: 800, targetTime: 2400, timeBonus: 8 },
  extreme: { perCell: 80, completion: 10000, mistake: 800, hint: 1600,targetTime: 3600, timeBonus: 16 },
};
const KILLER_MULT = 1.5; // killer scoring multiplier
const DIFF_LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard', master: 'Master', extreme: 'Extreme' };
const MODE_LABEL = { classic: 'Classic', killer: 'Killer' };

function scoreCfg(difficulty, mode) {
  const base = DIFF_CONFIG[difficulty] || DIFF_CONFIG.medium;
  if (mode !== 'killer') return base;
  return {
    perCell:    Math.round(base.perCell * KILLER_MULT),
    completion: Math.round(base.completion * KILLER_MULT),
    mistake:    Math.round(base.mistake * KILLER_MULT),
    hint:       Math.round(base.hint * KILLER_MULT),
    targetTime: Math.round(base.targetTime * 1.25),
    timeBonus:  Math.round(base.timeBonus * KILLER_MULT),
  };
}

const SAVE_KEY = 'sudoku.game.v1';
const HS_KEY = 'sudoku.highscores.v1';
const SETTINGS_KEY = 'sudoku.settings.v1';

function loadHighScores() {
  try {
    const raw = JSON.parse(localStorage.getItem(HS_KEY)) || {};
    // Migration: old shape was { easy: {...}, medium: {...} } — treat as classic
    if (raw && (raw.easy || raw.medium || raw.hard || raw.master || raw.extreme)) {
      const migrated = { classic: {}, killer: {} };
      for (const k of ['easy','medium','hard','master','extreme']) {
        if (raw[k]) migrated.classic[k] = raw[k];
      }
      return migrated;
    }
    return Object.assign({ classic: {}, killer: {} }, raw);
  } catch { return { classic: {}, killer: {} }; }
}
function saveHighScores(hs) { localStorage.setItem(HS_KEY, JSON.stringify(hs)); }
function getBest(hs, mode, diff) {
  return (hs && hs[mode] && hs[mode][diff]) || null;
}

function loadSettings() {
  try {
    return Object.assign(
      { showTimer: true, autoPencil: true, highlightSame: true, theme: 'paper' },
      JSON.parse(localStorage.getItem(SETTINGS_KEY)) || {}
    );
  } catch {
    return { showTimer: true, autoPencil: true, highlightSame: true, theme: 'paper' };
  }
}
function saveSettings(s) { localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); }

function loadGame() {
  try { return JSON.parse(localStorage.getItem(SAVE_KEY)); } catch { return null; }
}
function saveGame(g) {
  try { localStorage.setItem(SAVE_KEY, JSON.stringify(g)); } catch {}
}
function clearGame() { localStorage.removeItem(SAVE_KEY); }

// Bitmask helpers
function maskHas(m, n) { return (m >> (n - 1)) & 1; }
function maskToggle(m, n) { return m ^ (1 << (n - 1)); }
function maskClear(m, n) { return m & ~(1 << (n - 1)); }

function App() {
  const [settings, setSettings] = useState(() => loadSettings());
  const [highScores, setHighScores] = useState(() => loadHighScores());

  // Game state
  const [mode, setMode] = useState('classic'); // 'classic' | 'killer'
  const [difficulty, setDifficulty] = useState('medium');
  const [given, setGiven] = useState(() => new Array(81).fill(false));
  const [solution, setSolution] = useState(() => new Array(81).fill(0));
  const [cells, setCells] = useState(() => new Array(81).fill(0));
  const [marks, setMarks] = useState(() => new Array(81).fill(0));
  const [colors, setColors] = useState(() => new Array(81).fill(0));
  const [locked, setLocked] = useState(() => new Array(81).fill(false)); // correct user entries get locked
  const [cages, setCages] = useState(null);            // [{id, cells, sum}]
  const [cellToCage, setCellToCage] = useState(null); // 81-array of cage ids

  const [selection, setSelection] = useState(() => new Set([40])); // center cell
  const [anchor, setAnchor] = useState(40);

  const [mistakes, setMistakes] = useState(0);
  const [hintsLeft, setHintsLeft] = useState(3);
  const [score, setScore] = useState(0);
  const [time, setTime] = useState(0);
  const [running, setRunning] = useState(false);

  const [pencilMode, setPencilMode] = useState(false);
  const [history, setHistory] = useState([]); // undo stack
  const [hintCells, setHintCells] = useState(() => new Set());

  // Modals
  const [showSplash, setShowSplash] = useState(true);
  const [showDifficulty, setShowDifficulty] = useState(false);
  const [showGameOver, setShowGameOver] = useState(false);
  const [showWin, setShowWin] = useState(false);
  const [savedGame, setSavedGameState] = useState(() => {
    const saved = loadGame();
    if (!saved || !saved.cells) return null;
    const hasProgressClassic = saved.cells.some((v, i) => v && !saved.given[i]);
    const hasProgressKiller = saved.mode === 'killer' && (saved.cells.some((v) => v) || (saved.time || 0) > 0);
    return (hasProgressClassic || hasProgressKiller) ? saved : null;
  });

  const [showHelp, setShowHelp] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [confirm, setConfirm] = useState(null); // { title, body, confirmLabel, onConfirm }
  const [generating, setGenerating] = useState(false);
  const [paused, setPaused] = useState(false);
  const [winInfo, setWinInfo] = useState(null);

  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  // Player-resizable board. `boardSize` is a px width (null = responsive default).
  const [boardSize, setBoardSize] = useState(() => settings.boardSize || null);
  const boardColRef = useRef(null);
  const onBoardResizeStart = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    const grid = gridRef.current;
    const col = boardColRef.current;
    if (!grid) return;
    const startW = grid.getBoundingClientRect().width;
    const startX = e.clientX;
    const startY = e.clientY;
    const minW = 260;
    const maxW = Math.min(col ? col.clientWidth : 760, window.innerHeight * 0.92, 760);
    let finalW = startW;
    const move = (ev) => {
      const delta = Math.max(ev.clientX - startX, ev.clientY - startY); // diagonal
      finalW = Math.round(Math.max(minW, Math.min(maxW, startW + delta)));
      setBoardSize(finalW);
    };
    const up = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      document.body.style.cursor = '';
      setSettings((s) => ({ ...s, boardSize: finalW })); // persist on release only
    };
    document.body.style.cursor = 'nwse-resize';
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
  }, []);
  function flashToast(msg) {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 1600);
  }

  // Pointer / selection drag
  const dragging = useRef(false);        // pointer is down
  const dragActive = useRef(false);      // has moved past threshold
  const dragStart = useRef({ x: 0, y: 0, idx: -1 });
  const dragAdditive = useRef(false);
  const gridRef = useRef(null);

  // ---------- Persistence ----------
  useEffect(() => { saveSettings(settings); }, [settings]);

  // Apply theme to document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme || 'paper');
  }, [settings.theme]);

  // Save game every change while running
  useEffect(() => {
    if (!running && !showGameOver && !showWin) return;
    if (showSplash) return;
    saveGame({
      mode, difficulty, given, solution, cells, marks, colors, locked, cages, cellToCage,
      mistakes, hintsLeft, score, time,
    });
  }, [mode, difficulty, given, solution, cells, marks, colors, locked, cages, cellToCage, mistakes, hintsLeft, score, time, running, showGameOver, showWin, showSplash]);

  // Timer
  useEffect(() => {
    if (!running || paused) return;
    const id = setInterval(() => setTime((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [running, paused]);

  // ---------- Game generation ----------
  function startGame(diff, fromExisting, modeArg) {
    setShowSplash(false);
    setShowDifficulty(false);
    setShowGameOver(false);
    setShowWin(false);
    if (fromExisting) {
      setMode(fromExisting.mode || 'classic');
      setDifficulty(fromExisting.difficulty);
      setGiven(fromExisting.given);
      setSolution(fromExisting.solution);
      setCells(fromExisting.cells);
      setMarks(fromExisting.marks);
      setColors(fromExisting.colors);
      setLocked(fromExisting.locked);
      setCages(fromExisting.cages || null);
      setCellToCage(fromExisting.cellToCage || null);
      setMistakes(fromExisting.mistakes);
      setHintsLeft(fromExisting.hintsLeft);
      setScore(fromExisting.score);
      setTime(fromExisting.time);
      setSelection(new Set([40]));
      setAnchor(40);
      setHistory([]);
      setRunning(true);
      return;
    }
    const useMode = modeArg || mode;
    setGenerating(true);
    setTimeout(() => {
      if (useMode === 'killer') {
        const { puzzle, solution: sol, cages: cgs, cellToCage: ctc } = SudokuEngine.generateKiller(diff);
        const newGiven = puzzle.map((v) => v !== 0);
        setMode('killer');
        setDifficulty(diff);
        setGiven(newGiven);
        setSolution(sol);
        setCells(puzzle.slice());
        setMarks(new Array(81).fill(0));
        setColors(new Array(81).fill(0));
        setLocked(newGiven.slice());
        setCages(cgs);
        setCellToCage(ctc);
      } else {
        const { puzzle, solution: sol } = SudokuEngine.generate(diff);
        const newGiven = puzzle.map((v) => v !== 0);
        setMode('classic');
        setDifficulty(diff);
        setGiven(newGiven);
        setSolution(sol);
        setCells(puzzle.slice());
        setMarks(new Array(81).fill(0));
        setColors(new Array(81).fill(0));
        setLocked(newGiven.slice());
        setCages(null);
        setCellToCage(null);
      }
      setMistakes(0);
      setHintsLeft(3);
      setScore(0);
      setTime(0);
      setSelection(new Set([40]));
      setAnchor(40);
      setHistory([]);
      setRunning(true);
      setGenerating(false);
      setHintCells(new Set());
    }, 30);
  }

  function newGame(diff, modeArg) {
    clearGame();
    startGame(diff || difficulty, null, modeArg);
  }

  // Reset current puzzle — keep givens, wipe all user state
  function resetPuzzle() {
    const fresh = cells.map((v, i) => (given[i] ? v : 0));
    setCells(fresh);
    setMarks(new Array(81).fill(0));
    setColors(new Array(81).fill(0));
    setLocked(given.slice());
    setMistakes(0);
    setHintsLeft(3);
    setScore(0);
    setTime(0);
    setHistory([]);
    setHintCells(new Set());
    setSelection(new Set([40]));
    setAnchor(40);
    setRunning(true);
    setPaused(false);
    flashToast('Puzzle reset');
  }

  // Has the user made any progress worth confirming over?
  function hasProgress() {
    if (mistakes > 0 || hintsLeft < 3 || score > 0) return true;
    for (let i = 0; i < 81; i++) {
      if (!given[i] && cells[i] !== 0) return true;
      if (marks[i] !== 0) return true;
      if (colors[i] !== 0) return true;
    }
    return false;
  }

  function confirmThen(opts, action) {
    if (!hasProgress() || !running) { action(); return; }
    setConfirm({ ...opts, onConfirm: () => { setConfirm(null); action(); } });
  }

  // Initial mount no-op now — savedGame is initialized lazily from useState above
  useEffect(() => {}, []);

  // ---------- Undo ----------
  function pushHistory() {
    setHistory((h) => {
      const snap = { cells: cells.slice(), marks: marks.slice(), colors: colors.slice(), locked: locked.slice(), mistakes, hintsLeft, score };
      const next = h.concat([snap]);
      if (next.length > 80) next.shift();
      return next;
    });
  }
  function undo() {
    if (history.length === 0) return;
    const last = history[history.length - 1];
    setCells(last.cells);
    setMarks(last.marks);
    setColors(last.colors);
    setLocked(last.locked);
    // Mistakes and hints are permanent — undo never refunds them.
    const madeMistake = mistakes > last.mistakes;
    const usedHint = hintsLeft < last.hintsLeft;
    // Keep the current score (penalty stays) if this step was a mistake or hint;
    // otherwise revert the points from the placement being undone.
    if (!madeMistake && !usedHint) {
      setScore(last.score);
    }
    setHistory((h) => h.slice(0, -1));
  }

  // ---------- Conflict computation ----------
  const sameNumber = useMemo(() => {
    if (!settings.highlightSame) return 0;
    // Use number in anchor (last clicked) cell
    if (anchor == null) return 0;
    return cells[anchor] || 0;
  }, [anchor, cells, settings.highlightSame]);

  const conflicts = useMemo(() => {
    // a placed user number that does not match solution
    const s = new Set();
    for (let i = 0; i < 81; i++) {
      if (!given[i] && cells[i] !== 0 && cells[i] !== solution[i]) s.add(i);
    }
    return s;
  }, [cells, given, solution]);

  const numberCounts = useMemo(() => SudokuEngine.numberCounts(cells), [cells]);

  // Per-cage live stats — used to color cages in violation (over sum / duplicates / wrong final sum)
  const cageProblems = useMemo(() => {
    if (!cages || !cellToCage) return null;
    const stats = SudokuEngine.cageStats(cells, cages, cellToCage);
    return stats.map((s) => ({ ...s, bad: s.hasDup || s.overSum || s.wrongSumComplete }));
  }, [cells, cages, cellToCage]);

  // ---------- Selection / pointer handling ----------
  const onPointerDown = useCallback((i, e) => {
    if (paused) return;
    e.preventDefault();
    dragging.current = true;
    dragActive.current = false;
    dragStart.current = { x: e.clientX, y: e.clientY, idx: i };
    const additive = e.shiftKey || e.metaKey || e.ctrlKey;
    dragAdditive.current = additive;
    setAnchor(i);
    setSelection((sel) => {
      if (additive) {
        const next = new Set(sel);
        if (next.has(i)) next.delete(i); else next.add(i);
        return next;
      }
      return new Set([i]);
    });
  }, [paused]);

  // No-op kept for compatibility; we hit-test on pointermove instead
  const onPointerEnter = useCallback(() => {}, []);

  const onPointerUp = useCallback(() => {
    dragging.current = false;
    dragActive.current = false;
  }, []);

  // Hit-test a cell from pointer coords (more reliable than onPointerEnter for drag)
  useEffect(() => {
    function onMove(e) {
      if (!dragging.current) return;
      const dx = e.clientX - dragStart.current.x;
      const dy = e.clientY - dragStart.current.y;
      // 8px threshold before treating motion as a drag
      if (!dragActive.current && Math.hypot(dx, dy) < 8) return;
      dragActive.current = true;
      const grid = gridRef.current;
      if (!grid) return;
      const rect = grid.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      if (x < 0 || y < 0 || x >= rect.width || y >= rect.height) return;
      const col = Math.min(8, Math.max(0, Math.floor((x / rect.width) * 9)));
      const row = Math.min(8, Math.max(0, Math.floor((y / rect.height) * 9)));
      const idx = row * 9 + col;
      setSelection((sel) => {
        if (sel.has(idx)) return sel;
        const next = new Set(sel);
        next.add(idx);
        return next;
      });
    }
    window.addEventListener('pointermove', onMove);
    return () => window.removeEventListener('pointermove', onMove);
  }, []);

  // ---------- Number input ----------
  function applyNumberToSelection(n) {
    if (paused || !running) return;
    const targets = Array.from(selection);
    if (targets.length === 0) return;

    if (pencilMode) {
      pushHistory();
      // Toggle pencil mark in all targets that are not given/locked and empty
      setMarks((prev) => {
        const next = prev.slice();
        // If all eligible targets already have this mark, remove from all; else add to all
        const eligible = targets.filter((i) => !given[i] && !locked[i] && cells[i] === 0);
        if (eligible.length === 0) return prev;
        const allHave = eligible.every((i) => maskHas(next[i], n));
        for (const i of eligible) {
          next[i] = allHave ? maskClear(next[i], n) : (next[i] | (1 << (n - 1)));
        }
        return next;
      });
      return;
    }

    // Real placement — only meaningful for single-cell selection
    if (targets.length !== 1) {
      flashToast('Select one cell to place');
      return;
    }
    const i = targets[0];
    if (given[i] || locked[i]) return;
    if (cells[i] === n) return;
    pushHistory();
    const cfg = scoreCfg(difficulty, mode);
    const correct = solution[i] === n;
    setCells((prev) => { const c = prev.slice(); c[i] = n; return c; });
    setMarks((prev) => { const m = prev.slice(); m[i] = 0; return m; });
    if (correct) {
      setLocked((prev) => { const L = prev.slice(); L[i] = true; return L; });
      setScore((s) => s + cfg.perCell);
      if (settings.autoPencil) {
        setMarks((prev) => {
          const m = prev.slice();
          for (const p of SudokuEngine.peers(i)) m[p] = maskClear(m[p], n);
          return m;
        });
      }
      // Check win
      setTimeout(() => checkWin(), 0);
    } else {
      setMistakes((mm) => {
        const next = mm + 1;
        if (next >= 3) {
          setRunning(false);
          setShowGameOver(true);
        }
        return next;
      });
      setScore((s) => Math.max(0, s - cfg.mistake));
    }
  }

  function checkWin() {
    setCells((current) => {
      const won = current.every((v, i) => v === solution[i]);
      if (!won) return current;
      // Finalize
      const cfg = scoreCfg(difficulty, mode);
      setRunning(false);
      const timeRemaining = Math.max(0, cfg.targetTime - time);
      const timeBonus = timeRemaining * cfg.timeBonus;
      let finalScore = score + cfg.completion + timeBonus;
      setScore(finalScore);
      // High score
      const hs = loadHighScores();
      if (!hs[mode]) hs[mode] = {};
      const prev = hs[mode][difficulty];
      const isBest = !prev || finalScore > prev.score;
      if (isBest) {
        hs[mode][difficulty] = { score: finalScore, time, date: Date.now() };
        saveHighScores(hs);
        setHighScores(hs);
      }
      setWinInfo({ score: finalScore, time, timeBonus, completion: cfg.completion, isBest, prevBest: prev ? prev.score : null });
      setShowWin(true);
      clearGame();
      return current;
    });
  }

  function clearSelection() {
    if (paused || !running) return;
    const targets = Array.from(selection);
    if (targets.length === 0) return;
    const eligible = targets.filter((i) => !given[i] && !locked[i]);
    if (eligible.length === 0) return;
    pushHistory();
    setCells((prev) => { const c = prev.slice(); for (const i of eligible) c[i] = 0; return c; });
    setMarks((prev) => { const m = prev.slice(); for (const i of eligible) m[i] = 0; return m; });
  }

  function applyColor(c) {
    if (paused || !running) return;
    const targets = Array.from(selection);
    if (targets.length === 0) return;
    pushHistory();
    setColors((prev) => { const cs = prev.slice(); for (const i of targets) cs[i] = c; return cs; });
  }

  function useHint() {
    if (paused || !running) return;
    if (hintsLeft <= 0) { flashToast('No hints left'); return; }
    // Pick an empty cell — prefer one in the selection, else random
    const targets = Array.from(selection).filter((i) => cells[i] === 0 && !given[i]);
    let target;
    if (targets.length > 0) {
      target = targets[Math.floor(Math.random() * targets.length)];
    } else {
      const empties = [];
      for (let i = 0; i < 81; i++) if (cells[i] === 0 && !given[i]) empties.push(i);
      if (empties.length === 0) return;
      target = empties[Math.floor(Math.random() * empties.length)];
    }
    pushHistory();
    const cfg = scoreCfg(difficulty, mode);
    setCells((prev) => { const c = prev.slice(); c[target] = solution[target]; return c; });
    setMarks((prev) => { const m = prev.slice(); m[target] = 0; return m; });
    setLocked((prev) => { const L = prev.slice(); L[target] = true; return L; });
    setHintsLeft((h) => h - 1);
    setScore((s) => Math.max(0, s - cfg.hint));
    // Auto-pencil cleanup
    if (settings.autoPencil) {
      const v = solution[target];
      setMarks((prev) => {
        const m = prev.slice();
        for (const p of SudokuEngine.peers(target)) m[p] = maskClear(m[p], v);
        return m;
      });
    }
    setHintCells(new Set([target]));
    setTimeout(() => setHintCells(new Set()), 1500);
    setTimeout(() => checkWin(), 0);
  }

  // ---------- Keyboard ----------
  useEffect(() => {
    function onKey(e) {
      if (showSplash || showDifficulty || showGameOver || showWin || showHelp) return;
      const tag = (e.target.tagName || '').toLowerCase();
      if (tag === 'input' || tag === 'textarea') return;

      if (e.key >= '1' && e.key <= '9') {
        e.preventDefault();
        applyNumberToSelection(parseInt(e.key, 10));
        return;
      }
      if (e.key === 'Backspace' || e.key === 'Delete') {
        e.preventDefault();
        clearSelection();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        undo();
        return;
      }
      if (e.key === ' ') {
        e.preventDefault();
        setPencilMode((p) => !p);
        return;
      }
      if (e.key.toLowerCase() === 'h') { useHint(); return; }
      if (e.key.toLowerCase() === 'p') { setPaused((p) => !p); return; }
      const arrows = { ArrowUp: -9, ArrowDown: 9, ArrowLeft: -1, ArrowRight: 1 };
      if (arrows[e.key] != null) {
        e.preventDefault();
        const cur = anchor != null ? anchor : 40;
        let next = cur + arrows[e.key];
        if (e.key === 'ArrowLeft' && cur % 9 === 0) return;
        if (e.key === 'ArrowRight' && cur % 9 === 8) return;
        if (next < 0 || next > 80) return;
        setAnchor(next);
        setSelection((sel) => {
          if (e.shiftKey) { const s = new Set(sel); s.add(next); return s; }
          return new Set([next]);
        });
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  // eslint-disable-next-line
  }, [showSplash, showDifficulty, showGameOver, showWin, showHelp, selection, anchor, cells, marks, given, locked, pencilMode, paused, running, history, mistakes, hintsLeft, score]);

  // ---------- Pointer up listener globally ----------
  useEffect(() => {
    function up() { dragging.current = false; }
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, []);

  // ---------- Render ----------
  const savedGameForUI = savedGame;
  const hasResumable = !!savedGameForUI;

  return (
    <div className="app-shell">
      <div className="board-col" ref={boardColRef} style={boardSize ? { '--board-size': boardSize + 'px' } : undefined}>
        <Header
          difficulty={`${MODE_LABEL[mode]} · ${DIFF_LABEL[difficulty]}`}
          mistakes={mistakes}
          hintsLeft={hintsLeft}
          score={score}
          time={time}
          showTimer={settings.showTimer}
          onToggleTimer={() => setSettings((s) => ({ ...s, showTimer: !s.showTimer }))}
          onNewGame={() => setShowDifficulty(true)}
          onPause={() => setPaused((p) => !p)}
          paused={paused}
          onOpenSettings={() => setShowSettings(true)}
        />
        <div className={`board-frame ${paused ? 'is-paused' : ''}`} style={{ position: 'relative', width: 'var(--board-size)' }}>
          <div className="board-blur-wrap">
            <Grid
              cells={cells}
              given={given}
              marks={marks}
              colors={colors}
              selection={selection}
              sameNumber={sameNumber}
              conflicts={conflicts}
              hintCells={hintCells}
              cages={cages}
              cellToCage={cellToCage}
              cageProblems={cageProblems}
              gridRef={gridRef}
              onPointerDown={onPointerDown}
              onPointerEnter={onPointerEnter}
              onPointerUp={onPointerUp}
            />
          </div>
          {paused ? (
            <button className="pause-overlay" onClick={() => setPaused(false)}>
              <span className="pause-icon" aria-hidden="true">
                <svg viewBox="0 0 24 24" width="28" height="28" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
              </span>
              <span className="pause-label">Paused</span>
              <span className="pause-hint">Click to resume</span>
            </button>
          ) : null}
          <div
            className="board-resize-handle"
            onPointerDown={onBoardResizeStart}
            role="slider"
            aria-label="Resize board (drag)"
            title="Drag to resize the board"
          >
            <svg viewBox="0 0 10 10" width="12" height="12" aria-hidden="true">
              <path d="M9 1L1 9M9 4L4 9M9 7L7 9" stroke="currentColor" strokeWidth="1" fill="none" strokeLinecap="round"/>
            </svg>
          </div>
        </div>
        <NumberPad
          counts={numberCounts}
          pencilMode={pencilMode}
          onNumber={(n) => applyNumberToSelection(n)}
        />
      </div>

      <div className="side-col">
        <div className="side-card">
          <div className="side-card-title">Tools</div>
          <div className="toolgrid">
            <ToolButton
              icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M14 4l6 6L9 21H3v-6L14 4z"/><path d="M13 5l6 6"/></svg>}
              label="Pencil"
              active={pencilMode}
              onClick={() => setPencilMode((p) => !p)}
              title="Pencil mode (Space)"
            />
            <ToolButton
              icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round"><path d="M3 10h18"/><path d="M7 14l-2 6"/><path d="M17 14l2 6"/><path d="M10 14v6"/><path d="M14 14v6"/><rect x="6" y="4" width="12" height="6" rx="1"/></svg>}
              label="Erase"
              onClick={clearSelection}
              title="Erase (Backspace)"
            />
            <ToolButton
              icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 18h6"/><path d="M10 22h4"/><path d="M12 2a7 7 0 0 0-4 12.7c.7.6 1 1.5 1 2.3v1h6v-1c0-.8.3-1.7 1-2.3A7 7 0 0 0 12 2z"/></svg>}
              label="Hint"
              badge={hintsLeft}
              onClick={useHint}
              disabled={hintsLeft <= 0}
              title="Hint (H)"
            />
            <ToolButton
              icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M9 14l-4-4 4-4"/><path d="M5 10h9a5 5 0 0 1 0 10h-3"/></svg>}
              label="Undo"
              onClick={undo}
              disabled={history.length === 0}
              title="Undo (⌘Z)"
            />
          </div>
        </div>

        <div className="side-card">
          <ColorPalette
            active={null}
            onPick={(c) => applyColor(c)}
            onClear={() => applyColor(0)}
          />
          <div style={{ fontFamily: "'Inter'", fontSize: 11, color: 'var(--ink-faded)', marginTop: 10, lineHeight: 1.5 }}>
            Drag, or ⌘/Ctrl+click cells, then pick a swatch to colour them.
          </div>
        </div>

        <div className="side-card">
          <div className="side-card-title">Game</div>
          <div className="action-row">
            <button className="btn btn-primary" onClick={() => setShowDifficulty(true)}>New game</button>
            <button
              className="btn"
              onClick={() => confirmThen(
                { title: 'Restart with a new puzzle?', body: `Your current ${DIFF_LABEL[difficulty]} progress will be lost.`, confirmLabel: 'New puzzle' },
                () => newGame(difficulty),
              )}
              disabled={!running && !showGameOver}
            >New puzzle</button>
            <button
              className="btn"
              onClick={() => confirmThen(
                { title: 'Reset this puzzle?', body: 'Same puzzle, blank slate. Score and time reset to zero.', confirmLabel: 'Reset' },
                resetPuzzle,
              )}
              disabled={!running && !showGameOver}
            >Reset</button>
            <button className="btn btn-ghost" onClick={() => setShowHelp(true)}>How to play</button>
          </div>
        </div>

        <div className="side-card">
          <div className="side-card-title">Best scores · {MODE_LABEL[mode]}</div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', rowGap: 8, columnGap: 12 }}>
            {Object.keys(DIFF_LABEL).map((k) => {
              const best = getBest(highScores, mode, k);
              return (
                <React.Fragment key={k}>
                  <span style={{ fontFamily: "'Lora', serif", fontSize: 15 }}>{DIFF_LABEL[k]}</span>
                  <span style={{ fontFamily: "'Lora', serif", fontSize: 15, fontWeight: 600, fontVariantNumeric: 'tabular-nums', color: best ? 'var(--ink)' : 'var(--ink-faded)' }}>
                    {best ? best.score.toLocaleString() : '—'}
                  </span>
                </React.Fragment>
              );
            })}
          </div>
        </div>
      </div>

      {/* Splash */}
      {showSplash && (
        <Modal dismissable={false}>
          <div className="modal-sub">Welcome</div>
          <h2 className="modal-title">Sudoku</h2>
          <p style={{ color: 'var(--ink-soft)', fontSize: 14, lineHeight: 1.6, marginBottom: 18 }}>
            Two flavours, five difficulties. Pencil marks, cell colouring, multi-cell input, 3 mistakes and 3 hints per game.
          </p>
          {hasResumable && (
            <div className="diff-picker" style={{ marginBottom: 14 }}>
              <button
                className="diff-row is-current"
                onClick={() => { setSavedGameState(null); startGame(null, savedGameForUI); }}
              >
                <div className="diff-row-main">
                  <span className="diff-name">Resume game</span>
                  <span className="diff-desc">
                    {MODE_LABEL[savedGameForUI.mode || 'classic']} · {DIFF_LABEL[savedGameForUI.difficulty]} · {fmtTime(savedGameForUI.time)} · {savedGameForUI.mistakes}/3 mistakes
                  </span>
                </div>
                <div className="diff-row-side">
                  <span className="diff-best-label">Score</span>
                  <span className="diff-best">{savedGameForUI.score.toLocaleString()}</span>
                </div>
              </button>
            </div>
          )}
          <NewGamePanel
            initialMode={mode}
            currentDifficulty={difficulty}
            highScores={highScores}
            onStart={(d, m) => { setDifficulty(d); startGame(d, null, m); }}
          />
        </Modal>
      )}

      {/* Difficulty picker */}
      {showDifficulty && !showSplash && (
        <Modal onClose={() => setShowDifficulty(false)}>
          <NewGamePanel
            initialMode={mode}
            currentDifficulty={difficulty}
            highScores={highScores}
            onStart={(d, m) => { setDifficulty(d); newGame(d, m); }}
            header={(<>
              <div className="modal-sub">Choose a level</div>
              <h2 className="modal-title">New game</h2>
              <p style={{ color: 'var(--ink-soft)', fontSize: 13, lineHeight: 1.5, marginTop: -10, marginBottom: 16 }}>
                {running && hasProgress() ? 'Your current puzzle will be discarded.' : 'Pick a flavour and a difficulty.'}
              </p>
            </>)}
          />
          <div className="modal-actions">
            <button className="btn btn-ghost" onClick={() => setShowDifficulty(false)}>Cancel</button>
          </div>
        </Modal>
      )}

      {/* Settings */}
      {showSettings && (
        <Modal onClose={() => setShowSettings(false)}>
          <div className="modal-sub">Personalise</div>
          <h2 className="modal-title">Settings</h2>

          <div className="side-card-title" style={{ marginTop: 18, marginBottom: 10 }}>Theme</div>
          <ThemePicker
            value={settings.theme}
            onPick={(t) => setSettings((s) => ({ ...s, theme: t }))}
          />

          <div className="side-card-title" style={{ marginTop: 22, marginBottom: 4 }}>Gameplay</div>
          <div className="setting-row">
            <span>Auto-remove pencil marks</span>
            <button
              className={`toggle ${settings.autoPencil ? 'is-on' : ''}`}
              onClick={() => setSettings((s) => ({ ...s, autoPencil: !s.autoPencil }))}
            />
          </div>
          <div className="setting-row">
            <span>Highlight same number</span>
            <button
              className={`toggle ${settings.highlightSame ? 'is-on' : ''}`}
              onClick={() => setSettings((s) => ({ ...s, highlightSame: !s.highlightSame }))}
            />
          </div>
          <div className="setting-row">
            <span>Show timer</span>
            <button
              className={`toggle ${settings.showTimer ? 'is-on' : ''}`}
              onClick={() => setSettings((s) => ({ ...s, showTimer: !s.showTimer }))}
            />
          </div>

          <div className="modal-actions">
            <button className="btn btn-primary" onClick={() => setShowSettings(false)}>Done</button>
          </div>
        </Modal>
      )}

      {/* Confirm */}
      {confirm && (
        <Modal onClose={() => setConfirm(null)}>
          <div className="modal-sub">Confirm</div>
          <h2 className="modal-title">{confirm.title}</h2>
          <p style={{ color: 'var(--ink-soft)', fontSize: 14, lineHeight: 1.6 }}>{confirm.body}</p>
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={confirm.onConfirm}>{confirm.confirmLabel || 'Confirm'}</button>
            <button className="btn btn-ghost" onClick={() => setConfirm(null)}>Cancel</button>
          </div>
        </Modal>
      )}

      {/* Generating */}
      {generating && (
        <Modal dismissable={false}>
          <div className="modal-sub">One moment</div>
          <h2 className="modal-title">Shuffling…</h2>
          <p style={{ color: 'var(--ink-soft)', fontSize: 14 }}>Carving a fresh {MODE_LABEL[mode]} · {DIFF_LABEL[difficulty]} puzzle for you.</p>
        </Modal>
      )}

      {/* Game over */}
      {showGameOver && (
        <Modal dismissable={false}>
          <div className="modal-sub">Game over</div>
          <h2 className="modal-title">Three strikes.</h2>
          <p style={{ color: 'var(--ink-soft)', fontSize: 14, lineHeight: 1.6 }}>
            You can keep poking at this puzzle if you like — your score is locked at {score.toLocaleString()}.
          </p>
          <div className="result-stats">
            <div className="result-stat"><span className="result-stat-label">Score</span><span className="result-stat-value">{score.toLocaleString()}</span></div>
            <div className="result-stat"><span className="result-stat-label">Time</span><span className="result-stat-value">{fmtTime(time)}</span></div>
          </div>
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={() => setShowDifficulty(true)}>New game</button>
            <button className="btn" onClick={() => { setShowGameOver(false); }}>Keep solving</button>
          </div>
        </Modal>
      )}

      {/* Win */}
      <Confetti active={showWin} duration={5000} />
      {showWin && winInfo && (
        <Modal dismissable={false}>
          <div className="modal-sub">Solved · {MODE_LABEL[mode]} · {DIFF_LABEL[difficulty]}</div>
          <h2 className="modal-title">Beautifully done.</h2>
          <div className="result-stats">
            <div className="result-stat"><span className="result-stat-label">Final score</span><span className="result-stat-value">{winInfo.score.toLocaleString()}</span></div>
            <div className="result-stat"><span className="result-stat-label">Time</span><span className="result-stat-value">{fmtTime(winInfo.time)}</span></div>
            <div className="result-stat"><span className="result-stat-label">Completion</span><span className="result-stat-value">+{winInfo.completion.toLocaleString()}</span></div>
            <div className="result-stat"><span className="result-stat-label">Time bonus</span><span className="result-stat-value">+{winInfo.timeBonus.toLocaleString()}</span></div>
          </div>
          {winInfo.isBest && <span className="new-best">★ New best for {DIFF_LABEL[difficulty]}</span>}
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={() => setShowDifficulty(true)}>New game</button>
            <button className="btn" onClick={() => setShowWin(false)}>Admire the grid</button>
          </div>
        </Modal>
      )}

      {/* Help */}
      {showHelp && (
        <Modal onClose={() => setShowHelp(false)}>
          <div className="modal-sub">Reference</div>
          <h2 className="modal-title">How to play</h2>
          <p style={{ color: 'var(--ink-soft)', fontSize: 13, lineHeight: 1.6 }}>
            Fill every row, column, and 3×3 box with 1–9. Select cells with a click, drag a region, or ⌘/Ctrl-click to add. With multiple cells selected, switch to Pencil mode and type a digit to mark all of them at once.
          </p>
          <div className="kbd-list" style={{ marginTop: 12 }}>
            <div className="kbd-row"><span>Place / pencil</span><kbd>1–9</kbd></div>
            <div className="kbd-row"><span>Erase</span><kbd>⌫</kbd></div>
            <div className="kbd-row"><span>Pencil mode</span><kbd>Space</kbd></div>
            <div className="kbd-row"><span>Undo</span><kbd>⌘Z</kbd></div>
            <div className="kbd-row"><span>Hint</span><kbd>H</kbd></div>
            <div className="kbd-row"><span>Pause</span><kbd>P</kbd></div>
            <div className="kbd-row"><span>Move cursor</span><kbd>↑↓←→</kbd></div>
            <div className="kbd-row"><span>Add cell</span><kbd>Shift+click</kbd></div>
          </div>
          <div className="modal-actions">
            <button className="btn btn-primary" onClick={() => setShowHelp(false)}>Got it</button>
          </div>
        </Modal>
      )}

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}

function NewGamePanel({ initialMode, currentDifficulty, highScores, onStart, header, helpText }) {
  const [pickerMode, setPickerMode] = useState(initialMode || 'classic');
  return (
    <>
      {header}
      <ModeToggle value={pickerMode} onChange={setPickerMode} />
      {helpText}
      <DifficultyPicker
        current={currentDifficulty}
        highScores={(highScores && highScores[pickerMode]) || {}}
        onPick={(d) => onStart(d, pickerMode)}
      />
    </>
  );
}

ReactDOM.createRoot(document.getElementById('root')).render(<App />);
