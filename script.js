// === Select elements ===
const boardEl = document.getElementById('board');
const status = document.getElementById('status');
const resetBtn = document.getElementById('resetBtn');

// Scoreboard
const scoreXEl = document.getElementById('scoreX');
const scoreOEl = document.getElementById('scoreO');
const scoreDrawsEl = document.getElementById('scoreDraws');
const resetScoresBtn = document.getElementById('resetScoresBtn');

// Mode and Size selectors
const modeSelect = document.getElementById('mode');
const sizeSelect = document.getElementById('size');

// === Game state ===
let size = Number(sizeSelect.value);     // 3 or 4
let inARow = size;                       // how many in a row to win
let board = [];
let winningLines = [];

let currentPlayer = 'X';
let gameActive = true;
let cpuThinking = false;

// === Score handling (persistent) ===
const STORAGE_KEY = 'tttScores';
let scores = loadScores();
renderScores();

function loadScores() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { X: 0, O: 0, draws: 0 };
    const parsed = JSON.parse(raw);
    return {
      X: Number(parsed.X) || 0,
      O: Number(parsed.O) || 0,
      draws: Number(parsed.draws) || 0
    };
  } catch {
    return { X: 0, O: 0, draws: 0 };
  }
}
function saveScores() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(scores));
}
function renderScores() {
  scoreXEl.textContent = scores.X;
  scoreOEl.textContent = scores.O;
  scoreDrawsEl.textContent = scores.draws;
}
function incrementScore(result) {
  if (result === 'X') scores.X++;
  else if (result === 'O') scores.O++;
  else scores.draws++;
  saveScores();
  renderScores();
}

// === Generate winning lines dynamically (works for 3×3 or 4×4) ===
function generateWinningLines(n, k) {
  const lines = [];

  // Rows
  for (let r = 0; r < n; r++) {
    for (let c = 0; c <= n - k; c++) {
      const line = [];
      for (let j = 0; j < k; j++) line.push(r * n + (c + j));
      lines.push(line);
    }
  }

  // Columns
  for (let c = 0; c < n; c++) {
    for (let r = 0; r <= n - k; r++) {
      const line = [];
      for (let j = 0; j < k; j++) line.push((r + j) * n + c);
      lines.push(line);
    }
  }

  // Diagonals ↘
  for (let r = 0; r <= n - k; r++) {
    for (let c = 0; c <= n - k; c++) {
      const line = [];
      for (let j = 0; j < k; j++) line.push((r + j) * n + (c + j));
      lines.push(line);
    }
  }

  // Diagonals ↙
  for (let r = 0; r <= n - k; r++) {
    for (let c = k - 1; c < n; c++) {
      const line = [];
      for (let j = 0; j < k; j++) line.push((r + j) * n + (c - j));
      lines.push(line);
    }
  }

  return lines;
}

// === Create board dynamically ===
function createBoard() {
  boardEl.innerHTML = '';
  boardEl.style.gridTemplateColumns = `repeat(${size}, 100px)`;
  board = Array(size * size).fill('');
  winningLines = generateWinningLines(size, inARow);

  for (let i = 0; i < size * size; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.dataset.index = i;
    cell.addEventListener('click', handleClick);
    boardEl.appendChild(cell);
  }
}

// === Game logic ===
function checkWinnerFor(player) {
  return winningLines.some(line => line.every(i => board[i] === player));
}

function finishIfNeeded() {
  if (checkWinnerFor(currentPlayer)) {
    status.textContent = `🎉 Player ${currentPlayer} wins!`;
    incrementScore(currentPlayer);
    gameActive = false;
    cpuThinking = false;
    return true;
  }
  if (!board.includes('')) {
    status.textContent = "It's a draw! 🤝";
    incrementScore('draw');
    gameActive = false;
    cpuThinking = false;
    return true;
  }
  return false;
}

function isCpuTurn() {
  return modeSelect.value === 'cpu' && currentPlayer === 'O' && gameActive;
}

function handleClick(e) {
  if (!gameActive || cpuThinking) return;
  const index = e.target.dataset.index;
  if (board[index] !== '') return;

  placeMark(index, currentPlayer);
  if (finishIfNeeded()) return;

  currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
  status.textContent = isCpuTurn()
    ? 'CPU is thinking…'
    : `Player ${currentPlayer}'s turn`;

  if (isCpuTurn()) {
    cpuThinking = true;
    setTimeout(cpuMove, 400);
  }
}

function placeMark(i, player) {
  board[i] = player;
  const cell = boardEl.querySelector(`.cell[data-index="${i}"]`);
  if (cell) cell.textContent = player;
}

// === CPU logic (simple heuristic) ===
function cpuMove() {
  if (!gameActive) {
    cpuThinking = false;
    return;
  }

  const move = bestCpuMove();
  placeMark(move, 'O');

  if (finishIfNeeded()) return;

  currentPlayer = 'X';
  status.textContent = `Player ${currentPlayer}'s turn`;
  cpuThinking = false;
}

function bestCpuMove() {
  const winNow = findFinisher('O');
  if (winNow !== null) return winNow;

  const block = findFinisher('X');
  if (block !== null) return block;

  const centers = centerIndices().filter(i => board[i] === '');
  if (centers.length) return randomFrom(centers);

  const corners = cornerIndices().filter(i => board[i] === '');
  if (corners.length) return randomFrom(corners);

  const avail = getAvailableIndices();
  return randomFrom(avail);
}

function findFinisher(player) {
  for (const line of winningLines) {
    const marks = line.filter(i => board[i] === player).length;
    const empties = line.filter(i => board[i] === '');
    if (marks === inARow - 1 && empties.length === 1) return empties[0];
  }
  return null;
}

function getAvailableIndices() {
  return board.map((v, i) => (v === '' ? i : null)).filter(v => v !== null);
}

function centerIndices() {
  if (size % 2 === 1) return [Math.floor((size * size) / 2)];
  const mid1 = size / 2 - 1;
  const mid2 = size / 2;
  return [
    mid1 * size + mid1,
    mid1 * size + mid2,
    mid2 * size + mid1,
    mid2 * size + mid2,
  ];
}

function cornerIndices() {
  const n2 = size * size;
  return [0, size - 1, n2 - size, n2 - 1];
}

function randomFrom(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

// === Reset ===
function resetGame() {
  size = Number(sizeSelect.value);
  inARow = size;
  gameActive = true;
  cpuThinking = false;
  currentPlayer = 'X';
  createBoard();
  status.textContent = `Player ${currentPlayer}'s turn`;
}

function resetScores() {
  scores = { X: 0, O: 0, draws: 0 };
  saveScores();
  renderScores();
}

// === Event bindings ===
resetBtn.addEventListener('click', resetGame);
resetScoresBtn.addEventListener('click', resetScores);

modeSelect.addEventListener('change', () => {
  resetGame();
  status.textContent =
    modeSelect.value === 'cpu'
      ? "Player X's turn (you're X)."
      : "Player X's turn";
});

sizeSelect.addEventListener('change', resetGame);

// === Start game ===
createBoard();
