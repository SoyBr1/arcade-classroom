// =========================================================
// MINIJUEGO 2: TELÉFONO CAÓTICO (ESTILO GARTIC PHONE)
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

let garticState = {
  step: "write", // write (25s) | draw (40s) | guess (25s) | showcase (votación álbum)
  stepTimer: 25,
  chains: [],    // Cada jugador tiene una libreta: [{ author, type: 'text'|'image', content }]
  mySubmitted: false,
  brushColor: "#111827",
  brushSize: 5,
  isDrawing: false,
  lastX: 0,
  lastY: 0,
  blindBuffer: [],
  showcaseIndex: 0,
  votesPerChain: {},
  myVotedChainIdx: null,
  intervalId: null
};

function initGarticGame(stage, roomState, currentUser, isHost, helpers) {
  clearGarticTimers();

  garticState = {
    step: "write",
    stepTimer: 25,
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
    showcaseIndex: 0,
    votesPerChain: {},
    myVotedChainIdx: null,
    intervalId: null
  };

  renderGarticStepUI(stage, roomState, currentUser, isHost, helpers);

  if (isHost) {
    startGarticHostLoop(stage, roomState, currentUser, helpers);
  }
}

function startGarticHostLoop(stage, roomState, currentUser, helpers) {
  clearGarticTimers();

  // Rellenar respuestas automáticas de Bots para la fase inicial de escribir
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

    // Comprobar si todos los humanos ya enviaron su paso para avanzar sin esperar
    const humanCount = roomState.players.filter(p => !p.isBot).length;
    const expectedEntries = garticState.step === "write" ? 1 : garticState.step === "draw" ? 2 : 3;

    if (garticState.step !== "showcase") {
      const completedChains = garticState.chains.filter(c => c.entries.length >= expectedEntries).length;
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

  if (garticState.step === "write") {
    // Asegurar que quien no escribió tenga una frase por defecto
    garticState.chains.forEach(c => {
      if (c.entries.length < 1) {
        c.entries.push({ author: c.owner, type: "text", content: "Un gato volador en el instituto" });
      }
    });

    // Pasar a Fase 2: DIBUJAR (40s)
    garticState.step = "draw";
    garticState.stepTimer = 40;
    garticState.mySubmitted = false;

    // Generar dibujos automáticos de Bots para la libreta que les toca
    for (let i = 0; i < n; i++) {
      const drawerPlayer = roomState.players[i];
      if (drawerPlayer.isBot) {
        const targetChainIdx = (i + 1) % n;
        const promptText = garticState.chains[targetChainIdx].entries[0].content;
        const botImg = createBotSketchDataURL(promptText);
        garticState.chains[targetChainIdx].entries.push({
          author: drawerPlayer.username,
          type: "image",
          content: botImg
        });
      }
    }

    syncAndRenderGartic(stage, roomState, currentUser, true, helpers);

  } else if (garticState.step === "draw") {
    // Asegurar imagen en blanco si alguien no envió dibujo
    garticState.chains.forEach((c, idx) => {
      if (c.entries.length < 2) {
        const drawer = roomState.players[(idx - 1 + n) % n];
        c.entries.push({
          author: drawer.username,
          type: "image",
          content: createBotSketchDataURL("Dibujo misterioso")
        });
      }
    });

    // Pasar a Fase 3: ADIVINAR EL DIBUJO (25s)
    garticState.step = "guess";
    garticState.stepTimer = 25;
    garticState.mySubmitted = false;

    for (let i = 0; i < n; i++) {
      const guesserPlayer = roomState.players[i];
      if (guesserPlayer.isBot) {
        const targetChainIdx = (i + 2) % n;
        const randomGuess = GARTIC_BOT_GUESSES[Math.floor(Math.random() * GARTIC_BOT_GUESSES.length)];
        garticState.chains[targetChainIdx].entries.push({
          author: guesserPlayer.username,
          type: "text",
          content: randomGuess
        });
      }
    }

    syncAndRenderGartic(stage, roomState, currentUser, true, helpers);

  } else if (garticState.step === "guess") {
    garticState.chains.forEach((c, idx) => {
      if (c.entries.length < 3) {
        const guesser = roomState.players[(idx - 2 + n * 2) % n];
        c.entries.push({
          author: guesser.username,
          type: "text",
          content: "No tengo ni idea de qué es esto"
        });
      }
    });

    // Pasar a Fase 4: ÁLBUM FINAL Y VOTACIÓN (25s)
    garticState.step = "showcase";
    garticState.stepTimer = 25;
    garticState.votesPerChain = {};
    garticState.chains.forEach((_, idx) => { garticState.votesPerChain[idx] = 0; });

    // Los bots votan una historia al azar
    const botsCount = roomState.players.filter(p => p.isBot).length;
    for (let b = 0; b < botsCount; b++) {
      const r = Math.floor(Math.random() * n);
      garticState.votesPerChain[r]++;
    }

    syncAndRenderGartic(stage, roomState, currentUser, true, helpers);

  } else if (garticState.step === "showcase") {
    // Terminar el minijuego y repartir puntos según los votos del álbum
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

  // FASE 1: ESCRIBIR FRASE INICIAL
  if (garticState.step === "write") {
    stage.innerHTML = `
      <div class="w-full max-w-xl mx-auto text-center">
        <div class="flex justify-between items-center mb-4">
          <span class="text-xs font-bold uppercase text-cyan-400">Paso 1 de 3 • Inventa una frase</span>
          <span id="gartic-step-timer" class="font-arcade text-sm text-yellow-400">${garticState.stepTimer}s</span>
        </div>
        <h3 class="font-arcade text-sm md:text-base text-white mb-2">ESCRIBE ALGO ABSURDO</h3>
        <p class="text-xs text-gray-400 mb-5">Otro compañero de la sala tendrá que intentar dibujarlo:</p>

        <form id="gartic-write-form" class="space-y-3">
          <input id="gartic-prompt-input" type="text" maxlength="70" required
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

      document.getElementById("gartic-write-btn").textContent = "⏳ Esperando al resto de la sala...";
      document.getElementById("gartic-write-btn").disabled = true;

      if (isHost) {
        garticState.chains[myIndex].entries.push({ author: currentUser.username, type: "text", content: val });
      } else if (window.sendGarticPacket) {
        window.sendGarticPacket({
          type: "GARTIC_SUBMIT_ENTRY",
          chainIndex: myIndex,
          entry: { author: currentUser.username, type: "text", content: val }
        });
      }
    };
  }

  // FASE 2: DIBUJAR LA FRASE DEL COMPAÑERO (LIENZO BLANCO + PINCEL NEGRO)
  else if (garticState.step === "draw") {
    const targetChainIdx = (myIndex + 1) % n;
    const assignedPrompt = garticState.chains[targetChainIdx]?.entries[0]?.content || "Un robot bailando";
    const isTwoColors = mutId === "twocolors";
    const isEarthquake = mutId === "earthquake";
    const isBlind = mutId === "blind";

    garticState.brushColor = "#111827";

    stage.innerHTML = `
      <div class="w-full max-w-2xl mx-auto text-center">
        <div class="flex justify-between items-center mb-3">
          <span class="text-xs font-bold uppercase text-pink-400">Paso 2 de 3 • ¡A Dibujar!</span>
          <span id="gartic-step-timer" class="font-arcade text-sm text-yellow-400">${garticState.stepTimer}s</span>
        </div>

        <div class="bg-[#181A24] border border-pink-500/40 rounded-xl px-4 py-2.5 mb-3">
          <span class="text-[11px] uppercase text-gray-400 block">Te ha tocado dibujar:</span>
          <p class="font-bold text-base text-cyan-300 mt-0.5">"${assignedPrompt}"</p>
        </div>

        <div class="bg-white border-2 border-cyan-500/60 rounded-2xl overflow-hidden mb-3 shadow-lg">
          <canvas id="gartic-canvas" width="500" height="320" class="w-full h-[280px] md:h-[320px] block cursor-crosshair touch-none bg-white"></canvas>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 bg-[#181A24] border border-gray-800 p-2.5 rounded-xl">
          <div id="gartic-palette" class="flex flex-wrap gap-1.5"></div>
          <div class="flex items-center gap-2">
            <button type="button" onclick="garticState.brushSize=4" class="px-2 py-1 rounded bg-gray-800 text-xs text-white">Fino</button>
            <button type="button" onclick="garticState.brushSize=9" class="px-2 py-1 rounded bg-gray-800 text-xs text-white">Grueso</button>
            <button type="button" onclick="garticState.brushColor='#FFFFFF'" class="px-2.5 py-1 rounded bg-gray-800 text-xs text-gray-300">🧽 Goma</button>
            <button type="button" id="gartic-clear-btn" class="px-2.5 py-1 rounded bg-red-500/20 text-xs text-red-300">🗑️ Borrar</button>
            <button type="button" id="gartic-send-draw-btn" class="bg-green-500 hover:bg-green-400 text-gray-950 font-bold px-4 py-1.5 rounded-lg text-xs">
              ✅ Listo
            </button>
          </div>
        </div>
      </div>
    `;

    const pal = document.getElementById("gartic-palette");
    const colors = isTwoColors
      ? ["#111827", "#0284c7"]
      : ["#111827", "#dc2626", "#2563eb", "#16a34a", "#eab308", "#9333ea", "#ea580c", "#ec4899"];
    colors.forEach(c => {
      const b = document.createElement("button");
      b.type = "button";
      b.style.backgroundColor = c;
      b.className = "w-6 h-6 rounded-full border-2 border-gray-600";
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

      if (isHost) {
        garticState.chains[targetChainIdx].entries.push({
          author: currentUser.username,
          type: "image",
          content: dataUrl
        });
      } else if (window.sendGarticPacket) {
        window.sendGarticPacket({
          type: "GARTIC_SUBMIT_ENTRY",
          chainIndex: targetChainIdx,
          entry: { author: currentUser.username, type: "image", content: dataUrl }
        });
      }
    };
  }

  // FASE 3: ADIVINAR EL DIBUJO DEL ANTERIOR
  else if (garticState.step === "guess") {
    const targetChainIdx = (myIndex + 2) % n;
    const drawingEntry = garticState.chains[targetChainIdx]?.entries[1];
    const imgSrc = drawingEntry ? drawingEntry.content : createBotSketchDataURL("Dibujo");

    stage.innerHTML = `
      <div class="w-full max-w-xl mx-auto text-center">
        <div class="flex justify-between items-center mb-3">
          <span class="text-xs font-bold uppercase text-yellow-400">Paso 3 de 3 • ¿Qué ha dibujado?</span>
          <span id="gartic-step-timer" class="font-arcade text-sm text-yellow-400">${garticState.stepTimer}s</span>
        </div>

        <div class="bg-white border-2 border-pink-500/50 rounded-2xl overflow-hidden mb-4 shadow-lg">
          <img src="${imgSrc}" alt="Dibujo a adivinar" class="w-full h-[250px] object-contain mx-auto bg-white">
        </div>

        <form id="gartic-guess-form" class="flex gap-2">
          <input id="gartic-guess-input" type="text" maxlength="70" required
            placeholder="Escribe qué crees que es este dibujo..."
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

      if (isHost) {
        garticState.chains[targetChainIdx].entries.push({
          author: currentUser.username,
          type: "text",
          content: val
        });
      } else if (window.sendGarticPacket) {
        window.sendGarticPacket({
          type: "GARTIC_SUBMIT_ENTRY",
          chainIndex: targetChainIdx,
          entry: { author: currentUser.username, type: "text", content: val }
        });
      }
    };
  }

  // FASE 4: ÁLBUM FINAL Y VOTACIÓN AL MÁS GRACIOSO
  else if (garticState.step === "showcase") {
    renderGarticShowcaseUI(stage, isHost);
  }
}

function renderGarticShowcaseUI(stage, isHost) {
  let cardsHtml = "";
  garticState.chains.forEach((chain, idx) => {
    const e0 = chain.entries[0] || { author: "?", content: "..." };
    const e1 = chain.entries[1] || { author: "?", content: "" };
    const e2 = chain.entries[2] || { author: "?", content: "..." };
    const votes = garticState.votesPerChain[idx] || 0;
    const isVoted = garticState.myVotedChainIdx === idx;

    cardsHtml += `
      <div class="bg-[#181A24] border ${isVoted ? 'border-yellow-400' : 'border-gray-800'} rounded-2xl p-4 flex flex-col justify-between text-left">
        <div>
          <div class="flex justify-between items-center mb-2 pb-2 border-b border-gray-800">
            <span class="text-xs font-bold text-cyan-300">📖 Álbum de ${chain.owner}</span>
            <span class="font-arcade text-xs text-yellow-400">${votes} VOTOS</span>
          </div>

          <div class="mb-2">
            <span class="text-[10px] uppercase text-gray-400">1. ${e0.author} escribió:</span>
            <p class="text-xs font-bold text-white bg-[#12131A] p-2 rounded-lg mt-0.5">"${e0.content}"</p>
          </div>

          <div class="mb-2">
            <span class="text-[10px] uppercase text-gray-400">2. ${e1.author} dibujó:</span>
            <div class="bg-white rounded-lg overflow-hidden mt-0.5 border border-gray-700">
              <img src="${e1.content}" class="w-full h-32 object-contain bg-white">
            </div>
          </div>

          <div class="mb-3">
            <span class="text-[10px] uppercase text-gray-400">3. ${e2.author} creyó que era:</span>
            <p class="text-xs font-bold text-pink-300 bg-[#12131A] p-2 rounded-lg mt-0.5">"${e2.content}"</p>
          </div>
        </div>

        <button onclick="voteForGarticChain(${idx}, ${isHost})"
          class="w-full py-2 rounded-xl text-xs font-bold transition ${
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
      <div class="flex justify-between items-center mb-4">
        <span class="text-xs font-bold uppercase text-yellow-400">¡Resultados del Teléfono Caótico!</span>
        <span id="gartic-step-timer" class="font-arcade text-sm text-pink-400">${garticState.stepTimer}s</span>
      </div>
      <h3 class="font-arcade text-sm text-white mb-4">VOTA LA CADENA MÁS GRACIOSA</h3>
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 max-h-[430px] overflow-y-auto pr-1">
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

  canvas.addEventListener("mousedown", (e) => {
    e.preventDefault();
    garticState.isDrawing = true;
    const p = getPos(e);
    garticState.lastX = p.x;
    garticState.lastY = p.y;
    garticState.blindBuffer = [];
  });

  canvas.addEventListener("mousemove", (e) => {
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
  });

  window.addEventListener("mouseup", () => {
    if (!garticState.isDrawing) return;
    garticState.isDrawing = false;
    if (isBlind && garticState.blindBuffer.length > 0) {
      garticState.blindBuffer.forEach(s => drawGarticLine(ctx, s));
      garticState.blindBuffer = [];
    }
  });
}

function drawGarticLine(ctx, st) {
  ctx.strokeStyle = st.color;
  ctx.lineWidth = st.size;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(st.x1, st.y1);
  ctx.lineTo(st.x2, st.y2);
  ctx.stroke();
}

// Genera un garabato divertido sobre fondo blanco cuando dibuja un Bot
function createBotSketchDataURL(label) {
  const tempCanvas = document.createElement("canvas");
  tempCanvas.width = 400;
  tempCanvas.height = 260;
  const ctx = tempCanvas.getContext("2d");

  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, 400, 260);

  ctx.strokeStyle = "#111827";
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.arc(200, 115, 50, 0, Math.PI * 2);
  ctx.stroke();

  // Ojos y sonrisa
  ctx.fillStyle = "#2563eb";
  ctx.beginPath();
  ctx.arc(182, 102, 6, 0, Math.PI * 2);
  ctx.arc(218, 102, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = "#dc2626";
  ctx.beginPath();
  ctx.arc(200, 122, 22, 0.1 * Math.PI, 0.9 * Math.PI);
  ctx.stroke();

  // Brazos y piernas locos
  ctx.strokeStyle = "#111827";
  ctx.beginPath();
  ctx.moveTo(150, 120);
  ctx.lineTo(100, 85);
  ctx.moveTo(250, 120);
  ctx.lineTo(305, 90);
  ctx.moveTo(180, 165);
  ctx.lineTo(165, 225);
  ctx.moveTo(220, 165);
  ctx.lineTo(235, 225);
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
