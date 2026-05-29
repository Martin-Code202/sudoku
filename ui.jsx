// UI components shared by the app
// Exposes: Header, Grid, NumberPad, Controls, Modal, Splash, GameOver, Win, HighScores

const sudokuStyles = {
  page: {
    maxWidth: 1280,
    margin: '0 auto',
    padding: '28px 32px 60px',
    display: 'grid',
    gridTemplateColumns: 'minmax(0, 1fr) 320px',
    gap: 36,
    alignItems: 'start',
  },
  pageMobile: {
    gridTemplateColumns: '1fr',
  },
  brand: {
    display: 'flex',
    alignItems: 'baseline',
    gap: 14,
  },
  brandTitle: {
    fontFamily: "'Lora', serif",
    fontSize: 40,
    fontWeight: 600,
    letterSpacing: '-0.01em',
    margin: 0,
    color: 'var(--ink)',
  },
  brandSub: {
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: 11,
    letterSpacing: '0.18em',
    textTransform: 'uppercase',
    color: 'var(--ink-faded)',
  },
  header: {
    display: 'flex',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingBottom: 18,
    marginBottom: 22,
    borderBottom: '1px solid var(--paper-edge)',
  },
  headerStats: {
    display: 'flex',
    gap: 28,
    alignItems: 'flex-end',
  },
  stat: { display: 'flex', flexDirection: 'column', gap: 2, alignItems: 'flex-end' },
  statLabel: {
    fontFamily: "'JetBrains Mono', monospace",
    fontSize: 10,
    letterSpacing: '0.16em',
    textTransform: 'uppercase',
    color: 'var(--ink-faded)',
  },
  statValue: {
    fontFamily: "'Lora', serif",
    fontSize: 24,
    fontWeight: 600,
    color: 'var(--ink)',
    lineHeight: 1,
    fontVariantNumeric: 'tabular-nums',
  },
};

