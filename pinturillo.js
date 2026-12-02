// =========================================================
// MINIJUEGO 1: PINTURILLO NEÓN (LIENZO REAL + CHAT + BOTS)
// =========================================================

const PINTURILLO_WORDS = [
  "COHETE", "GATO", "CASA", "PIZZA", "ROBOT", "FANTASMA",
  "TIBURON", "VOLCAN", "GUITARRA", "UNICORNIO", "ASTRONAUTA",
  "HAMBURGUESA", "CASTILLO", "DINOSAURIO", "SUBMARINO", "DRAGÓN"
];

// Dibujos vectoriales sencillos para cuando un Bot es el dibujante
const BOT_DRAWINGS = {
  "CASA": [
    { color: "#38bdf8", size: 6, points: [[150, 220], [150, 350], [350, 350], [350, 220], [150, 220]] },
    { color: "#f472b6", size: 6, points: [[130, 220], [250, 110], [370, 220]] },
    { color: "#facc15", size: 5, points: [[220, 350], [220, 270], [280, 270], [280, 350]] }
  ],
  "COHETE": [
    { color: "#ffffff", size: 6, points: [[210, 320], [210, 170], [250, 90], [290, 170], [290, 320], [210, 320]] },
    { color: "#ef4444", size: 6, points: [[210, 270], [165, 340], [210, 320]] },
    { color: "#ef4444", size: 6, points: [[290, 270], [335, 340], [290, 320]] },
    { color: "#facc15", size: 8, points: [[230, 330], [250, 390], [270, 330]] }
  ],
  "GATO": [
    { color: "#facc15", size: 6, points: [[180, 200], [180, 130], [220, 170], [280, 170], [320, 130], [320, 200], [330, 280], [250, 320], [170, 280], [180, 200]] },
    { color: "#38bdf8", size: 7, points: [[220, 220], [220, 225]] },
    { color: "#38bdf8", size: 7, points: [[280, 220], [280, 225]] },
    { color: "#f472b6", size: 5, points: [[130, 240], [190, 250]] },
    { color: "#f472b6", size: 5, points: [[370, 240], [310, 250]] }
  ],
  "PIZZA": [
    { color: "#facc15", size: 7, points: [[160, 130], [340, 130], [250, 350], [160, 130]] },
    { color: "#fb923c", size: 10, points: [[155, 125], [345, 125]] },
    { color: "#ef4444", size: 12, points: [[220, 175], [222, 175]] },
    { color: "#ef4444", size: 12, points: [[275, 185], [277, 185]] },
    { color: "#ef4444", size: 12, points: [[248, 245], [250, 245]] }
  ]
};

const BOT_FAKE_GUESSES = [
  "un perro?", "coche", "avion", "arbol", "sol", "mesa", "ordenador",
  "pelota", "estrella", "barco", "montaña", "reloj", "monstruo", "espada"
];

let pinturilloState = {
  drawerUsername: "",
  secretWord: "",
  wordChoices: [],
  revealedIndices: [],
  guessedPlayers: [], // { username, pointsEarned }
  chatMessages: [],   // { sender, text, isCorrect, isSystem }
  brushColor: "#38bdf8",
  brushSize: 5,
  isDrawing: false,
  lastX: 0,
  lastY: 0,
  blindStrokesBuffer: [],
  botTimer: null,
  hintTimer: null
};

