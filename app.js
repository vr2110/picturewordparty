const WORDS = [
  "cat", "dog", "pig", "hen", "fox", "bug", "bee", "ant",
  "cow", "owl", "bat", "duck", "frog", "fish", "crab", "bear",
  "sun", "moon", "star", "rain", "snow", "tree", "leaf", "rose",
  "ball", "kite", "book", "sock", "shoe", "hat", "cup", "fork",
  "car", "bus", "van", "boat", "bike", "key", "bed", "cake"
].map(word => ({ word, image: `assets/words/${word}.webp` }));

const REWARDS = [
  ["tennis", "A unicorn playing tennis"],
  ["basketball", "A unicorn playing basketball"],
  ["hockey", "A unicorn playing hockey"],
  ["chess", "A unicorn playing chess"],
  ["baseball", "A unicorn playing baseball"],
  ["gymnastics", "A unicorn doing gymnastics"],
  ["ballet", "A unicorn dancing ballet"],
  ["reading", "A unicorn reading"],
  ["pasta", "A unicorn cooking pasta"],
  ["soccer", "A unicorn playing soccer"]
].map(([id, label]) => ({ id, label, image: `assets/rewards/${id}.webp` }));

const TARGET_SCORE = 20;
const $ = selector => document.querySelector(selector);
const gameScreen = $("#game-screen");
const rewardScreen = $("#reward-screen");
const picture = $("#word-picture");
const pictureCard = $("#picture-card");
const answers = $("#answers");
const feedback = $("#feedback");
const scoreText = $("#score-text");
const progressFill = $("#progress-fill");
const progressTrack = $(".progress-track");
const muteButton = $("#mute-button");

let deck = [];
let score = 0;
let current = null;
let locked = false;
let muted = false;
let audioContext = null;
let lastReward = null;

try {
  lastReward = localStorage.getItem("last-unicorn-reward");
} catch {
  // Some browsers restrict storage when index.html is opened directly.
}

const shuffle = items => {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
};

function playTone(kind) {
  if (muted) return;
  audioContext ??= new (window.AudioContext || window.webkitAudioContext)();
  const now = audioContext.currentTime;
  const notes = kind === "correct" ? [523.25, 659.25, 783.99] : [293.66, 261.63];
  notes.forEach((frequency, index) => {
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    oscillator.type = kind === "correct" ? "sine" : "triangle";
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, now + index * .09);
    gain.gain.exponentialRampToValueAtTime(kind === "correct" ? .12 : .055, now + index * .09 + .015);
    gain.gain.exponentialRampToValueAtTime(.0001, now + index * .09 + .18);
    oscillator.connect(gain).connect(audioContext.destination);
    oscillator.start(now + index * .09);
    oscillator.stop(now + index * .09 + .2);
  });
}

function preloadImages() {
  [...WORDS, ...REWARDS].forEach(item => { const img = new Image(); img.src = item.image; });
}

function updateProgress() {
  scoreText.textContent = `${score} of ${TARGET_SCORE}`;
  progressFill.style.width = `${(score / TARGET_SCORE) * 100}%`;
  progressTrack.setAttribute("aria-valuenow", String(score));
}

function makeChoices(correctWord) {
  const distractors = shuffle(WORDS.filter(item => item.word !== correctWord)).slice(0, 3).map(item => item.word);
  return shuffle([correctWord, ...distractors]);
}

function showQuestion() {
  locked = false;
  if (deck.length === 0) deck = shuffle(WORDS);
  current = deck.pop();
  picture.src = current.image;
  picture.alt = "Picture to identify";
  pictureCard.classList.remove("pop");
  void pictureCard.offsetWidth;
  pictureCard.classList.add("pop");
  feedback.textContent = "Pick the matching word!";
  feedback.className = "feedback";
  answers.replaceChildren();

  makeChoices(current.word).forEach(word => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "answer-button";
    button.textContent = word;
    button.dataset.word = word;
    button.addEventListener("click", chooseAnswer);
    answers.append(button);
  });
}

function chooseAnswer(event) {
  if (locked) return;
  const button = event.currentTarget;
  if (button.dataset.word !== current.word) {
    button.classList.remove("wrong");
    void button.offsetWidth;
    button.classList.add("wrong");
    feedback.textContent = "Almost — try again!";
    feedback.className = "feedback wrong";
    playTone("wrong");
    return;
  }

  locked = true;
  button.classList.add("correct");
  [...answers.children].forEach(choice => { choice.disabled = true; });
  score += 1;
  updateProgress();
  feedback.textContent = "Yes! Great reading! ✦";
  feedback.className = "feedback correct";
  playTone("correct");

  window.setTimeout(() => score >= TARGET_SCORE ? showReward() : showQuestion(), 780);
}

function chooseReward() {
  const choices = REWARDS.filter(reward => reward.id !== lastReward);
  return choices[Math.floor(Math.random() * choices.length)];
}

function launchConfetti() {
  const container = $("#confetti");
  container.replaceChildren();
  const colors = ["#ff796c", "#ffd35c", "#72d6ae", "#6aafe8", "#9c86e9"];
  for (let i = 0; i < 80; i += 1) {
    const piece = document.createElement("i");
    piece.className = "confetti-piece";
    piece.style.left = `${Math.random() * 100}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.setProperty("--duration", `${2.6 + Math.random() * 2.2}s`);
    piece.style.setProperty("--drift", `${-90 + Math.random() * 180}px`);
    piece.style.animationDelay = `${Math.random() * .8}s`;
    container.append(piece);
  }
}

function showReward() {
  const reward = chooseReward();
  lastReward = reward.id;
  try {
    localStorage.setItem("last-unicorn-reward", reward.id);
  } catch {
    // The in-memory value still prevents a repeat during this visit.
  }
  $("#reward-picture").src = reward.image;
  $("#reward-picture").alt = reward.label;
  $("#reward-caption").textContent = `${reward.label}!`;
  gameScreen.hidden = true;
  rewardScreen.hidden = false;
  playTone("correct");
  launchConfetti();
  $("#play-again").focus();
}

function startGame() {
  score = 0;
  deck = shuffle(WORDS);
  locked = false;
  rewardScreen.hidden = true;
  gameScreen.hidden = false;
  updateProgress();
  showQuestion();
}

muteButton.addEventListener("click", () => {
  muted = !muted;
  muteButton.setAttribute("aria-pressed", String(muted));
  muteButton.setAttribute("aria-label", muted ? "Turn sounds on" : "Mute sounds");
  $("#sound-icon").textContent = muted ? "×" : "♪";
  $("#sound-label").textContent = muted ? "Sound off" : "Sound on";
});

$("#play-again").addEventListener("click", startGame);
preloadImages();
startGame();
