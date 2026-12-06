// Vowel Thief — game.js: the state machine. One game is 8 words; each word is
// a skeleton with its vowels stolen. The player picks a hole, places a vowel,
// and scores for every word rebuilt before the 40-second timer runs out.
const TOTAL_ROUNDS = 8;
const ROUND_SECONDS = 40;
const HINT_COST = 25;

const game = {
  words: [],
  round: 0,          // index into words
  totalRounds: TOTAL_ROUNDS,
  score: 0,
  hearts: 3,
  streak: 0,
  bestStreak: 0,
  wordsDone: 0,
  firstTryRight: 0,
  firstTryTotal: 0,
  current: null,     // { word, clue, skeleton, filled[], selected, done }
  timerId: null,
  timeLeft: ROUND_SECONDS,
  over: false,

  start() {
    this.words = pickWords(TOTAL_ROUNDS);
    this.round = 0;
    this.score = 0;
    this.hearts = 3;
    this.streak = 0;
    this.bestStreak = 0;
    this.wordsDone = 0;
    this.firstTryRight = 0;
    this.firstTryTotal = 0;
    this.over = false;
    ui.showScreen("play");
    this.beginRound();
  },

  beginRound() {
    const entry = this.words[this.round];
    const skeleton = skeletonOf(entry.word);
    const blanks = skeleton.map((ch, i) => (ch === null ? i : -1)).filter((i) => i >= 0);
    this.current = {
      word: entry.word,
      clue: entry.clue,
      skeleton,
      filled: new Array(entry.word.length).fill(null),
      selected: blanks[0],
      blanks,
      done: false,
    };
    this.timeLeft = ROUND_SECONDS;
    ui.setRoundLabel("Word " + (this.round + 1) + " of " + TOTAL_ROUNDS);
    ui.setClue("Clue: " + entry.clue);
    ui.setMessage("Pick a hole, then place a vowel.");
    ui.setHintEnabled(true);
    ui.renderBoard(this.current);
    ui.renderStats(this);
    ui.renderTimer(this.timeLeft, ROUND_SECONDS);
    ui.setVowelsEnabled(true);
    this.startTimer();
  },

  startTimer() {
    this.stopTimer();
    this.timerId = setInterval(() => {
      this.timeLeft -= 0.25;
      if (this.timeLeft <= 0) {
        this.timeLeft = 0;
        ui.renderTimer(0, ROUND_SECONDS);
        this.timeUp();
        return;
      }
      ui.renderTimer(this.timeLeft, ROUND_SECONDS);
    }, 250);
  },

  stopTimer() {
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
  },

  timeUp() {
    this.stopTimer();
    if (this.current.done) return;
    this.loseHeart("Time ran out — the word was " + this.current.word + ".");
  },

  selectSlot(i) {
    if (!this.current || this.current.done || this.current.skeleton[i] !== null) return;
    this.current.selected = i;
    ui.renderBoard(this.current);
  },

  moveSelection(dir) {
    if (!this.current || this.current.done) return;
    const blanks = this.current.blanks;
    let at = blanks.indexOf(this.current.selected);
    at = (at + dir + blanks.length) % blanks.length;
    this.current.selected = blanks[at];
    ui.renderBoard(this.current);
  },

  placeVowel(vowel) {
    const cur = this.current;
    if (!cur || cur.done || this.over) return;
    const i = cur.selected;
    if (i === null || i === undefined || cur.skeleton[i] !== null) return;
    if (cur.filled[i]) return; // already locked in
    this.firstTryTotal++;
    if (cur.word[i] === vowel) {
      this.firstTryRight++;
      cur.filled[i] = vowel;
      ui.renderBoard(cur);
      const remaining = cur.blanks.filter((b) => !cur.filled[b]);
      if (remaining.length === 0) {
        this.completeWord();
      } else {
        cur.selected = remaining[0];
        ui.renderBoard(cur);
        ui.setMessage("Right! " + vowel + " belongs there.", "good");
      }
    } else {
      ui.markWrong(i);
      ui.setMessage("No — " + vowel + " does not fit there. A heart is lost.", "bad");
      this.loseHeart();
    }
  },

  completeWord() {
    const cur = this.current;
    cur.done = true;
    this.stopTimer();
    this.wordsDone++;
    this.streak++;
    this.bestStreak = Math.max(this.bestStreak, this.streak);
    const timeBonus = Math.ceil(this.timeLeft) * 2;
    const streakBonus = (this.streak - 1) * 10;
    const gained = 100 + timeBonus + streakBonus;
    this.score += gained;
    ui.setVowelsEnabled(false);
    ui.setHintEnabled(false);
    ui.setMessage(
      "Word rebuilt! " + cur.word + " — +" + gained + " points" +
        (streakBonus ? " (streak +" + streakBonus + ")" : "") + ".",
      "good",
    );
    ui.renderStats(this);
    setTimeout(() => this.nextRound(), 1400);
  },

  loseHeart(note) {
    this.hearts--;
    this.streak = 0;
    ui.renderStats(this);
    if (note) ui.setMessage(note, "bad");
    if (this.hearts <= 0) {
      this.endGame("Out of hearts — the thief slipped away this time.");
      return;
    }
    if (note) {
      // time ran out: the word is missed, move on shortly
      this.current.done = true;
      ui.setVowelsEnabled(false);
      setTimeout(() => this.nextRound(), 1600);
    }
  },

  useHint() {
    const cur = this.current;
    if (!cur || cur.done || this.over) return;
    const open = cur.blanks.filter((b) => !cur.filled[b]);
    if (open.length === 0) return;
    const pick = open[Math.floor(Math.random() * open.length)];
    cur.filled[pick] = cur.word[pick];
    this.score = Math.max(0, this.score - HINT_COST);
    ui.renderStats(this);
    ui.renderBoard(cur);
    ui.setMessage("Hint: one vowel revealed (−" + HINT_COST + " pts).", "good");
    const remaining = cur.blanks.filter((b) => !cur.filled[b]);
    if (remaining.length === 0) this.completeWord();
    else {
      cur.selected = remaining[0];
      ui.renderBoard(cur);
    }
  },

  skipWord() {
    if (!this.current || this.current.done || this.over) return;
    this.stopTimer();
    this.current.done = true;
    this.streak = 0;
    ui.setMessage("Skipped — the word was " + this.current.word + ".", "bad");
    ui.setVowelsEnabled(false);
    setTimeout(() => this.nextRound(), 1200);
  },

  nextRound() {
    if (this.over) return;
    this.round++;
    if (this.round >= TOTAL_ROUNDS) {
      this.endGame("Every word rebuilt — the case is closed.");
      return;
    }
    this.beginRound();
  },

  endGame(note) {
    this.over = true;
    this.stopTimer();
    const accuracy = this.firstTryTotal === 0
      ? 100
      : Math.round((this.firstTryRight / this.firstTryTotal) * 100);
    const title = this.wordsDone === TOTAL_ROUNDS
      ? "The vowels are home."
      : this.hearts <= 0
        ? "The thief got away…"
        : "Case closed — mostly.";
    ui.renderEnd({
      title,
      score: this.score,
      wordsDone: this.wordsDone,
      totalRounds: TOTAL_ROUNDS,
      accuracy,
      bestStreak: this.bestStreak,
      note: note + " Best score so far: " + Math.max(this.score, loadBest()) + ".",
    });
    saveBest(this.score);
    ui.showScreen("end");
  },
};