// Inicializa toda la interfaz de Pinturillo Neón dentro del escenario
function initPinturilloGame(stage, roomState, currentUser, isHost, helpers) {
  clearPinturilloTimers();

  const mutId = roomState.chosenMutator ? roomState.chosenMutator.id : "normal";
  const isTwoColors = mutId === "twocolors";
  const isBlind = mutId === "blind";
  const isEarthquake = mutId === "earthquake";

  // Elegir dibujante (el líder o un jugador/bot aleatorio de la sala)
  const drawerObj = roomState.players[roomState.round % roomState.players.length];
  const drawerName = drawerObj.username;
  const amIDrawer = drawerName === currentUser.username;

  pinturilloState = {
    drawerUsername: drawerName,
    secretWord: "",
    wordChoices: [...PINTURILLO_WORDS].sort(() => 0.5 - Math.random()).slice(0, 3),
    revealedIndices: [],
    guessedPlayers: [],
    chatMessages: [
      { sender: "SISTEMA", text: `🎨 Turno de dibujar de ${drawerName.toUpperCase()}`, isSystem: true }
    ],
    brushColor: isTwoColors ? "#38bdf8" : "#ffffff",
    brushSize: 5,
    isDrawing: false,
    lastX: 0,
    lastY: 0,
    blindStrokesBuffer: [],
    botTimer: null,
    hintTimer: null
  };

  // Construir interfaz visual profesional (Lienzo a la izquierda + Chat a la derecha)
  stage.innerHTML = `
    <div class="w-full flex flex-col gap-3 text-left">
      
      <!-- Barra superior de palabra oculta / palabra secreta -->
      <div class="bg-[#181A24] border border-gray-800 rounded-xl px-4 py-3 flex flex-wrap justify-between items-center gap-2">
        <div class="flex items-center gap-2">
          <span class="text-xs bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 px-2.5 py-1 rounded-lg font-bold">
            ✏️ Dibuja: ${drawerName}
          </span>
          ${isBlind && amIDrawer ? '<span class="text-xs bg-pink-500/20 text-pink-300 px-2 py-1 rounded-lg font-bold">🕶️ ¡Pintando a ciegas!</span>' : ''}
          ${isEarthquake && amIDrawer ? '<span class="text-xs bg-yellow-500/20 text-yellow-300 px-2 py-1 rounded-lg font-bold">🌀 ¡Pincel terremoto!</span>' : ''}
        </div>
        <div id="pinturillo-word-display" class="font-arcade text-sm md:text-base tracking-widest text-yellow-400">
          ELIGIENDO PALABRA...
        </div>
      </div>

      <!-- Zona principal: Lienzo + Chat -->
      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        
        <!-- Columna Lienzo (2/3) -->
        <div class="lg:col-span-2 flex flex-col gap-2">
          <div class="relative bg-[#0B0C10] border-2 border-cyan-500/50 rounded-2xl overflow-hidden shadow-inner">
            <canvas id="pinturillo-canvas" width="520" height="380" class="w-full h-[320px] md:h-[380px] block cursor-crosshair touch-none"></canvas>
            
            <!-- Modal superpuesto para elegir entre 3 palabras -->
            <div id="word-choice-overlay" class="hidden absolute inset-0 bg-[#12131A]/95 flex flex-col items-center justify-center p-6 text-center z-10">
              <span class="text-xs uppercase font-bold text-pink-400 mb-1">¡Te toca dibujar!</span>
              <h4 class="font-arcade text-sm text-white mb-4">ELIGE UNA PALABRA SECRETA</h4>
              <div id="word-choice-buttons" class="flex flex-wrap justify-center gap-3"></div>
            </div>
          </div>

          <!-- Herramientas de dibujo (Solo activas si eres el dibujante) -->
          <div id="pinturillo-toolbar" class="${amIDrawer ? 'flex' : 'hidden'} flex-wrap items-center justify-between gap-2 bg-[#181A24] border border-gray-800 p-2.5 rounded-xl">
            <div id="color-palette" class="flex flex-wrap items-center gap-1.5"></div>
            <div class="flex items-center gap-2">
              <button onclick="setPinturilloSize(3)" class="w-7 h-7 rounded-lg bg-gray-800 hover:bg-gray-700 flex items-center justify-center text-white text-xs" title="Fino">•</button>
              <button onclick="setPinturilloSize(7)" class="w-7 h-7 rounded-lg bg-gray-800 hover:bg-gray-700 flex items-center justify-center text-white text-base" title="Medio">●</button>
              <button onclick="setPinturilloSize(14)" class="w-7 h-7 rounded-lg bg-gray-800 hover:bg-gray-700 flex items-center justify-center text-white text-xl" title="Grueso">⬤</button>
              <button onclick="setPinturilloColor('#0B0C10')" class="px-2.5 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-xs text-gray-300 border border-gray-700">🧽 Goma</button>
              <button onclick="clearPinturilloCanvas(true)" class="px-2.5 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-xs text-red-300 border border-red-500/40">🗑️ Limpiar</button>
            </div>
          </div>
        </div>

        <!-- Columna Chat en vivo (1/3) -->
        <div class="bg-[#181A24] border border-gray-800 rounded-2xl p-3 flex flex-col h-[380px] md:h-[435px]">
          <div class="text-xs font-bold uppercase text-gray-400 pb-2 mb-2 border-b border-gray-800 flex justify-between">
            <span>💬 Chat y Respuestas</span>
            <span id="pinturillo-guessed-count" class="text-green-400">0 aciertos</span>
          </div>
          
          <div id="pinturillo-chat-box" class="flex-1 overflow-y-auto space-y-1.5 pr-1 text-xs mb-2"></div>

          <form id="pinturillo-chat-form" class="flex gap-1.5">
            <input id="pinturillo-chat-input" type="text" autocomplete="off"
              placeholder="${amIDrawer ? 'Tú dibujas (chat desactivado)' : 'Escribe aquí para adivinar...'}"
              ${amIDrawer ? 'disabled' : ''}
              class="flex-1 bg-[#12131A] border border-gray-700 focus:border-cyan-400 rounded-xl px-3 py-2 text-xs outline-none disabled:opacity-50">
            <button type="submit" ${amIDrawer ? 'disabled' : ''}
              class="bg-cyan-500 hover:bg-cyan-400 text-gray-950 font-bold px-3 py-2 rounded-xl text-xs disabled:opacity-50">
              Enviar
            </button>
          </form>
        </div>

      </div>
    </div>
  `;

  setupPalette(isTwoColors);
  setupCanvasEvents(amIDrawer, isEarthquake, isBlind, helpers);
  setupChatForm(currentUser, roomState, isHost, helpers);
  renderPinturilloChat();

  // Flujo según quién dibuja (Tú, un Amigo Online o un Bot)
  if (amIDrawer) {
    showWordChoiceModal(roomState, isHost, helpers);
  } else if (drawerObj.isBot && isHost) {
    // El Bot elige una de las palabras que tienen dibujo preparado
    const botWords = Object.keys(BOT_DRAWINGS);
    const chosenBotWord = botWords[Math.floor(Math.random() * botWords.length)];
    startDrawingRoundWithWord(chosenBotWord, roomState, isHost, helpers, true);
  }
}

