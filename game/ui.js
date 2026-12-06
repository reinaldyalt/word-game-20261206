// Vowel Thief — ui.js: everything the player sees. It renders the board, the
// vowel buttons, the stats and the three screens, and reports clicks and keys
// back to game.js through the callbacks in `handlers`.
const VOWELS = ["A", "E", "I", "O", "U"];

const ui = {
  handlers: null,

  el(id) {
    return document.getElementById(id);
  },

  // --- screens ---
  showScreen(name) {
    for (const s of ["howto", "play", "end"]) {
      this.el("screen-" + s).hidden = s !== name;
    }
    this.el("stats").hidden = name !== "play";
    this.el("timer").hidden = name !== "play";
  },

  // --- stats / timer ---
  renderStats(state) {
    this.el("stat-round").textContent = (state.round + 1) + "/" + state.totalRounds;
    this.el("stat-score").textContent = state.score;
    const hearts = "\u2665".repeat(state.hearts) + "\u2661".repeat(Math.max(0, 3 - state.hearts));
    this.el("stat-hearts").textContent = hearts;
  },

  renderTimer(secondsLeft, total) {
    const fill = this.el("timer-fill");
    const pct = Math.max(0, (secondsLeft / total) * 100);
    fill.style.width = pct + "%";
    fill.classList.toggle("low", secondsLeft <= 10);
    this.el("timer-text").textContent = Math.ceil(secondsLeft) + "s";
  },

  // --- board ---
  renderBoard(round) {
    const board = this.el("board");
    board.innerHTML = "";
    round.skeleton.forEach((ch, i) => {
      const slot = document.createElement("span");
      if (ch === null) {
        slot.className = "slot blank" + (round.filled[i] ? " filled" : "") + (i === round.selected ? " selected" : "");
        slot.textContent = round.filled[i] || "_";
        slot.setAttribute("role", "button");
        slot.addEventListener("click", () => this.handlers.onSlot(i));
      } else {
        slot.className = "slot fixed";
        slot.textContent = ch;
      }
      board.appendChild(slot);
    });
  },

  markWrong(index) {
    const slot = this.el("board").children[index];
    if (!slot) return;
    slot.classList.remove("wrong");
    void slot.offsetWidth; // restart the shake animation
    slot.classList.add("wrong");
  },

  renderVowels() {
    const box = this.el("vowels");
    box.innerHTML = "";
    for (const v of VOWELS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "vowel-btn";
      btn.textContent = v;
      btn.addEventListener("click", () => this.handlers.onVowel(v));
      box.appendChild(btn);
    }
  },

  setVowelsEnabled(on) {
    for (const btn of this.el("vowels").children) btn.disabled = !on;
  },

  // --- messages / clues ---
  setClue(text) {
    this.el("clue").textContent = text;
  },

  setMessage(text, kind) {
    const m = this.el("message");
    m.textContent = text;
    m.className = "message" + (kind ? " " + kind : "");
  },

  setRoundLabel(text) {
    this.el("round-label").textContent = text;
  },

  setHintEnabled(on) {
    this.el("btn-hint").disabled = !on;
  },

  // --- end screen ---
  renderEnd(result) {
    this.el("end-title").textContent = result.title;
    this.el("end-score").textContent = result.score;
    this.el("end-words").textContent = result.wordsDone + "/" + result.totalRounds;
    this.el("end-accuracy").textContent = result.accuracy + "%";
    this.el("end-streak").textContent = result.bestStreak;
    this.el("end-note").textContent = result.note;
  },

  // --- wiring ---
  bind(handlers) {
    this.handlers = handlers;
    this.el("btn-start").addEventListener("click", handlers.onStart);
    this.el("btn-again").addEventListener("click", handlers.onStart);
    this.el("btn-hint").addEventListener("click", handlers.onHint);
    this.el("btn-skip").addEventListener("click", handlers.onSkip);
    document.addEventListener("keydown", (e) => {
      if (this.el("screen-play").hidden) {
        if (e.key === "Enter" && !this.el("screen-howto").hidden) handlers.onStart();
        return;
      }
      const key = e.key.toUpperCase();
      if (VOWELS.includes(key)) handlers.onVowel(key);
      else if (e.key === "ArrowLeft") handlers.onMove(-1);
      else if (e.key === "ArrowRight") handlers.onMove(1);
      else if (key === "H") handlers.onHint();
    });
  },
};
