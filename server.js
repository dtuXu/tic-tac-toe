const express = require('express');
const { v4: uuidv4 } = require('uuid');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

// In-memory game store
const games = new Map();

// --- Game Logic ---

function createBoard() {
  return Array(9).fill(null);
}

function checkWinner(board) {
  const lines = [
    [0, 1, 2], [3, 4, 5], [6, 7, 8], // rows
    [0, 3, 6], [1, 4, 7], [2, 5, 8], // cols
    [0, 4, 8], [2, 4, 6],             // diagonals
  ];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line: [a, b, c] };
    }
  }
  if (board.every(cell => cell !== null)) {
    return { winner: 'draw', line: null };
  }
  return null;
}

function getAvailableMoves(board) {
  return board.reduce((acc, cell, i) => {
    if (cell === null) acc.push(i);
    return acc;
  }, []);
}

// Minimax with alpha-beta pruning for unbeatable AI
function minimax(board, depth, isMaximizing, alpha, beta, aiMark, humanMark) {
  const result = checkWinner(board);
  if (result) {
    if (result.winner === aiMark) return 10 - depth;
    if (result.winner === humanMark) return depth - 10;
    return 0; // draw
  }

  const moves = getAvailableMoves(board);
  if (isMaximizing) {
    let best = -Infinity;
    for (const move of moves) {
      board[move] = aiMark;
      best = Math.max(best, minimax(board, depth + 1, false, alpha, beta, aiMark, humanMark));
      board[move] = null;
      alpha = Math.max(alpha, best);
      if (beta <= alpha) break;
    }
    return best;
  } else {
    let best = Infinity;
    for (const move of moves) {
      board[move] = humanMark;
      best = Math.min(best, minimax(board, depth + 1, true, alpha, beta, aiMark, humanMark));
      board[move] = null;
      beta = Math.min(beta, best);
      if (beta <= alpha) break;
    }
    return best;
  }
}

function getBestMove(board, aiMark, humanMark) {
  const moves = getAvailableMoves(board);
  let bestScore = -Infinity;
  let bestMove = null;
  for (const move of moves) {
    board[move] = aiMark;
    const score = minimax(board, 0, false, -Infinity, Infinity, aiMark, humanMark);
    board[move] = null;
    if (score > bestScore) {
      bestScore = score;
      bestMove = move;
    }
  }
  return bestMove;
}

function createGame(mode) {
  return {
    id: uuidv4(),
    board: createBoard(),
    currentPlayer: 'X',
    mode, // 'pvp' or 'ai'
    winner: null,
    winLine: null,
    gameOver: false,
    scores: { X: 0, O: 0, draw: 0 },
  };
}

// --- API Routes ---

// Create a new game
app.post('/api/game', (req, res) => {
  const { mode = 'pvp' } = req.body;
  if (!['pvp', 'ai'].includes(mode)) {
    return res.status(400).json({ error: 'Invalid mode. Use "pvp" or "ai".' });
  }
  const game = createGame(mode);
  games.set(game.id, game);
  res.status(201).json(game);
});

// Get game state
app.get('/api/game/:id', (req, res) => {
  const game = games.get(req.params.id);
  if (!game) return res.status(404).json({ error: 'Game not found.' });
  res.json(game);
});

// Make a move
app.post('/api/game/:id/move', (req, res) => {
  const game = games.get(req.params.id);
  if (!game) return res.status(404).json({ error: 'Game not found.' });
  if (game.gameOver) return res.status(400).json({ error: 'Game is already over.' });

  const { index } = req.body;
  if (typeof index !== 'number' || index < 0 || index > 8) {
    return res.status(400).json({ error: 'Invalid move index (0–8).' });
  }
  if (game.board[index] !== null) {
    return res.status(400).json({ error: 'Cell already taken.' });
  }

  // Apply human move
  game.board[index] = game.currentPlayer;

  let result = checkWinner(game.board);
  if (result) {
    game.gameOver = true;
    game.winner = result.winner;
    game.winLine = result.line;
    if (result.winner !== 'draw') game.scores[result.winner]++;
    else game.scores.draw++;
    return res.json(game);
  }

  // Switch player
  game.currentPlayer = game.currentPlayer === 'X' ? 'O' : 'X';

  // AI move
  if (game.mode === 'ai' && game.currentPlayer === 'O' && !game.gameOver) {
    const aiMove = getBestMove([...game.board], 'O', 'X');
    if (aiMove !== null) {
      game.board[aiMove] = 'O';
      result = checkWinner(game.board);
      if (result) {
        game.gameOver = true;
        game.winner = result.winner;
        game.winLine = result.line;
        if (result.winner !== 'draw') game.scores[result.winner]++;
        else game.scores.draw++;
      } else {
        game.currentPlayer = 'X';
      }
    }
  }

  res.json(game);
});

// Reset board (keep scores)
app.post('/api/game/:id/reset', (req, res) => {
  const game = games.get(req.params.id);
  if (!game) return res.status(404).json({ error: 'Game not found.' });
  const scores = { ...game.scores };
  const mode = game.mode;
  Object.assign(game, {
    board: createBoard(),
    currentPlayer: 'X',
    winner: null,
    winLine: null,
    gameOver: false,
    scores,
    mode,
  });
  res.json(game);
});

// Serve frontend for any unmatched route
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

app.listen(PORT, () => {
  console.log(`Tic Tac Toe server running at http://localhost:${PORT}`);
});
