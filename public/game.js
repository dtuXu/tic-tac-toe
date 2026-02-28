(() => {
  const API = '/api';

  // ---- State ----
  let gameId = null;
  let gameMode = null;
  let pendingMove = false;

  // ---- DOM ----
  const modeScreen    = document.getElementById('mode-screen');
  const gameScreen    = document.getElementById('game-screen');
  const pvpBtn        = document.getElementById('pvp-btn');
  const aiBtn         = document.getElementById('ai-btn');
  const cells         = Array.from(document.querySelectorAll('.cell'));
  const statusText    = document.getElementById('status-text');
  const scoreXVal     = document.getElementById('score-x-val');
  const scoreOVal     = document.getElementById('score-o-val');
  const scoreDrawVal  = document.getElementById('score-draw-val');
  const scoreXLabel   = document.getElementById('score-x-label');
  const scoreOLabel   = document.getElementById('score-o-label');
  const newRoundBtn   = document.getElementById('new-round-btn');
  const changeModeBtn = document.getElementById('change-mode-btn');
  const overlay       = document.getElementById('overlay');
  const overlayIcon   = document.getElementById('overlay-icon');
  const overlayTitle  = document.getElementById('overlay-title');
  const overlaySub    = document.getElementById('overlay-subtitle');
  const overlayNext   = document.getElementById('overlay-next');
  const overlayMenu   = document.getElementById('overlay-menu');
  const scoreXCard    = document.getElementById('score-x');
  const scoreOCard    = document.getElementById('score-o');

  // ---- API Helpers ----
  async function apiFetch(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Request failed');
    }
    return res.json();
  }

  async function startGame(mode) {
    const game = await apiFetch(`${API}/game`, {
      method: 'POST',
      body: JSON.stringify({ mode }),
    });
    gameId   = game.id;
    gameMode = mode;
    renderGame(game);
  }

  async function makeMove(index) {
    if (pendingMove) return;
    pendingMove = true;
    try {
      const game = await apiFetch(`${API}/game/${gameId}/move`, {
        method: 'POST',
        body: JSON.stringify({ index }),
      });
      renderGame(game);
    } catch (e) {
      console.warn(e.message);
    } finally {
      pendingMove = false;
    }
  }

  async function resetRound() {
    const game = await apiFetch(`${API}/game/${gameId}/reset`, { method: 'POST' });
    renderGame(game);
    hideOverlay();
  }

  // ---- Render ----
  function renderGame(game) {
    // Update cells
    cells.forEach((cell, i) => {
      const val = game.board[i];
      cell.textContent = val || '';
      cell.className   = 'cell';
      if (val) {
        cell.classList.add(val.toLowerCase(), 'taken');
      }
      if (game.winLine && game.winLine.includes(i)) {
        cell.classList.add('win');
      }
      if (game.gameOver || (!val && pendingMove)) {
        cell.classList.add('disabled');
      }
    });

    // Scores
    scoreXVal.textContent    = game.scores.X;
    scoreOVal.textContent    = game.scores.O;
    scoreDrawVal.textContent = game.scores.draw;

    // Active player highlight
    scoreXCard.classList.toggle('active-player', !game.gameOver && game.currentPlayer === 'X');
    scoreOCard.classList.toggle('active-player', !game.gameOver && game.currentPlayer === 'O');

    // Status bar
    if (!game.gameOver) {
      if (gameMode === 'ai' && game.currentPlayer === 'O') {
        statusText.textContent = 'AI is thinking...';
        statusText.className   = 'status-text o-turn';
      } else {
        const playerName = gameMode === 'ai'
          ? (game.currentPlayer === 'X' ? 'Your' : "AI's")
          : `Player ${game.currentPlayer}'s`;
        statusText.textContent = `${playerName} turn`;
        statusText.className   = `status-text ${game.currentPlayer.toLowerCase()}-turn`;
      }
    } else {
      statusText.textContent = 'Game over';
      statusText.className   = 'status-text';
      showResult(game);
    }
  }

  function showResult(game) {
    setTimeout(() => {
      if (game.winner === 'draw') {
        overlayIcon.textContent  = '🤝';
        overlayTitle.textContent = "It's a Draw!";
        overlaySub.textContent   = 'Well played by both sides.';
        overlayTitle.style.color = '';
      } else if (game.winner === 'X') {
        overlayIcon.textContent  = '🎉';
        const winnerLabel = gameMode === 'ai' ? 'You Win!' : 'Player X Wins!';
        overlayTitle.textContent = winnerLabel;
        overlaySub.textContent   = gameMode === 'ai'
          ? 'Amazing! You beat the AI.'
          : 'Player X takes the round!';
        overlayTitle.style.color = 'var(--x-color)';
      } else {
        overlayIcon.textContent  = gameMode === 'ai' ? '🤖' : '🏆';
        const winnerLabel = gameMode === 'ai' ? 'AI Wins!' : 'Player O Wins!';
        overlayTitle.textContent = winnerLabel;
        overlaySub.textContent   = gameMode === 'ai'
          ? 'The AI got you. Try again!'
          : 'Player O takes the round!';
        overlayTitle.style.color = 'var(--o-color)';
      }
      overlay.classList.remove('hidden');
    }, 600);
  }

  function hideOverlay() {
    overlay.classList.add('hidden');
  }

  function showScreen(screenEl) {
    [modeScreen, gameScreen].forEach(s => s.classList.remove('active'));
    screenEl.classList.add('active');
  }

  function setupLabels() {
    if (gameMode === 'ai') {
      scoreXLabel.textContent = 'You (X)';
      scoreOLabel.textContent = 'AI (O)';
    } else {
      scoreXLabel.textContent = 'Player X';
      scoreOLabel.textContent = 'Player O';
    }
  }

  // ---- Event Listeners ----
  pvpBtn.addEventListener('click', async () => {
    gameMode = 'pvp';
    setupLabels();
    showScreen(gameScreen);
    await startGame('pvp');
  });

  aiBtn.addEventListener('click', async () => {
    gameMode = 'ai';
    setupLabels();
    showScreen(gameScreen);
    await startGame('ai');
  });

  cells.forEach(cell => {
    cell.addEventListener('click', () => {
      if (cell.classList.contains('taken') || cell.classList.contains('disabled')) return;
      const index = parseInt(cell.dataset.index, 10);
      makeMove(index);
    });
  });

  newRoundBtn.addEventListener('click', resetRound);
  changeModeBtn.addEventListener('click', () => {
    hideOverlay();
    showScreen(modeScreen);
    gameId = null;
  });

  overlayNext.addEventListener('click', resetRound);
  overlayMenu.addEventListener('click', () => {
    hideOverlay();
    showScreen(modeScreen);
    gameId = null;
  });
})();
