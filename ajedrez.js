
    finishChessWithWinner(winnerName, "¡JAQUE MATE!");
  } else {
    finishChessWithWinner(null, "TABLAS (Empate - 0 pts)");
  }
  return true;
}

function resignChessMatch() {
  if (chessState.gameEnded) return;
  chessState.gameEnded = true;
  clearInterval(chessClockInterval);
  document.getElementById("btn-chess-resign").classList.add("hidden");

  const winnerName = chessState.myColor === "w" ? chessState.blackPlayer : chessState.whitePlayer;

  if (chessState.mode === "online" && window.sendChessPacket) {
    window.sendChessPacket({ type: "CHESS_RESIGN", winnerName: winnerName });
  }

  finishChessWithWinner(winnerName, "POR RENDICIÓN");
}

function finishChessWithWinner(winnerName, reasonText) {
  chessState.gameEnded = true;
  clearInterval(chessClockInterval);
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
    applyChessMove(msg.from, msg.to, msg.promotion || "q", false);
  } else if (msg.type === "CHESS_TIMEOUT" && chessEngine) {
    chessState.gameEnded = true; clearInterval(chessClockInterval);
    const winner = msg.loser === "w" ? chessState.blackPlayer : chessState.whitePlayer;
    finishChessWithWinner(winner, "TIEMPO AGOTADO");
  } else if (msg.type === "CHESS_RESIGN") {
    chessState.gameEnded = true;
    clearInterval(chessClockInterval);
    document.getElementById("btn-chess-resign").classList.add("hidden");
    finishChessWithWinner(msg.winnerName, "RIVAL SE RINDIÓ");
  }
}
