// =========================================================
// MODALIDAD ESPECIAL 1: AJEDREZ ARCADE 1v1 (+40 PTS)
// =========================================================

const CHESS_PIECES_UNICODE = {
  w: { p: "♙", r: "♖", n: "♘", b: "♗", q: "♕", k: "♔" },
  b: { p: "♟", r: "♜", n: "♞", b: "♝", q: "♛", k: "♚" }
};

let chessEngine = null;
let chessState = {
  mode: "bot",          // "bot" | "online"
  myColor: "w",         // "w" (Blancas) | "b" (Negras)
  whitePlayer: "",
  blackPlayer: "",
  selectedSquare: null,
  legalTargets: [],
  lastMove: null,       // { from, to }
  gameEnded: false,
  rewardPoints: 40
};

function startChessMatch(mode, myColor, whiteName, blackName) {
  chessEngine = new Chess();
  chessState = {
    mode: mode,
    myColor: myColor,
    whitePlayer: whiteName,
    blackPlayer: blackName,
    selectedSquare: null,
    legalTargets: [],
    lastMove: null,
    gameEnded: false,
    rewardPoints: 40
  };

  document.getElementById("lobby-screen").classList.add("hidden");
  document.getElementById("round-flow-screen").classList.add("hidden");
  document.getElementById("chess-screen").classList.remove("hidden");

  document.getElementById("chess-white-name").textContent = whiteName;
  document.getElementById("chess-black-name").textContent = blackName;
  document.getElementById("chess-result-banner").classList.add("hidden");
  document.getElementById("btn-chess-resign").classList.remove("hidden");

  renderChessBoard();
  updateChessStatusText();
}

function renderChessBoard() {
  const boardEl = document.getElementById("chess-board-grid");
  if (!boardEl || !chessEngine) return;
  boardEl.innerHTML = "";

  const boardMatrix = chessEngine.board();
  const files = ["a", "b", "c", "d", "e", "f", "g", "h"];
  const ranks = ["8", "7", "6", "5", "4", "3", "2", "1"];

  // Si juegas con Negras, giramos el tablero para que tus piezas queden abajo
  const rowOrder = chessState.myColor === "b" ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const colOrder = chessState.myColor === "b" ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  rowOrder.forEach(r => {
    colOrder.forEach(c => {
      const squareName = files[c] + ranks[r];
      const piece = boardMatrix[r][c];
      const isLightSquare = (r + c) % 2 === 0;

      const isSelected = chessState.selectedSquare === squareName;
      const isLegalTarget = chessState.legalTargets.includes(squareName);
      const isLastMove = chessState.lastMove &&
        (chessState.lastMove.from === squareName || chessState.lastMove.to === squareName);

      const cell = document.createElement("button");
      cell.type = "button";
      cell.onclick = () => onChessSquareClick(squareName);

      let bgClass = isLightSquare ? "bg-slate-200" : "bg-slate-600";
      if (isLastMove) bgClass = isLightSquare ? "bg-yellow-200" : "bg-yellow-600/80";
      if (isSelected) bgClass = "bg-cyan-400";

      cell.className = `relative aspect-square flex items-center justify-center text-3xl sm:text-4xl md:text-5xl select-none transition ${bgClass} hover:brightness-110`;

      if (piece) {
        const span = document.createElement("span");
        span.textContent = CHESS_PIECES_UNICODE[piece.color][piece.type];
        span.className = piece.color === "w"
          ? "text-white drop-shadow-[0_2px_2px_rgba(0,0,0,0.85)]"
          : "text-gray-950 drop-shadow-[0_1px_1px_rgba(255,255,255,0.4)]";
        cell.appendChild(span);
      }

      // Indicador visual de movimiento legal
      if (isLegalTarget) {
        const dot = document.createElement("span");
        dot.className = piece
          ? "absolute inset-1 border-4 border-pink-500 rounded-full pointer-events-none"
          : "w-3.5 h-3.5 bg-cyan-500/80 rounded-full pointer-events-none";
        cell.appendChild(dot);
      }

      boardEl.appendChild(cell);
    });
  });
}

function onChessSquareClick(squareName) {
  if (chessState.gameEnded || !chessEngine) return;

  // Solo puedes mover cuando es tu turno
  if (chessEngine.turn() !== chessState.myColor) return;

  // Si pulsaste un destino legal de la pieza ya seleccionada -> MOVER
  if (chessState.selectedSquare && chessState.legalTargets.includes(squareName)) {
    const moveObj = chessEngine.move({
      from: chessState.selectedSquare,
      to: squareName,
      promotion: "q" // Coronación automática a Reina
    });

    if (moveObj) {
      chessState.lastMove = { from: moveObj.from, to: moveObj.to };
      chessState.selectedSquare = null;
      chessState.legalTargets = [];

      renderChessBoard();
      updateChessStatusText();

      // Enviar movimiento al amigo si es Online
      if (chessState.mode === "online" && window.sendChessPacket) {
        window.sendChessPacket({
          type: "CHESS_MOVE",
          from: moveObj.from,
          to: moveObj.to
        });
      }

      if (checkChessGameOver()) return;

      // Si es contra Bot, el Bot responde tras medio segundo
      if (chessState.mode === "bot") {
        setTimeout(makeChessBotMove, 550);
      }
      return;
    }
  }

  // Si pulsaste una pieza propia -> SELECCIONARLA y mostrar movimientos legales
  const piece = chessEngine.get(squareName);
  if (piece && piece.color === chessState.myColor) {
    chessState.selectedSquare = squareName;
    const moves = chessEngine.moves({ square: squareName, verbose: true });
    chessState.legalTargets = moves.map(m => m.to);
  } else {
    chessState.selectedSquare = null;
    chessState.legalTargets = [];
  }

  renderChessBoard();
}

