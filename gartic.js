// =========================================================
// MINIJUEGO 2: TELÉFONO CAÓTICO (5 PASOS + LIENZO GRANDE)
// =========================================================

const GARTIC_BOT_PROMPTS = [
  "Un pingüino haciendo surf en un volcán",
  "Un gato astronauta comiendo espaguetis",
  "Un dinosaurio montando en monopatín",
  "Un robot bailando flamenco en clase",
  "Una pizza gigante persiguiendo a un chef",
  "Un unicornio jugando a la videoconsola"
];

const GARTIC_BOT_GUESSES = [
  "Un monstruo muy raro comiendo algo",
  "Alguien volando por el espacio sin casco",
  "Un bicho con patas largas en la playa",
  "Un robot intentando cocinar una tortilla"
];

const GARTIC_DRAW_SECONDS = 65;
const GARTIC_TEXT_SECONDS = 25;

let garticState = {
  step: "write1", // write1 -> draw1 -> guess1 -> draw2 -> guess2 -> showcase
  stepTimer: GARTIC_TEXT_SECONDS,
  chains: [],
  mySubmitted: false,
  brushColor: "#111827",
  brushSize: 5,
  isDrawing: false,
  lastX: 0,
  lastY: 0,
  blindBuffer: [],
  votesPerChain: {},
  myVotedChainIdx: null,
  intervalId: null
};

function initGarticGame(stage, roomState, currentUser, isHost, helpers) {
  clearGarticTimers();

  garticState = {
    step: "write1",
    stepTimer: GARTIC_TEXT_SECONDS,
    chains: roomState.players.map(p => ({
      owner: p.username,
      isBot: p.isBot,
      entries: []
    })),
    mySubmitted: false,
    brushColor: "#111827",
    brushSize: 5,
    isDrawing: false,
    lastX: 0,
    lastY: 0,
    blindBuffer: [],
    votesPerChain: {},
    myVotedChainIdx: null,
    intervalId: null
  };

  renderGarticStepUI(stage, roomState, currentUser, isHost, helpers);

  if (isHost) {
    startGarticHostLoop(stage, roomState, currentUser, helpers);
  }
}

function getExpectedEntriesForStep(step) {
  if (step === "write1") return 1;
  if (step === "draw1") return 2;
  if (step === "guess1") return 3;
  if (step === "draw2") return 4;
  if (step === "guess2") return 5;
  return 5;
}

function startGarticHostLoop(stage, roomState, currentUser, helpers) {
  clearGarticTimers();

  // Rellenar frases iniciales de Bots
  garticState.chains.forEach(chain => {
    if (chain.isBot) {
      const randomPrompt = GARTIC_BOT_PROMPTS[Math.floor(Math.random() * GARTIC_BOT_PROMPTS.length)];
      chain.entries.push({ author: chain.owner, type: "text", content: randomPrompt });
    }
  });

  garticState.intervalId = setInterval(() => {
    garticState.stepTimer--;

    const timerEl = document.getElementById("gartic-step-timer");
    if (timerEl) timerEl.textContent = `${garticState.stepTimer}s`;

    // Si todos los jugadores ya enviaron este paso, avanza en 2 segundos
    if (garticState.step !== "showcase") {
      const expected = getExpectedEntriesForStep(garticState.step);
      const completedChains = garticState.chains.filter(c => c.entries.length >= expected).length;
      if (completedChains >= roomState.players.length && garticState.stepTimer > 2) {
        garticState.stepTimer = 2;
      }
    }

    if (window.sendGarticPacket) {
      window.sendGarticPacket({
        type: "GARTIC_TIMER_SYNC",
        stepTimer: garticState.stepTimer
      });
    }

    if (garticState.stepTimer <= 0) {
      advanceGarticPhaseOnHost(stage, roomState, currentUser, helpers);
    }
  }, 1000);
}