function fmtTime(secs) {
  const m = Math.floor(secs / 60);
  const s = secs % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function Header({ difficulty, mistakes, hintsLeft, score, time, showTimer, onToggleTimer, onNewGame, onPause, paused, onOpenSettings }) {
  return (
    <header style={sudokuStyles.header}>
      <div style={sudokuStyles.brand}>
        <h1 style={sudokuStyles.brandTitle}>Sudoku</h1>
        <span style={sudokuStyles.brandSub}>The Daily · {difficulty}</span>
      </div>
      <div style={sudokuStyles.headerStats}>
        <div style={sudokuStyles.stat}>
          <span style={sudokuStyles.statLabel}>Mistakes</span>
          <span style={{ ...sudokuStyles.statValue, color: mistakes >= 2 ? 'var(--error)' : 'var(--ink)' }}>
            {mistakes}<span style={{ color: 'var(--ink-faded)', fontSize: 16 }}>/3</span>
          </span>
        </div>
        <div style={sudokuStyles.stat}>
          <span style={sudokuStyles.statLabel}>Hints</span>
          <span style={sudokuStyles.statValue}>
            {hintsLeft}<span style={{ color: 'var(--ink-faded)', fontSize: 16 }}>/3</span>
          </span>
        </div>
        <div style={sudokuStyles.stat}>
          <span style={sudokuStyles.statLabel}>Score</span>
          <span style={sudokuStyles.statValue}>{score.toLocaleString()}</span>
        </div>
        <div style={sudokuStyles.stat}>
          <span style={sudokuStyles.statLabel}>Time</span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              onClick={onToggleTimer}
              title={showTimer ? 'Hide timer' : 'Show timer'}
              style={{
                background: 'transparent', border: 'none', padding: 0, cursor: 'pointer',
                ...sudokuStyles.statValue,
                color: showTimer ? 'var(--ink)' : 'var(--ink-faded)',
              }}
            >
              {showTimer ? fmtTime(time) : '—— : ——'}
            </button>
            <button
              className={`header-pause ${paused ? 'is-active' : ''}`}
              onClick={onPause}
              title={paused ? 'Resume (P)' : 'Pause (P)'}
              aria-label={paused ? 'Resume' : 'Pause'}
            >
              {paused ? (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>
              ) : (
                <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor"><rect x="6" y="5" width="4" height="14" rx="1"/><rect x="14" y="5" width="4" height="14" rx="1"/></svg>
              )}
            </button>
            <button
              className="header-pause"
              onClick={onOpenSettings}
              title="Settings"
              aria-label="Settings"
            >
              <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3"/>
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
              </svg>
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}

// ---------------- Grid ----------------

function Grid({
  cells, given, marks, colors, selection, sameNumber, conflicts, hintCells,
  cages, cellToCage, cageProblems,
  onPointerDown, onPointerEnter, onPointerUp, gridRef,
}) {
  // Precompute, for each cell, which sides are cage boundaries and whether it owns the sum label
  const cageInfo = React.useMemo(() => {
    if (!cellToCage) return null;
    const info = new Array(81);
    // first cell of each cage (smallest index) owns the sum
    const firstByCage = {};
    for (let i = 0; i < 81; i++) {
      const cId = cellToCage[i];
      if (cId == null || cId < 0) continue;
      if (firstByCage[cId] == null || i < firstByCage[cId]) firstByCage[cId] = i;
    }
    for (let i = 0; i < 81; i++) {
      const cId = cellToCage[i];
      if (cId == null || cId < 0) { info[i] = null; continue; }
      const r = Math.floor(i / 9), c = i % 9;
      const sameOrEdge = (other) => other != null && cellToCage[other] === cId;
      const top = r > 0 ? i - 9 : null;
      const bottom = r < 8 ? i + 9 : null;
      const left = c > 0 ? i - 1 : null;
      const right = c < 8 ? i + 1 : null;
      info[i] = {
        cageId: cId,
        cageTop: !(top != null && sameOrEdge(top)),
        cageBottom: !(bottom != null && sameOrEdge(bottom)),
        cageLeft: !(left != null && sameOrEdge(left)),
        cageRight: !(right != null && sameOrEdge(right)),
        cageSum: i === firstByCage[cId] ? cages[cId].sum : null,
      };
    }
    return info;
  }, [cellToCage, cages]);

  return (
    <div
      className={`sudoku-grid ${cages ? 'has-cages' : ''}`}
      onPointerLeave={onPointerUp}
      ref={gridRef}
    >
      {Array.from({ length: 81 }).map((_, i) => {
        const r = Math.floor(i / 9);
        const c = i % 9;
        const v = cells[i];
        const isGiven = !!given[i];
        const isSelected = selection.has(i);
        const isSame = sameNumber && v && v === sameNumber;
        const isConflict = conflicts.has(i);
        const isHint = hintCells.has(i);
        const cellMarks = marks[i] || 0; // bitmask 1..9
        const color = colors[i] || 0;
        const rowEnd = c === 2 || c === 5;
        const colEnd = r === 2 || r === 5;
        const ci = cageInfo ? cageInfo[i] : null;
        const cageProblem = cageInfo && cageProblems && cageProblems[cageInfo[i].cageId];
        const classes = ['sudoku-cell'];
        if (isGiven) classes.push('is-given'); else classes.push('is-user');
        if (isSelected) classes.push('is-selected');
        if (isSame) classes.push('is-same');
        if (isConflict) classes.push('is-conflict');
        if (isHint) classes.push('is-hint');
        if (rowEnd) classes.push('edge-right');
        if (colEnd) classes.push('edge-bottom');
        if (ci) {
          if (ci.cageTop) classes.push('cage-top');
          if (ci.cageBottom) classes.push('cage-bottom');
          if (ci.cageLeft) classes.push('cage-left');
          if (ci.cageRight) classes.push('cage-right');
          if (cageProblem && cageProblem.bad) classes.push('cage-bad');
        }
        const cellStyle = color ? { '--cell-color': `var(--c-${color})` } : null;
        return (
          <div
            key={i}
            className={classes.join(' ')}
            style={cellStyle}
            onPointerDown={(e) => onPointerDown(i, e)}
            onPointerEnter={(e) => onPointerEnter(i, e)}
            onPointerUp={(e) => onPointerUp(i, e)}
          >
            {color ? <div className="cell-color-fill" /> : null}
            {ci ? (
              <div
                className="cage-border"
                style={{
                  borderTopWidth: ci.cageTop ? 3 : 0,
                  borderRightWidth: ci.cageRight ? 3 : 0,
                  borderBottomWidth: ci.cageBottom ? 3 : 0,
                  borderLeftWidth: ci.cageLeft ? 3 : 0,
                }}
              />
            ) : null}
            {ci && ci.cageSum != null ? (
              <span className={`cage-sum ${cageProblem && cageProblem.bad ? 'is-bad' : ''}`}>{ci.cageSum}</span>
            ) : null}
            {v ? (
              <span className="cell-number">{v}</span>
            ) : cellMarks ? (
              <div className="cell-marks">
                {Array.from({ length: 9 }).map((_, k) => {
                  const n = k + 1;
                  const on = (cellMarks >> (n - 1)) & 1;
                  return (
                    <span key={n} className={`pm pm-${n}`}>{on ? n : ''}</span>
                  );
                })}
              </div>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

// ---------------- Number pad / Controls ----------------

function NumberPad({ onNumber, counts, pencilMode }) {
  return (
    <div className="numpad">
      {Array.from({ length: 9 }).map((_, k) => {
        const n = k + 1;
        const done = counts[n] >= 9;
        return (
          <button
            key={n}
            className={`numpad-btn ${done ? 'is-done' : ''} ${pencilMode ? 'is-pencil' : ''}`}
            onClick={() => onNumber(n)}
            disabled={done && !pencilMode}
          >
            <span className="numpad-n">{n}</span>
            <span className="numpad-count">{Math.max(0, 9 - counts[n])}</span>
          </button>
        );
      })}
    </div>
  );
}

function ToolButton({ icon, label, onClick, active, badge, disabled, title }) {
  return (
    <button
      className={`tool-btn ${active ? 'is-active' : ''}`}
      onClick={onClick}
      disabled={disabled}
      title={title || label}
    >
      <span className="tool-icon">{icon}</span>
      <span className="tool-label">{label}</span>
      {badge != null ? <span className="tool-badge">{badge}</span> : null}
    </button>
  );
}

function ColorPalette({ active, onPick, onClear }) {
  return (
    <div className="palette">
      <div className="palette-label">Colour cells</div>
      <div className="palette-swatches">
        <button
          className={`swatch swatch-clear ${active === 0 ? 'is-active' : ''}`}
          onClick={() => onClear()}
          title="Clear color"
        >
          <svg viewBox="0 0 16 16" width="14" height="14">
            <path d="M3 3 L13 13 M13 3 L3 13" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
        </button>
        {[1, 2, 3, 4, 5].map((c) => (
          <button
            key={c}
            className={`swatch swatch-${c} ${active === c ? 'is-active' : ''}`}
            onClick={() => onPick(c)}
            title={`Color ${c}`}
          />
        ))}
      </div>
    </div>
  );
}

// ---------------- Modal shell ----------------

function Modal({ children, onClose, dismissable = true }) {
  React.useEffect(() => {
    function onKey(e) { if (dismissable && e.key === 'Escape') onClose && onClose(); }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, dismissable]);
  return (
    <div className="modal-backdrop" onClick={dismissable ? onClose : undefined}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>
  );
}

function ModeToggle({ value, onChange }) {
  return (
    <div className="mode-toggle" role="tablist">
      {[
        { key: 'classic', label: 'Classic', desc: 'Givens · rows / cols / boxes' },
        { key: 'killer',  label: 'Killer',  desc: 'Cages · sums · no repeats' },
      ].map((m) => (
        <button
          key={m.key}
          role="tab"
          aria-selected={value === m.key}
          className={`mode-tab ${value === m.key ? 'is-active' : ''}`}
          onClick={() => onChange(m.key)}
        >
          <span className="mode-tab-label">{m.label}</span>
          <span className="mode-tab-desc">{m.desc}</span>
        </button>
      ))}
    </div>
  );
}

function DifficultyPicker({ current, onPick, highScores }) {
  const items = [
    { key: 'easy', label: 'Easy', desc: '42 clues · gentle' },
    { key: 'medium', label: 'Medium', desc: '34 clues · steady' },
    { key: 'hard', label: 'Hard', desc: '30 clues · sharp' },
    { key: 'master', label: 'Master', desc: '27 clues · careful' },
    { key: 'extreme', label: 'Extreme', desc: '24 clues · brutal' },
  ];
  return (
    <div className="diff-picker">
      {items.map((it) => (
        <button
          key={it.key}
          className={`diff-row ${current === it.key ? 'is-current' : ''}`}
          onClick={() => onPick(it.key)}
        >
          <div className="diff-row-main">
            <span className="diff-name">{it.label}</span>
            <span className="diff-desc">{it.desc}</span>
          </div>
          <div className="diff-row-side">
            <span className="diff-best-label">Best</span>
            <span className="diff-best">
              {highScores[it.key] ? highScores[it.key].score.toLocaleString() : '—'}
            </span>
          </div>
        </button>
      ))}
    </div>
  );
}

// ---------------- Confetti ----------------

function Confetti({ active, duration = 5000 }) {
  const canvasRef = React.useRef(null);
  React.useEffect(() => {
    if (!active) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    let raf;
    let stopped = false;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    function resize() {
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
    }
    resize();
    window.addEventListener('resize', resize);

    const colors = [
      '#e8b04a', // warm yellow
      '#5a8fd6', // sky blue
      '#d9694b', // peach
      '#7ab07a', // sage
      '#b07ad6', // lilac
      '#1f1b16', // ink (sparse, looks like seeds)
    ];

    const particles = [];
    function spawnBurst(originX, originY, count, upward) {
      for (let i = 0; i < count; i++) {
        const angle = upward
          ? (-Math.PI / 2) + (Math.random() - 0.5) * (Math.PI * 0.9)
          : Math.random() * Math.PI * 2;
        const speed = upward ? 8 + Math.random() * 10 : 2 + Math.random() * 6;
        particles.push({
          x: originX * dpr,
          y: originY * dpr,
          vx: Math.cos(angle) * speed * dpr,
          vy: Math.sin(angle) * speed * dpr,
          w: (6 + Math.random() * 6) * dpr,
          h: (10 + Math.random() * 8) * dpr,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.4,
          color: colors[Math.floor(Math.random() * colors.length)],
          life: 0,
          drag: 0.985,
          gravity: 0.32 * dpr,
          shape: Math.random() < 0.3 ? 'circle' : 'rect',
        });
      }
    }

    // Two side bursts (party-popper style) + a center sprinkle
    const W = window.innerWidth;
    const H = window.innerHeight;
    spawnBurst(W * 0.12, H * 0.85, 80, true);
    spawnBurst(W * 0.88, H * 0.85, 80, true);
    spawnBurst(W * 0.5, H * 0.4, 60, false);

    // Trickle from top during duration
    let trickleTimer = setInterval(() => {
      if (stopped) return;
      for (let i = 0; i < 6; i++) {
        particles.push({
          x: Math.random() * W * dpr,
          y: -10 * dpr,
          vx: (Math.random() - 0.5) * 2 * dpr,
          vy: (2 + Math.random() * 3) * dpr,
          w: (6 + Math.random() * 6) * dpr,
          h: (10 + Math.random() * 8) * dpr,
          rot: Math.random() * Math.PI * 2,
          vr: (Math.random() - 0.5) * 0.3,
          color: colors[Math.floor(Math.random() * colors.length)],
          life: 0,
          drag: 0.995,
          gravity: 0.18 * dpr,
          shape: Math.random() < 0.3 ? 'circle' : 'rect',
        });
      }
    }, 120);
    setTimeout(() => { clearInterval(trickleTimer); }, duration);

    function frame() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += p.gravity;
        p.vx *= p.drag;
        p.vy *= p.drag;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vr;
        p.life++;
        // Cull when below viewport
        if (p.y > canvas.height + 40 * dpr) { particles.splice(i, 1); continue; }
        // Fade near end
        const fadeStart = 240;
        const alpha = p.life < fadeStart ? 1 : Math.max(0, 1 - (p.life - fadeStart) / 120);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === 'circle') {
          ctx.beginPath();
          ctx.arc(0, 0, p.w * 0.5, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }
      if (!stopped) raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);

    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
      clearInterval(trickleTimer);
      window.removeEventListener('resize', resize);
    };
  }, [active, duration]);

  if (!active) return null;
  return (
    <canvas
      ref={canvasRef}
      style={{
        position: 'fixed',
        inset: 0,
        pointerEvents: 'none',
        zIndex: 150,
      }}
    />
  );
}

function ThemePicker({ value, onPick }) {
  const themes = [
    { key: 'paper',     label: 'Warm paper',  swatch: { bg: '#f4eedf', ink: '#1f1b16', accent: 'oklch(0.5 0.14 250)' } },
    { key: 'newsprint', label: 'Newsprint',   swatch: { bg: '#f7f5ee', ink: '#14110d', accent: '#14110d' } },
    { key: 'slate',     label: 'Slate',       swatch: { bg: '#eef0f3', ink: '#161a1f', accent: 'oklch(0.45 0.12 230)' } },
    { key: 'forest',    label: 'Forest',      swatch: { bg: '#ebe9d8', ink: '#1c2418', accent: 'oklch(0.45 0.13 145)' } },
    { key: 'sunset',    label: 'Sunset',      swatch: { bg: '#f3e8d8', ink: '#2a1d12', accent: 'oklch(0.55 0.15 30)' } },
    { key: 'midnight',  label: 'Midnight',    swatch: { bg: '#1a1c22', ink: '#ece8df', accent: 'oklch(0.7 0.16 250)' } },
    { key: 'terminal',  label: 'Terminal',    swatch: { bg: '#0d0f0c', ink: '#c9e6a6', accent: 'oklch(0.85 0.16 145)' } },
  ];
  return (
    <div className="theme-grid">
      {themes.map((t) => (
        <button
          key={t.key}
          className={`theme-card ${value === t.key ? 'is-active' : ''}`}
          onClick={() => onPick(t.key)}
        >
          <span className="theme-preview" style={{ background: t.swatch.bg }}>
            <span className="theme-ink" style={{ color: t.swatch.ink }}>7</span>
            <span className="theme-dot" style={{ background: t.swatch.accent }} />
          </span>
          <span className="theme-name">{t.label}</span>
        </button>
      ))}
    </div>
  );
}

Object.assign(window, {
  Header, Grid, NumberPad, ToolButton, ColorPalette, Modal, DifficultyPicker, ThemePicker, ModeToggle, fmtTime,
  Confetti,
  sudokuStyles,
});