function makeChessBotMove() {
  if (chessState.gameEnded || !chessEngine || chessEngine.game_over()) return;

  const possibleMoves = chessEngine.moves({ verbose: true });
  if (possibleMoves.length === 0) return;

  // El Bot prioriza capturas si hay alguna disponible para que sea más entretenido
  const captures = possibleMoves.filter(m => m.captured);
  const chosen = captures.length > 0
    ? captures[Math.floor(Math.random() * captures.length)]
    : possibleMoves[Math.floor(Math.random() * possibleMoves.length)];

  chessEngine.move({ from: chosen.from, to: chosen.to, promotion: "q" });
  chessState.lastMove = { from: chosen.from, to: chosen.to };

  renderChessBoard();
  updateChessStatusText();
  checkChessGameOver();
}

function updateChessStatusText() {
  const statusEl = document.getElementById("chess-status-text");
  if (!statusEl || !chessEngine) return;

  const turnColor = chessEngine.turn();
  const turnName = turnColor === "w" ? chessState.whitePlayer : chessState.blackPlayer;
  const colorLabel = turnColor === "w" ? "Blancas ♔" : "Negras ♚";

  if (chessEngine.in_check()) {
    statusEl.textContent = `⚠️ ¡JAQUE! Turno de ${turnName} (${colorLabel})`;
    statusEl.className = "font-bold text-sm text-red-400";
  } else {
    statusEl.textContent = `Turno de ${turnName} (${colorLabel})`;
    statusEl.className = "font-bold text-sm text-cyan-300";
  }
}

function checkChessGameOver() {
  if (!chessEngine.game_over()) return false;

  chessState.gameEnded = true;
  document.getElementById("btn-chess-resign").classList.add("hidden");

  if (chessEngine.in_checkmate()) {
    // Quien NO tiene el turno actual es quien dio el jaque mate
    const winnerColor = chessEngine.turn() === "w" ? "b" : "w";
    const winnerName = winnerColor === "w" ? chessState.whitePlayer : chessState.blackPlayer;
    finishChessWithWinner(winnerName, "¡JAQUE MATE!");
  } else {
    finishChessWithWinner(null, "TABLAS (Empate - 0 pts)");
  }
  return true;
}

function resignChessMatch() {
  if (chessState.gameEnded) return;
  chessState.gameEnded = true;
  document.getElementById("btn-chess-resign").classList.add("hidden");

  const winnerName = chessState.myColor === "w" ? chessState.blackPlayer : chessState.whitePlayer;

  if (chessState.mode === "online" && window.sendChessPacket) {
    window.sendChessPacket({ type: "CHESS_RESIGN", winnerName: winnerName });
  }

  finishChessWithWinner(winnerName, "POR RENDICIÓN");
}

function finishChessWithWinner(winnerName, reasonText) {
  const banner = document.getElementById("chess-result-banner");
  const titleEl = document.getElementById("chess-result-title");
  const subEl = document.getElementById("chess-result-sub");

  banner.classList.remove("hidden");

  if (winnerName) {
    titleEl.textContent = `🏆 GANADOR: ${winnerName.toUpperCase()} (${reasonText})`;
    subEl.textContent = `+${chessState.rewardPoints} Puntos sumados automáticamente al Ranking Global.`;

    if (window.awardChessPoints) {
      window.awardChessPoints(winnerName, chessState.rewardPoints);
    }
  } else {
    titleEl.textContent = `🤝 ${reasonText}`;
    subEl.textContent = "Nadie suma puntos en un empate.";
  }
}

function handleChessNetworkPacket(msg) {
  if (msg.type === "CHESS_MOVE" && chessEngine) {
    const moveObj = chessEngine.move({ from: msg.from, to: msg.to, promotion: "q" });
    if (moveObj) {
      chessState.lastMove = { from: moveObj.from, to: moveObj.to };
      renderChessBoard();
      updateChessStatusText();
      checkChessGameOver();
    }
  } else if (msg.type === "CHESS_RESIGN") {
    chessState.gameEnded = true;
    document.getElementById("btn-chess-resign").classList.add("hidden");
    finishChessWithWinner(msg.winnerName, "RIVAL SE RINDIÓ");
  }
}