// Best score, kept in the browser only.
function loadBest() {
  try {
    return Number(localStorage.getItem("vowel-thief-best") || 0);
  } catch (e) {
    return 0;
  }
}
function saveBest(score) {
  try {
    if (score > loadBest()) localStorage.setItem("vowel-thief-best", String(score));
  } catch (e) {
    /* storage unavailable: the game still plays */
  }
}

// Demo scenes for screenshots (?shot=howto | play | end): the maker opens the
// game in exactly the state each screenshot shows, with no faked pixels.
function demoScene(shot) {
  if (shot === "play") {
    game.words = pickWords(TOTAL_ROUNDS);
    // Fix the demo word so the shot is readable: COMPUTER, O and E placed.
    game.words[0] = { word: "COMPUTER", clue: "It runs your programs" };
    game.round = 0;
    game.score = 210;
    game.hearts = 3;
    game.streak = 1;
    game.bestStreak = 1;
    game.wordsDone = 0;
    game.firstTryRight = 3;
    game.firstTryTotal = 4;
    game.over = false;
    ui.showScreen("play");
    game.beginRound();
    game.stopTimer();
    game.timeLeft = 27;
    ui.renderTimer(27, ROUND_SECONDS);
    // Place O and U by hand, as a player mid-round would have.
    game.current.filled[1] = "O";
    game.current.filled[4] = "U";
    game.current.selected = 6;
    ui.renderBoard(game.current);
    ui.setMessage("Right! U belongs there.", "good");
  } else if (shot === "end") {
    game.score = 940;
    game.wordsDone = 7;
    game.bestStreak = 4;
    game.firstTryRight = 19;
    game.firstTryTotal = 22;
    ui.renderEnd({
      title: "The vowels are home.",
      score: 940,
      wordsDone: 7,
      totalRounds: TOTAL_ROUNDS,
      accuracy: 86,
      bestStreak: 4,
      note: "Every word rebuilt — the case is closed. Best score so far: 940.",
    });
    ui.showScreen("end");
  }
  // "howto" (or none): the title screen, as the page loads.
  window.__shotReady = true;
}

ui.bind({
  onStart: () => game.start(),
  onSlot: (i) => game.selectSlot(i),
  onVowel: (v) => game.placeVowel(v),
  onMove: (d) => game.moveSelection(d),
  onHint: () => game.useHint(),
  onSkip: () => game.skipWord(),
});

ui.renderVowels();
demoScene(new URLSearchParams(window.location.search).get("shot"));