function advanceGarticPhaseOnHost(stage, roomState, currentUser, helpers) {
  const n = garticState.chains.length;

  // 1. De WRITE1 -> DRAW1 (Primer dibujo, 65s)
  if (garticState.step === "write1") {
    garticState.chains.forEach(c => {
      if (c.entries.length < 1) {
        c.entries.push({ author: c.owner, type: "text", content: "Un gato volador en el instituto" });
      }
    });

    garticState.step = "draw1";
    garticState.stepTimer = GARTIC_DRAW_SECONDS;
    garticState.mySubmitted = false;

    for (let i = 0; i < n; i++) {
      const player = roomState.players[i];
      if (player.isBot) {
        const targetIdx = (i + 1) % n;
        garticState.chains[targetIdx].entries.push({
          author: player.username,
          type: "image",
          content: createBotSketchDataURL()
        });
      }
    }
    syncAndRenderGartic(stage, roomState, currentUser, true, helpers);
  }

  // 2. De DRAW1 -> GUESS1 (Primera adivinanza, 25s)
  else if (garticState.step === "draw1") {
    garticState.chains.forEach((c, idx) => {
      if (c.entries.length < 2) {
        const drawer = roomState.players[(idx - 1 + n) % n];
        c.entries.push({ author: drawer.username, type: "image", content: createBotSketchDataURL() });
      }
    });

    garticState.step = "guess1";
    garticState.stepTimer = GARTIC_TEXT_SECONDS;
    garticState.mySubmitted = false;

    for (let i = 0; i < n; i++) {
      const player = roomState.players[i];
      if (player.isBot) {
        const targetIdx = (i + 2) % n;
        const guess = GARTIC_BOT_GUESSES[Math.floor(Math.random() * GARTIC_BOT_GUESSES.length)];
        garticState.chains[targetIdx].entries.push({
          author: player.username,
          type: "text",
          content: guess
        });
      }
    }
    syncAndRenderGartic(stage, roomState, currentUser, true, helpers);
  }

  // 3. De GUESS1 -> DRAW2 (Segundo dibujo de la cadena, 65s)
  else if (garticState.step === "guess1") {
    garticState.chains.forEach((c, idx) => {
      if (c.entries.length < 3) {
        const guesser = roomState.players[(idx - 2 + n * 2) % n];
        c.entries.push({ author: guesser.username, type: "text", content: "Algo muy extraño" });
      }
    });

    garticState.step = "draw2";
    garticState.stepTimer = GARTIC_DRAW_SECONDS;
    garticState.mySubmitted = false;

    for (let i = 0; i < n; i++) {
      const player = roomState.players[i];
      if (player.isBot) {
        const targetIdx = (i + 3) % n;
        garticState.chains[targetIdx].entries.push({
          author: player.username,
          type: "image",
          content: createBotSketchDataURL()
        });
      }
    }
    syncAndRenderGartic(stage, roomState, currentUser, true, helpers);
  }

  // 4. De DRAW2 -> GUESS2 (Última adivinanza antes del álbum, 25s)
  else if (garticState.step === "draw2") {
    garticState.chains.forEach((c, idx) => {
      if (c.entries.length < 4) {
        const drawer = roomState.players[(idx - 3 + n * 3) % n];
        c.entries.push({ author: drawer.username, type: "image", content: createBotSketchDataURL() });
      }
    });

    garticState.step = "guess2";
    garticState.stepTimer = GARTIC_TEXT_SECONDS;
    garticState.mySubmitted = false;

    for (let i = 0; i < n; i++) {
      const player = roomState.players[i];
      if (player.isBot) {
        const targetIdx = (i + 4) % n;
        const guess = GARTIC_BOT_GUESSES[Math.floor(Math.random() * GARTIC_BOT_GUESSES.length)];
        garticState.chains[targetIdx].entries.push({
          author: player.username,
          type: "text",
          content: guess
        });
      }
    }
    syncAndRenderGartic(stage, roomState, currentUser, true, helpers);
  }

  // 5. De GUESS2 -> SHOWCASE (Álbum final completo de 5 pasos + Votación, 35s)
  else if (garticState.step === "guess2") {
    garticState.chains.forEach((c, idx) => {
      if (c.entries.length < 5) {
        const guesser = roomState.players[(idx - 4 + n * 4) % n];
        c.entries.push({ author: guesser.username, type: "text", content: "No sé qué es esto pero me gusta" });
      }
    });

    garticState.step = "showcase";
    garticState.stepTimer = 35;
    garticState.votesPerChain = {};
    garticState.chains.forEach((_, idx) => { garticState.votesPerChain[idx] = 0; });

    const botsCount = roomState.players.filter(p => p.isBot).length;
    for (let b = 0; b < botsCount; b++) {
      const r = Math.floor(Math.random() * n);
      garticState.votesPerChain[r]++;
    }
    syncAndRenderGartic(stage, roomState, currentUser, true, helpers);
  }

  // 6. Fin del álbum -> Repartir puntos
  else if (garticState.step === "showcase") {
    clearGarticTimers();
    if (helpers && helpers.onGarticFinished) {
      helpers.onGarticFinished(garticState.chains, garticState.votesPerChain);
    }
  }
}

