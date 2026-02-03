const keyboardFrequencyMap = {
    '90': 261.625565300598634,  //Z - C
    '83': 277.182630976872096, //S - C#
    '88': 293.664767917407560,  //X - D
    '68': 311.126983722080910, //D - D#
    '67': 329.627556912869929,  //C - E
    '86': 349.228231433003884,  //V - F
    '71': 369.994422711634398, //G - F#
    '66': 391.995435981749294,  //B - G
    '72': 415.304697579945138, //H - G#
    '78': 440.000000000000000,  //N - Az
    '74': 466.163761518089916, //J - A#
    '77': 493.883301256124111,  //M - B
    '81': 523.251130601197269,  //Q - C
    '50': 554.365261953744192, //2 - C#
    '87': 587.329535834815120,  //W - D
    '51': 622.253967444161821, //3 - D#
    '69': 659.255113825739859,  //E - E
    '82': 698.456462866007768,  //R - F
    '53': 739.988845423268797, //5 - F#
    '84': 783.990871963498588,  //T - G
    '54': 830.609395159890277, //6 - G#
    '89': 880.000000000000000,  //Y - A
    '55': 932.327523036179832, //7 - A#
    '85': 987.766602512248223,  //U - B
}

// --- Dog pitch visualizer ---
const dogEl = document.getElementById("dog");
const freqs = Object.values(keyboardFrequencyMap);
const MIN_F = Math.min(...freqs);
const MAX_F = Math.max(...freqs);
const DOG_TRAVEL_PX = 360;
let dogY = 0;
let dogTargetY = 0;
let dogVel = 0;

function freqToY(freq) {
    const t = (Math.log(freq) - Math.log(MIN_F)) / (Math.log(MAX_F) - Math.log(MIN_F));
    const clamped = Math.max(0, Math.min(1, t));
    return -clamped * DOG_TRAVEL_PX;
}

function updateDogTargetFromActiveNotes() {
    const keys = Object.keys(activeNotes);
    if (keys.length === 0) {
        dogTargetY = 0;
        return;
    }
    let maxFreq = -Infinity;
    for (const k of keys) {
        const f = keyboardFrequencyMap[k];
        if (f > maxFreq) maxFreq = f;
    }
    dogTargetY = freqToY(maxFreq);
}

function animateDog() {
    const stiffness = 0.08;
    const damping = 0.80;
    const force = (dogTargetY - dogY) * stiffness;
    dogVel = (dogVel + force) * damping;
    dogY += dogVel;
    if (dogEl) dogEl.style.transform = `translateY(${dogY.toFixed(2)}px)`;
    requestAnimationFrame(animateDog);
}

requestAnimationFrame(animateDog);

let audioCtx;
let currentWaveform = "sine";
let masterGain;
const MASTER_VOL = 0.8;
const ATTACK = 0.02;
const RELEASE = 0.15;

const playButton = document.querySelector("button");
let activeNotes = {};

document.getElementById("waveform").addEventListener("change", (e) => {
    currentWaveform = e.target.value;
});

playButton.addEventListener("click", () => {
    if (!audioCtx) {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        masterGain = audioCtx.createGain();
        masterGain.gain.setValueAtTime(MASTER_VOL, audioCtx.currentTime);
        masterGain.connect(audioCtx.destination);
        initKeyboard();
    } else {
        audioCtx.resume();
    }
});

function initKeyboard() {
    window.addEventListener("keydown", keydown, false);
    window.addEventListener("keyup", keyup, false);
}

function keydown(event) {
    if (event.repeat) return;
    const key = (event.detail || event.which).toString();
    if (keyboardFrequencyMap[key] && !activeNotes[key]) playNote(key);
}

function keyup(event) {
    const key = (event.detail || event.which).toString();
    if (keyboardFrequencyMap[key] && activeNotes[key]) releaseNote(key);
}

function updateMasterGain() {
    const now = audioCtx.currentTime;
    const N = Object.keys(activeNotes).length;
    const poly = N > 0 ? (0.9 / N) : 0.9;
    const target = MASTER_VOL * poly;
    masterGain.gain.setTargetAtTime(target, now, 0.01);
}

function playNote(key) {
    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    osc.type = currentWaveform;
    osc.frequency.setValueAtTime(keyboardFrequencyMap[key], now);
    const env = audioCtx.createGain();
    env.gain.setValueAtTime(0.0, now);
    env.gain.linearRampToValueAtTime(1.0, now + ATTACK);
    osc.connect(env);
    env.connect(masterGain);
    osc.start(now + 0.003);
    activeNotes[key] = { osc, env };
    updateMasterGain();
    updateDogTargetFromActiveNotes();
}

function releaseNote(key) {
    const now = audioCtx.currentTime;
    const { osc, env } = activeNotes[key];
    env.gain.setTargetAtTime(0.0, now, RELEASE / 5);
    osc.stop(now + RELEASE + 0.05);
    delete activeNotes[key];
    updateMasterGain();
}