function setupPalette(isTwoColors) {
  const paletteEl = document.getElementById("color-palette");
  if (!paletteEl) return;

  const colors = isTwoColors
    ? ["#ffffff", "#38bdf8"]
    : ["#ffffff", "#38bdf8", "#f472b6", "#facc15", "#4ade80", "#f87171", "#c084fc", "#fb923c", "#94a3b8", "#3b82f6"];

  paletteEl.innerHTML = "";
  colors.forEach(col => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.style.backgroundColor = col;
    btn.className = "w-6 h-6 rounded-full border-2 border-gray-900 hover:scale-110 transition shadow";
    btn.onclick = () => setPinturilloColor(col);
    paletteEl.appendChild(btn);
  });
}

function setPinturilloColor(col) {
  pinturilloState.brushColor = col;
}

function setPinturilloSize(sz) {
  pinturilloState.brushSize = sz;
}

function clearPinturilloCanvas(broadcast = false) {
  const canvas = document.getElementById("pinturillo-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#0B0C10";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  if (broadcast && window.sendPinturilloPacket) {
    window.sendPinturilloPacket({ type: "PINTURILLO_CLEAR" });
  }
}

function showWordChoiceModal(roomState, isHost, helpers) {
  const overlay = document.getElementById("word-choice-overlay");
  const btnBox = document.getElementById("word-choice-buttons");
  if (!overlay || !btnBox) return;

  overlay.classList.remove("hidden");
  btnBox.innerHTML = "";

  pinturilloState.wordChoices.forEach(word => {
    const b = document.createElement("button");
    b.className = "bg-cyan-500 hover:bg-cyan-400 text-gray-950 font-arcade text-xs px-4 py-3 rounded-xl transition shadow-lg";
    b.textContent = word;
    b.onclick = () => {
      overlay.classList.add("hidden");
      startDrawingRoundWithWord(word, roomState, isHost, helpers, false);
    };
    btnBox.appendChild(b);
  });
}

function startDrawingRoundWithWord(word, roomState, isHost, helpers, isBotDrawer) {
  pinturilloState.secretWord = word.toUpperCase();
  pinturilloState.revealedIndices = [];
  clearPinturilloCanvas(false);
  updateWordHeaderUI();

  if (window.sendPinturilloPacket) {
    window.sendPinturilloPacket({
      type: "PINTURILLO_START_WORD",
      secretWord: pinturilloState.secretWord
    });
  }

  // Si un Bot dibuja, empieza a trazar en el lienzo automáticamente
  if (isBotDrawer && isHost) {
    runBotDrawingAnimation(pinturilloState.secretWord);
  }

  // Si tú o un amigo dibujáis, los Bots de la sala intentan adivinar en el chat
  if (!isBotDrawer && isHost) {
    runBotsGuessingLoop(roomState, helpers);
  }

  // Sistema de pistas automáticas cada 12 segundos
  pinturilloState.hintTimer = setInterval(() => {
    const len = pinturilloState.secretWord.length;
    if (pinturilloState.revealedIndices.length < Math.floor(len / 2)) {
      let randIdx = Math.floor(Math.random() * len);
      while (pinturilloState.revealedIndices.includes(randIdx)) {
        randIdx = Math.floor(Math.random() * len);
      }
      pinturilloState.revealedIndices.push(randIdx);
      updateWordHeaderUI();
      if (window.sendPinturilloPacket) {
        window.sendPinturilloPacket({
          type: "PINTURILLO_HINT",
          revealedIndices: pinturilloState.revealedIndices
        });
      }
    }
  }, 12000);
}

function updateWordHeaderUI() {
  const display = document.getElementById("pinturillo-word-display");
  if (!display || !pinturilloState.secretWord) return;

  const amIDrawer = pinturilloState.drawerUsername === window.currentArcadeUsername;
  const alreadyGuessed = pinturilloState.guessedPlayers.some(g => g.username === window.currentArcadeUsername);

  if (amIDrawer || alreadyGuessed) {
    display.textContent = pinturilloState.secretWord;
    display.className = "font-arcade text-sm md:text-base tracking-widest text-green-400";
  } else {
    const masked = pinturilloState.secretWord
      .split("")
      .map((char, idx) => (pinturilloState.revealedIndices.includes(idx) ? char : "_"))
      .join(" ");
    display.textContent = masked;
  }
}

function setupCanvasEvents(amIDrawer, isEarthquake, isBlind, helpers) {
  const canvas = document.getElementById("pinturillo-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");
  clearPinturilloCanvas(false);

  if (!amIDrawer) return;

  function getCoords(e) {
    const rect = canvas.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    let x = ((clientX - rect.left) / rect.width) * canvas.width;
    let y = ((clientY - rect.top) / rect.height) * canvas.height;

    if (isEarthquake) {
      x += (Math.random() - 0.5) * 18;
      y += (Math.random() - 0.5) * 18;
    }
    return { x, y };
  }

  function startStroke(e) {
    if (!pinturilloState.secretWord) return;
    e.preventDefault();
    pinturilloState.isDrawing = true;
    const pos = getCoords(e);
    pinturilloState.lastX = pos.x;
    pinturilloState.lastY = pos.y;
    pinturilloState.blindStrokesBuffer = [];
  }

  function moveStroke(e) {
    if (!pinturilloState.isDrawing) return;
    e.preventDefault();
    const pos = getCoords(e);

    const strokeData = {
      x1: pinturilloState.lastX,
      y1: pinturilloState.lastY,
      x2: pos.x,
      y2: pos.y,
      color: pinturilloState.brushColor,
      size: pinturilloState.brushSize
    };

    if (isBlind) {
      // El dibujante no ve el trazo mientras mueve, se guarda hasta que suelte
      pinturilloState.blindStrokesBuffer.push(strokeData);
    } else {
      drawLineOnCanvas(ctx, strokeData);
    }

    if (window.sendPinturilloPacket) {
      window.sendPinturilloPacket({ type: "PINTURILLO_STROKE", stroke: strokeData });
    }

    pinturilloState.lastX = pos.x;
    pinturilloState.lastY = pos.y;
  }

  function endStroke() {
    if (!pinturilloState.isDrawing) return;
    pinturilloState.isDrawing = false;

    if (isBlind && pinturilloState.blindStrokesBuffer.length > 0) {
      pinturilloState.blindStrokesBuffer.forEach(st => drawLineOnCanvas(ctx, st));
      pinturilloState.blindStrokesBuffer = [];
    }
  }

  canvas.addEventListener("mousedown", startStroke);
  canvas.addEventListener("mousemove", moveStroke);
  window.addEventListener("mouseup", endStroke);

  canvas.addEventListener("touchstart", startStroke, { passive: false });
  canvas.addEventListener("touchmove", moveStroke, { passive: false });
  window.addEventListener("touchend", endStroke);
}

function drawLineOnCanvas(ctx, st) {
  ctx.strokeStyle = st.color;
  ctx.lineWidth = st.size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(st.x1, st.y1);
  ctx.lineTo(st.x2, st.y2);
  ctx.stroke();
}

function setupChatForm(currentUser, roomState, isHost, helpers) {
  const form = document.getElementById("pinturillo-chat-form");
  const input = document.getElementById("pinturillo-chat-input");
  if (!form || !input) return;

  form.onsubmit = (e) => {
    e.preventDefault();
    const raw = input.value.trim();
    if (!raw) return;
    input.value = "";

    processChatGuess(currentUser.username, raw, roomState, isHost, helpers, true);
  };
}

function processChatGuess(senderName, text, roomState, isHost, helpers, isLocalOrigin) {
  const cleanGuess = text.trim().toUpperCase();
  const target = pinturilloState.secretWord;
  const alreadyGuessed = pinturilloState.guessedPlayers.some(g => g.username === senderName);

  if (target && !alreadyGuessed && senderName !== pinturilloState.drawerUsername && cleanGuess === target) {
    // ¡ACIERTO!
    const orderBonus = Math.max(10, 35 - pinturilloState.guessedPlayers.length * 8);
    pinturilloState.guessedPlayers.push({ username: senderName, pointsEarned: orderBonus });

    pinturilloState.chatMessages.push({
      sender: senderName,
      text: `¡HA ADIVINADO LA PALABRA! (+${orderBonus} pts)`,
      isCorrect: true
    });

    if (senderName === window.currentArcadeUsername) {
      updateWordHeaderUI();
    }

    if (isLocalOrigin && window.sendPinturilloPacket) {
      window.sendPinturilloPacket({ type: "PINTURILLO_GUESS", sender: senderName, text: text });
    }

    renderPinturilloChat();

    // Si es el Host, registra puntuación y comprueba si ya acertaron todos
    if (isHost && helpers && helpers.onPlayerGuessed) {
      helpers.onPlayerGuessed(senderName, orderBonus, pinturilloState.guessedPlayers.length);
    }
  } else {
    pinturilloState.chatMessages.push({
      sender: senderName,
      text: text,
      isCorrect: false
    });
    if (isLocalOrigin && window.sendPinturilloPacket) {
      window.sendPinturilloPacket({ type: "PINTURILLO_GUESS", sender: senderName, text: text });
    }
    renderPinturilloChat();
  }
}

function renderPinturilloChat() {
  const box = document.getElementById("pinturillo-chat-box");
  const countEl = document.getElementById("pinturillo-guessed-count");
  if (!box) return;

  if (countEl) {
    countEl.textContent = `${pinturilloState.guessedPlayers.length} aciertos`;
  }

  box.innerHTML = "";
  pinturilloState.chatMessages.forEach(m => {
    const div = document.createElement("div");
    if (m.isSystem) {
      div.className = "text-cyan-300 font-semibold bg-cyan-500/10 px-2.5 py-1.5 rounded-lg";
      div.textContent = m.text;
    } else if (m.isCorrect) {
      div.className = "text-green-300 font-bold bg-green-500/20 border border-green-500/40 px-2.5 py-1.5 rounded-lg";
      div.textContent = `🎉 ${m.sender}: ${m.text}`;
    } else {
      div.className = "text-gray-300 px-2 py-1";
      div.innerHTML = `<span class="font-bold text-pink-300">${m.sender}:</span> ${m.text}`;
    }
    box.appendChild(div);
  });
  box.scrollTop = box.scrollHeight;
}

// =========================================================
// INTELIGENCIA DE BOTS PARA DIBUJAR Y ADIVINAR EN PINTURILLO
// =========================================================
function runBotDrawingAnimation(word) {
  const strokes = BOT_DRAWINGS[word] || BOT_DRAWINGS["CASA"];
  const canvas = document.getElementById("pinturillo-canvas");
  if (!canvas) return;
  const ctx = canvas.getContext("2d");

  let strokeIdx = 0;
  let pointIdx = 1;

  pinturilloState.botTimer = setInterval(() => {
    if (strokeIdx >= strokes.length) {
      clearInterval(pinturilloState.botTimer);
      return;
    }
    const currentPath = strokes[strokeIdx];
    const p1 = currentPath.points[pointIdx - 1];
    const p2 = currentPath.points[pointIdx];

    const st = {
      x1: p1[0],
      y1: p1[1],
      x2: p2[0],
      y2: p2[1],
      color: currentPath.color,
      size: currentPath.size
    };

    drawLineOnCanvas(ctx, st);
    if (window.sendPinturilloPacket) {
      window.sendPinturilloPacket({ type: "PINTURILLO_STROKE", stroke: st });
    }

    pointIdx++;
    if (pointIdx >= currentPath.points.length) {
      strokeIdx++;
      pointIdx = 1;
    }
  }, 450);
}

function runBotsGuessingLoop(roomState, helpers) {
  const bots = roomState.players.filter(p => p.isBot);
  if (bots.length === 0) return;

  let ticks = 0;
  pinturilloState.botTimer = setInterval(() => {
    ticks++;
    const randomBot = bots[Math.floor(Math.random() * bots.length)];
    if (!randomBot) return;

    // A partir del tick 4 (unos 14s), algún bot acierta de verdad
    if (ticks === 4 || ticks === 7) {
      processChatGuess(randomBot.username, pinturilloState.secretWord, roomState, true, helpers, true);
    } else {
      const fake = BOT_FAKE_GUESSES[Math.floor(Math.random() * BOT_FAKE_GUESSES.length)];
      processChatGuess(randomBot.username, fake, roomState, true, helpers, true);
    }
  }, 3500);
}

// Receptor de paquetes de red de Pinturillo (trazos, chat, pistas)
function handlePinturilloNetworkPacket(msg, roomState, isHost, helpers) {
  if (msg.type === "PINTURILLO_START_WORD") {
    pinturilloState.secretWord = msg.secretWord;
    pinturilloState.revealedIndices = [];
    clearPinturilloCanvas(false);
    updateWordHeaderUI();
  } else if (msg.type === "PINTURILLO_STROKE") {
    const canvas = document.getElementById("pinturillo-canvas");
    if (canvas) {
      drawLineOnCanvas(canvas.getContext("2d"), msg.stroke);
    }
  } else if (msg.type === "PINTURILLO_CLEAR") {
    clearPinturilloCanvas(false);
  } else if (msg.type === "PINTURILLO_HINT") {
    pinturilloState.revealedIndices = msg.revealedIndices;
    updateWordHeaderUI();
  } else if (msg.type === "PINTURILLO_GUESS") {
    processChatGuess(msg.sender, msg.text, roomState, isHost, helpers, false);
  }
}

function clearPinturilloTimers() {
  if (pinturilloState.botTimer) clearInterval(pinturilloState.botTimer);
  if (pinturilloState.hintTimer) clearInterval(pinturilloState.hintTimer);
}