function syncAndRenderGartic(stage, roomState, currentUser, isHost, helpers) {
  if (isHost && window.sendGarticPacket) {
    window.sendGarticPacket({
      type: "GARTIC_FULL_SYNC",
      step: garticState.step,
      stepTimer: garticState.stepTimer,
      chains: garticState.chains,
      votesPerChain: garticState.votesPerChain
    });
  }
  renderGarticStepUI(stage, roomState, currentUser, isHost, helpers);
}

function renderGarticStepUI(stage, roomState, currentUser, isHost, helpers) {
  const myIndex = roomState.players.findIndex(p => p.username === currentUser.username);
  const n = roomState.players.length;
  const mutId = roomState.chosenMutator ? roomState.chosenMutator.id : "normal";

  // PASO 1: ESCRIBIR FRASE INICIAL
  if (garticState.step === "write1") {
    stage.innerHTML = `
      <div class="w-full max-w-xl mx-auto text-center py-4">
        <div class="flex justify-between items-center mb-4">
          <span class="text-xs font-bold uppercase text-cyan-400">Paso 1 de 5 • Inventa una frase</span>
          <span id="gartic-step-timer" class="font-arcade text-sm text-yellow-400">${garticState.stepTimer}s</span>
        </div>
        <h3 class="font-arcade text-sm md:text-base text-white mb-2">ESCRIBE ALGO ABSURDO</h3>
        <p class="text-xs text-gray-400 mb-5">Pasará por dos dibujos y dos adivinanzas antes del resultado final:</p>

        <form id="gartic-write-form" class="space-y-3">
          <input id="gartic-prompt-input" type="text" maxlength="75" required
            placeholder="Ej: Un pingüino haciendo surf en un volcán..."
            class="w-full bg-[#181A24] border border-cyan-500/50 focus:border-cyan-400 rounded-xl px-4 py-3.5 text-sm text-center outline-none">
          <button type="submit" id="gartic-write-btn"
            class="w-full bg-cyan-500 hover:bg-cyan-400 text-gray-950 font-bold py-3 rounded-xl text-sm transition">
            ✅ Enviar Frase Secreta
          </button>
        </form>
      </div>
    `;

    document.getElementById("gartic-write-form").onsubmit = (e) => {
      e.preventDefault();
      if (garticState.mySubmitted) return;
      const val = document.getElementById("gartic-prompt-input").value.trim();
      if (!val) return;
      garticState.mySubmitted = true;

      const btn = document.getElementById("gartic-write-btn");
      btn.textContent = "⏳ Esperando al resto de la sala...";
      btn.disabled = true;

      submitGarticEntry(myIndex, { author: currentUser.username, type: "text", content: val }, isHost);
    };
  }

  // PASO 2 Y PASO 4: DIBUJAR EN LIENZO GRANDE (65 SEGUNDOS)
  else if (garticState.step === "draw1" || garticState.step === "draw2") {
    const isFirstDraw = garticState.step === "draw1";
    const offset = isFirstDraw ? 1 : 3;
    const entryReadIndex = isFirstDraw ? 0 : 2;
    const stepLabel = isFirstDraw ? "Paso 2 de 5 • Primer Dibujo" : "Paso 4 de 5 • Segundo Dibujo";

    const targetChainIdx = (myIndex + offset) % n;
    const assignedPrompt = garticState.chains[targetChainIdx]?.entries[entryReadIndex]?.content || "Un robot bailando";

    const isTwoColors = mutId === "twocolors";
    const isEarthquake = mutId === "earthquake";
    const isBlind = mutId === "blind";

    garticState.brushColor = "#111827";

    stage.innerHTML = `
      <div class="w-full max-w-4xl mx-auto text-center">
        <div class="flex justify-between items-center mb-3">
          <span class="text-xs font-bold uppercase text-pink-400">${stepLabel}</span>
          <span id="gartic-step-timer" class="font-arcade text-sm text-yellow-400">${garticState.stepTimer}s</span>
        </div>

        <div class="bg-[#181A24] border border-pink-500/40 rounded-xl px-4 py-2.5 mb-3">
          <span class="text-[11px] uppercase text-gray-400 block">Dibuja esta frase:</span>
          <p class="font-bold text-base md:text-lg text-cyan-300 mt-0.5">"${assignedPrompt}"</p>
        </div>

        <!-- LIENZO AMPLIADO -->
        <div class="bg-white border-2 border-cyan-500/60 rounded-2xl overflow-hidden mb-3 shadow-lg">
          <canvas id="gartic-canvas" width="760" height="460" class="w-full h-[380px] md:h-[460px] block cursor-crosshair touch-none bg-white"></canvas>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 bg-[#181A24] border border-gray-800 p-2.5 rounded-xl">
          <div id="gartic-palette" class="flex flex-wrap gap-1.5"></div>
          <div class="flex items-center gap-2">
            <button type="button" onclick="garticState.brushSize=3" class="px-2.5 py-1 rounded bg-gray-800 hover:bg-gray-700 text-xs text-white">Fino</button>
            <button type="button" onclick="garticState.brushSize=7" class="px-2.5 py-1 rounded bg-gray-800 hover:bg-gray-700 text-xs text-white">Medio</button>
            <button type="button" onclick="garticState.brushSize=13" class="px-2.5 py-1 rounded bg-gray-800 hover:bg-gray-700 text-xs text-white">Grueso</button>
            <button type="button" onclick="garticState.brushColor='#FFFFFF'" class="px-2.5 py-1 rounded bg-gray-800 hover:bg-gray-700 text-xs text-gray-300">🧽 Goma</button>
            <button type="button" id="gartic-clear-btn" class="px-2.5 py-1 rounded bg-red-500/20 hover:bg-red-500/30 text-xs text-red-300">🗑️ Borrar</button>
            <button type="button" id="gartic-send-draw-btn" class="bg-green-500 hover:bg-green-400 text-gray-950 font-bold px-4 py-1.5 rounded-lg text-xs">
              ✅ Terminar Dibujo
            </button>
          </div>
        </div>
      </div>
    `;

    const pal = document.getElementById("gartic-palette");
    const colors = isTwoColors
      ? ["#111827", "#0284c7"]
      : ["#111827", "#dc2626", "#2563eb", "#16a34a", "#eab308", "#9333ea", "#ea580c", "#ec4899", "#78350f"];
    colors.forEach(c => {
      const b = document.createElement("button");
      b.type = "button";
      b.style.backgroundColor = c;
      b.className = "w-6 h-6 rounded-full border-2 border-gray-600 hover:scale-110 transition";
      b.onclick = () => { garticState.brushColor = c; };
      pal.appendChild(b);
    });

    const canvas = document.getElementById("gartic-canvas");
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    document.getElementById("gartic-clear-btn").onclick = () => {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
    };

    setupGarticCanvasDrawing(canvas, ctx, isEarthquake, isBlind);

    document.getElementById("gartic-send-draw-btn").onclick = () => {
      if (garticState.mySubmitted) return;
      garticState.mySubmitted = true;
      const dataUrl = canvas.toDataURL("image/png");

      const btn = document.getElementById("gartic-send-draw-btn");
      btn.textContent = "⏳ Enviado...";
      btn.disabled = true;

      submitGarticEntry(targetChainIdx, { author: currentUser.username, type: "image", content: dataUrl }, isHost);
    };
  }

  // PASO 3 Y PASO 5: ADIVINAR EL DIBUJO
  else if (garticState.step === "guess1" || garticState.step === "guess2") {
    const isFirstGuess = garticState.step === "guess1";
    const offset = isFirstGuess ? 2 : 4;
    const entryImageIndex = isFirstGuess ? 1 : 3;
    const stepLabel = isFirstGuess ? "Paso 3 de 5 • ¿Qué es este dibujo?" : "Paso 5 de 5 • Adivina el último dibujo";

    const targetChainIdx = (myIndex + offset) % n;
    const drawingEntry = garticState.chains[targetChainIdx]?.entries[entryImageIndex];
    const imgSrc = drawingEntry ? drawingEntry.content : createBotSketchDataURL();

    stage.innerHTML = `
      <div class="w-full max-w-3xl mx-auto text-center">
        <div class="flex justify-between items-center mb-3">
          <span class="text-xs font-bold uppercase text-yellow-400">${stepLabel}</span>
          <span id="gartic-step-timer" class="font-arcade text-sm text-yellow-400">${garticState.stepTimer}s</span>
        </div>

        <div class="bg-white border-2 border-pink-500/50 rounded-2xl overflow-hidden mb-4 shadow-lg">
          <img src="${imgSrc}" alt="Dibujo a adivinar" class="w-full h-[340px] object-contain mx-auto bg-white">
        </div>

        <form id="gartic-guess-form" class="flex gap-2 max-w-xl mx-auto">
          <input id="gartic-guess-input" type="text" maxlength="75" required
            placeholder="Describe qué ves en este dibujo..."
            class="flex-1 bg-[#181A24] border border-yellow-500/50 focus:border-yellow-400 rounded-xl px-4 py-3 text-sm outline-none">
          <button type="submit" id="gartic-guess-btn"
            class="bg-yellow-400 hover:bg-yellow-300 text-gray-950 font-bold px-5 py-3 rounded-xl text-xs transition">
            ✅ Enviar
          </button>
        </form>
      </div>
    `;

    document.getElementById("gartic-guess-form").onsubmit = (e) => {
      e.preventDefault();
      if (garticState.mySubmitted) return;
      const val = document.getElementById("gartic-guess-input").value.trim();
      if (!val) return;
      garticState.mySubmitted = true;

      const btn = document.getElementById("gartic-guess-btn");
      btn.textContent = "⏳ Listo";
      btn.disabled = true;

      submitGarticEntry(targetChainIdx, { author: currentUser.username, type: "text", content: val }, isHost);
    };
  }

  // PASO FINAL: ÁLBUM COMPLETO DE 5 ETAPAS Y VOTACIÓN
  else if (garticState.step === "showcase") {
    renderGarticShowcaseUI(stage, isHost);
  }
}

function submitGarticEntry(chainIndex, entry, isHost) {
  if (isHost) {
    if (garticState.chains[chainIndex]) {
      garticState.chains[chainIndex].entries.push(entry);
    }
  } else if (window.sendGarticPacket) {
    window.sendGarticPacket({
      type: "GARTIC_SUBMIT_ENTRY",
      chainIndex: chainIndex,
      entry: entry
    });
  }
}

function renderGarticShowcaseUI(stage, isHost) {
  let cardsHtml = "";
  garticState.chains.forEach((chain, idx) => {
    const e0 = chain.entries[0] || { author: "?", content: "..." };
    const e1 = chain.entries[1] || { author: "?", content: "" };
    const e2 = chain.entries[2] || { author: "?", content: "..." };
    const e3 = chain.entries[3] || { author: "?", content: "" };
    const e4 = chain.entries[4] || { author: "?", content: "..." };
    const votes = garticState.votesPerChain[idx] || 0;
    const isVoted = garticState.myVotedChainIdx === idx;

    cardsHtml += `
      <div class="bg-[#181A24] border ${isVoted ? 'border-yellow-400' : 'border-gray-800'} rounded-2xl p-4 flex flex-col justify-between text-left">
        <div class="space-y-2.5">
          <div class="flex justify-between items-center pb-2 border-b border-gray-800">
            <span class="text-xs font-bold text-cyan-300">📖 Álbum de ${chain.owner}</span>
            <span class="font-arcade text-xs text-yellow-400">${votes} VOTOS</span>
          </div>

          <div>
            <span class="text-[10px] uppercase text-gray-400">1. ${e0.author} escribió:</span>
            <p class="text-xs font-bold text-white bg-[#12131A] p-2 rounded-lg mt-0.5">"${e0.content}"</p>
          </div>

          <div>
            <span class="text-[10px] uppercase text-gray-400">2. ${e1.author} dibujó:</span>
            <div class="bg-white rounded-lg overflow-hidden mt-0.5 border border-gray-700">
              <img src="${e1.content}" class="w-full h-36 object-contain bg-white">
            </div>
          </div>

          <div>
            <span class="text-[10px] uppercase text-gray-400">3. ${e2.author} creyó que era:</span>
            <p class="text-xs font-bold text-pink-300 bg-[#12131A] p-2 rounded-lg mt-0.5">"${e2.content}"</p>
          </div>

          <div>
            <span class="text-[10px] uppercase text-gray-400">4. ${e3.author} volvió a dibujar:</span>
            <div class="bg-white rounded-lg overflow-hidden mt-0.5 border border-gray-700">
              <img src="${e3.content}" class="w-full h-36 object-contain bg-white">
            </div>
          </div>

          <div class="pb-2">
            <span class="text-[10px] uppercase text-gray-400">5. ${e4.author} terminó diciendo:</span>
            <p class="text-xs font-bold text-yellow-300 bg-[#12131A] p-2 rounded-lg mt-0.5">"${e4.content}"</p>
          </div>
        </div>

        <button onclick="voteForGarticChain(${idx}, ${isHost})"
          class="w-full py-2.5 rounded-xl text-xs font-bold transition mt-2 ${
            isVoted
              ? 'bg-yellow-400 text-gray-950'
              : 'bg-gray-800 hover:bg-gray-700 text-yellow-300 border border-yellow-500/30'
          }">
          ${isVoted ? '★ Votado como el mejor' : '😂 Votar esta historia'}
        </button>
      </div>
    `;
  });

  stage.innerHTML = `
    <div class="w-full text-center">
      <div class="flex justify-between items-center mb-3">
        <span class="text-xs font-bold uppercase text-yellow-400">¡Evolución completa del Teléfono Caótico!</span>
        <span id="gartic-step-timer" class="font-arcade text-sm text-pink-400">${garticState.stepTimer}s</span>
      </div>
      <h3 class="font-arcade text-sm text-white mb-4">VOTA LA CADENA MÁS GRACIOSA</h3>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 max-h-[500px] overflow-y-auto pr-1">
        ${cardsHtml}
      </div>
    </div>
  `;
}

function voteForGarticChain(idx, isHost) {
  if (garticState.myVotedChainIdx === idx) return;
  const prev = garticState.myVotedChainIdx;
  garticState.myVotedChainIdx = idx;

  if (isHost) {
    if (prev !== null && garticState.votesPerChain[prev] > 0) garticState.votesPerChain[prev]--;
    garticState.votesPerChain[idx] = (garticState.votesPerChain[idx] || 0) + 1;
    const stage = document.getElementById("interactive-minigame-stage");
    if (stage) renderGarticShowcaseUI(stage, true);
    if (window.sendGarticPacket) {
      window.sendGarticPacket({ type: "GARTIC_VOTES_SYNC", votesPerChain: garticState.votesPerChain });
    }
  } else if (window.sendGarticPacket) {
    window.sendGarticPacket({ type: "GARTIC_CAST_VOTE", index: idx, prevIndex: prev });
  }
}

function setupGarticCanvasDrawing(canvas, ctx, isEarthquake, isBlind) {
  function getPos(e) {
    const rect = canvas.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    let x = ((cx - rect.left) / rect.width) * canvas.width;
    let y = ((cy - rect.top) / rect.height) * canvas.height;
    if (isEarthquake) {
      x += (Math.random() - 0.5) * 16;
      y += (Math.random() - 0.5) * 16;
    }
    return { x, y };
  }

  function start(e) {
    e.preventDefault();
    garticState.isDrawing = true;
    const p = getPos(e);
    garticState.lastX = p.x;
    garticState.lastY = p.y;
    garticState.blindBuffer = [];
  }

  function move(e) {
    if (!garticState.isDrawing) return;
    e.preventDefault();
    const p = getPos(e);
    const st = {
      x1: garticState.lastX,
      y1: garticState.lastY,
      x2: p.x,
      y2: p.y,
      color: garticState.brushColor,
      size: garticState.brushSize
    };
    if (isBlind) {
      garticState.blindBuffer.push(st);
    } else {
      drawGarticLine(ctx, st);
    }
    garticState.lastX = p.x;
    garticState.lastY = p.y;
  }

  function end() {
    if (!garticState.isDrawing) return;
    garticState.isDrawing = false;
    if (isBlind && garticState.blindBuffer.length > 0) {
      garticState.blindBuffer.forEach(s => drawGarticLine(ctx, s));
      garticState.blindBuffer = [];
    }
  }

  canvas.addEventListener("mousedown", start);
  canvas.addEventListener("mousemove", move);
  window.addEventListener("mouseup", end);

  canvas.addEventListener("touchstart", start, { passive: false });
  canvas.addEventListener("touchmove", move, { passive: false });
  window.addEventListener("touchend", end);
}

function drawGarticLine(ctx, st) {
  ctx.strokeStyle = st.color;
  ctx.lineWidth = st.size;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  ctx.moveTo(st.x1, st.y1);
  ctx.lineTo(st.x2, st.y2);
  ctx.stroke();
}

function createBotSketchDataURL() {
  const tempCanvas = document.createElement("canvas");
  tempCanvas.width = 760;
  tempCanvas.height = 460;
  const ctx = tempCanvas.getContext("2d");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, 760, 460);

  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(380, 200, 85, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#2563eb";
  ctx.beginPath();
  ctx.arc(350, 180, 9, 0, Math.PI * 2);
  ctx.arc(410, 180, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#dc2626";
  ctx.beginPath();
  ctx.arc(380, 215, 36, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();

  ctx.strokeStyle = "#111827";
  ctx.beginPath();
  ctx.moveTo(295, 210);
  ctx.lineTo(205, 145);
  ctx.moveTo(465, 210);
  ctx.lineTo(555, 155);
  ctx.moveTo(345, 285);
  ctx.lineTo(315, 395);
  ctx.moveTo(415, 285);
  ctx.lineTo(445, 395);
  ctx.stroke();

  return tempCanvas.toDataURL("image/png");
}

function handleGarticNetworkPacket(msg, stage, roomState, currentUser, isHost, helpers) {
  if (msg.type === "GARTIC_TIMER_SYNC") {
    garticState.stepTimer = msg.stepTimer;
    const timerEl = document.getElementById("gartic-step-timer");
    if (timerEl) timerEl.textContent = `${msg.stepTimer}s`;
  } else if (msg.type === "GARTIC_FULL_SYNC") {
    garticState.step = msg.step;
    garticState.stepTimer = msg.stepTimer;
    garticState.chains = msg.chains;
    garticState.votesPerChain = msg.votesPerChain || {};
    garticState.mySubmitted = false;
    renderGarticStepUI(stage, roomState, currentUser, isHost, helpers);
  } else if (msg.type === "GARTIC_SUBMIT_ENTRY" && isHost) {
    if (garticState.chains[msg.chainIndex]) {
      garticState.chains[msg.chainIndex].entries.push(msg.entry);
    }
  } else if (msg.type === "GARTIC_CAST_VOTE" && isHost) {
    if (msg.prevIndex !== null && garticState.votesPerChain[msg.prevIndex] > 0) {
      garticState.votesPerChain[msg.prevIndex]--;
    }
    garticState.votesPerChain[msg.index] = (garticState.votesPerChain[msg.index] || 0) + 1;
    renderGarticShowcaseUI(stage, true);
    if (window.sendGarticPacket) {
      window.sendGarticPacket({ type: "GARTIC_VOTES_SYNC", votesPerChain: garticState.votesPerChain });
    }
  } else if (msg.type === "GARTIC_VOTES_SYNC") {
    garticState.votesPerChain = msg.votesPerChain;
    renderGarticShowcaseUI(stage, isHost);
  }
}

function clearGarticTimers() {
  if (garticState.intervalId) clearInterval(garticState.intervalId);
}
