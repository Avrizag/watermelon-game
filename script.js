/**
 * MelonMash! - Interactive Watermelon Tapping & Cutting Game
 * JavaScript Controller
 */

document.addEventListener('DOMContentLoaded', () => {
    // Game state
    const STATE_KEY = 'melonmash_game_state_v2';
    const SOUND_KEY = 'melonmash_sound_enabled';
    const TIME_ATTACK_BEST_KEY = 'melonmash_time_attack_best';
    let gameState = loadGameState();
    let soundEnabled = loadSoundPreference();
    let timeAttackBest = loadTimeAttackBest();

    function loadTimeAttackBest() {
        const saved = localStorage.getItem(TIME_ATTACK_BEST_KEY);
        if (saved !== null) {
            const parsed = parseInt(saved, 10);
            return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
        }
        return 0;
    }

    function saveTimeAttackBest(val) {
        timeAttackBest = val;
        localStorage.setItem(TIME_ATTACK_BEST_KEY, val);
    }

    function loadSoundPreference() {
        const saved = localStorage.getItem(SOUND_KEY);
        if (saved !== null) {
            return saved === 'true';
        }
        return true; // Default to sound on
    }

    function saveSoundPreference() {
        localStorage.setItem(SOUND_KEY, soundEnabled);
    }

    function loadGameState() {
        const defaultState = {
            score: 0,
            streak: 0,
            currentTaps: 0,
            activeTool: 'fist',
            activeMode: 'classic',
            comboMultiplier: 1,
            classicLevel: 1,
            classicSlices: 0
        };

        const saved = localStorage.getItem(STATE_KEY);
        if (saved) {
            try {
                const parsed = JSON.parse(saved);
                const multiplier = Number(parsed.comboMultiplier);
                const level = Number(parsed.classicLevel);
                const slices = Number(parsed.classicSlices);
                const state = {
                    ...defaultState,
                    ...parsed,
                    comboMultiplier: Number.isFinite(multiplier) && multiplier >= 1 ? multiplier : 1,
                    classicLevel: Number.isFinite(level) && level >= 1 ? level : 1,
                    classicSlices: Number.isFinite(slices) && slices >= 0 ? slices : 0
                };
                // Check if reloading while a classic melon was already sliced
                if (state.activeMode === 'classic') {
                    const maxTaps = 30 + (state.classicLevel - 1) * 10;
                    if (state.currentTaps >= maxTaps) {
                        state.classicSlices = (state.classicSlices || 0) + 1;
                        state.classicLevel = Math.floor(state.classicSlices / 3) + 1;
                        state.currentTaps = 0;
                    }
                }
                return state;
            } catch (e) {
                console.error("Failed to parse saved state", e);
            }
        }
        return defaultState;
    }

    function saveGameState() {
        gameState.comboMultiplier = comboMultiplier;
        localStorage.setItem(STATE_KEY, JSON.stringify(gameState));
    }

    // Mode specific runtime variables
    let timerInterval = null;
    let timeLeft = 30;
    let timeAttackRoundSliced = 0;
    let comboMultiplier = gameState.comboMultiplier || 1;
    let comboTimer = null;
    let isRotten = false;
    let rottenTimeout = null;
    let shakeTimeout = null;
    let bombTimeout = null;

    // DOM Elements
    const scoreCounter = document.getElementById('score-counter');
    const roundScoreCounter = document.getElementById('round-score-counter');
    const timeAttackRoundStat = document.getElementById('time-attack-round-stat');
    const streakCounter = document.getElementById('streak-counter');
    const stageTitle = document.getElementById('stage-title');
    const tapProgressText = document.getElementById('tap-progress-text');
    const progressBarFill = document.getElementById('progress-bar-fill');

    const newRecordBadge = document.getElementById('new-record-badge');
    const modalStatsContainer = document.getElementById('modal-stats-container');

    const watermelonContainer = document.getElementById('watermelon-container');
    const watermelonWrapper = document.getElementById('watermelon-wrapper');
    const watermelonWhole = document.getElementById('watermelon-whole');
    const watermelonPieces = document.getElementById('watermelon-pieces');
    const crackLayer = document.getElementById('crack-layer');
    const popupContainer = document.getElementById('popup-container');
    const tapActionBtn = document.getElementById('tap-action-btn');
    const btnText = document.getElementById('btn-text');

    const toolBtns = document.querySelectorAll('.tool-btn');
    const modeBtns = document.querySelectorAll('.mode-btn');
    const activeModeBadge = document.getElementById('active-mode-badge');
    const modeStatusBar = document.getElementById('mode-status-bar');
    const timerDisplay = document.getElementById('timer-display');
    const timerCountdown = document.getElementById('timer-countdown');
    const modeHintDisplay = document.getElementById('mode-hint-display');
    const modeHintText = document.getElementById('mode-hint-text');
    const comboMultiplierText = document.getElementById('combo-multiplier-text');
    const rottenBadge = document.getElementById('rotten-badge');

    const resetBtn = document.getElementById('reset-btn');
    const autoSliceBtn = document.getElementById('auto-slice-btn');
    const soundToggleBtn = document.getElementById('sound-toggle-btn');
    const soundIcon = document.getElementById('sound-icon');

    const celebrationModal = document.getElementById('celebration-modal');
    const nextMelonBtn = document.getElementById('next-melon-btn');
    const modalBadge = document.getElementById('modal-badge');
    const modalTitle = document.getElementById('modal-title');
    const modalSubtitle = document.getElementById('modal-subtitle');
    const modalScore = document.getElementById('modal-score');
    const modalTool = document.getElementById('modal-tool');

    // Tool configurations
    const tools = {
        fist: { name: 'Power Fist', emoji: '👊', tapPower: 1, soundPitch: 1.0, isBomb: false },
        cleaver: { name: 'Chef Cleaver', emoji: '🔪', tapPower: 1, soundPitch: 1.4, isBomb: false },
        hammer: { name: 'Mega Mallet', emoji: '🔨', tapPower: 2, soundPitch: 0.7, isBomb: false },
        bomb: { name: 'Juicy Bomb', emoji: '💣', tapPower: 15, soundPitch: 0.4, isBomb: true }
    };

    // Helper function to get max taps for current mode
    function getMaxTapsForCurrentMode() {
        if (gameState.activeMode === 'classic') {
            const level = gameState.classicLevel || 1;
            return 30 + (level - 1) * 10;
        }
        return 30;
    }
    const modeNames = {
        classic: 'Classic Arcade',
        timer: 'Time Attack (30s)',
        chaos: 'Chaos Mode',
        combo: 'Combo Breaker'
    };

    const modeHints = {
        classic: 'Classic: Catch & Smash!',
        chaos: 'Chaos: Watch for Rotten!',
        combo: 'Combo: Speed Bonus Active!'
    };

    // Pre-calculated crack coordinates (progressive appearance over 30 taps)
    const crackPaths = [
        "M150,120 Q160,130 155,145", // Tap 1
        "M155,145 Q140,155 135,140", // Tap 2
        "M135,140 Q120,130 125,115", // Tap 3
        "M155,145 Q170,160 185,150", // Tap 4
        "M125,115 Q110,105 115,90",  // Tap 5
        "M185,150 Q195,135 180,120", // Tap 6
        "M150,120 Q130,100 125,85",  // Tap 7
        "M135,140 Q110,155 95,145",  // Tap 8
        "M185,150 Q205,165 215,150", // Tap 9
        "M115,90 Q100,80 90,95",    // Tap 10
        "M150,120 Q165,100 180,90",  // Tap 11
        "M135,140 Q150,175 145,190", // Tap 12
        "M180,120 Q195,105 210,115", // Tap 13
        "M125,115 Q100,125 85,115",  // Tap 14
        "M155,145 Q160,180 170,200", // Tap 15
        "M185,150 Q210,140 225,160", // Tap 16
        "M115,90 Q90,70 100,50",    // Tap 17
        "M180,90 Q170,75 185,60",   // Tap 18
        "M145,190 Q130,215 110,210",// Tap 19
        "M170,200 Q190,215 205,200",// Tap 20
        "M125,85 Q115,60 130,45",   // Tap 21
        "M210,115 Q230,100 220,80", // Tap 22
        "M95,145 Q75,135 70,160",   // Tap 23
        "M215,150 Q240,165 230,185",// Tap 24
        "M145,190 Q155,220 150,240",// Tap 25
        "M110,210 Q90,225 100,240", // Tap 26
        "M205,200 Q225,220 215,235",// Tap 27
        "M85,115 Q60,110 50,130",   // Tap 28
        "M225,160 Q250,155 255,175",// Tap 29
        "M150,120 Q150,200 150,250" // Tap 30
    ];

    // Audio synthesizer using Web Audio API
    let audioCtx = null;
    function playSound(pitchMultiplier = 1.0, isSmash = false, isBombExplosion = false) {
        if (!soundEnabled) return;
        try {
            if (!audioCtx) {
                audioCtx = new (window.AudioContext || window.webkitAudioContext)();
            }
            if (audioCtx.state === 'suspended') {
                audioCtx.resume();
            }

            const now = audioCtx.currentTime;

            if (isBombExplosion) {
                const osc = audioCtx.createOscillator();
                const gain = audioCtx.createGain();
                osc.type = 'sawtooth';
                osc.frequency.setValueAtTime(100, now);
                osc.frequency.exponentialRampToValueAtTime(20, now + 0.5);

                gain.gain.setValueAtTime(0.7, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.5);

                osc.connect(gain);
                gain.connect(audioCtx.destination);
                osc.start(now);
                osc.stop(now + 0.5);
                return;
            }

            const osc = audioCtx.createOscillator();
            const gain = audioCtx.createGain();

            osc.type = isSmash ? 'triangle' : 'sine';

            if (isSmash) {
                osc.frequency.setValueAtTime(180 * pitchMultiplier, now);
                osc.frequency.exponentialRampToValueAtTime(40, now + 0.3);
                gain.gain.setValueAtTime(0.4, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.3);
                osc.start(now);
                osc.stop(now + 0.3);
            } else {
                osc.frequency.setValueAtTime(320 * pitchMultiplier, now);
                osc.frequency.exponentialRampToValueAtTime(80, now + 0.12);
                gain.gain.setValueAtTime(0.3, now);
                gain.gain.exponentialRampToValueAtTime(0.01, now + 0.12);
                osc.start(now);
                osc.stop(now + 0.12);
            }

            osc.connect(gain);
            gain.connect(audioCtx.destination);
        } catch (e) {
            // Audio context not allowed without interaction or not supported
        }
    }

    // Initialize / Refresh UI from state
    function updateUI() {
        scoreCounter.textContent = gameState.score;
        streakCounter.textContent = gameState.streak;

        const currentTaps = gameState.currentTaps;
        const maxTaps = getMaxTapsForCurrentMode();
        const progressPercent = Math.min(100, (currentTaps / maxTaps) * 100);

        tapProgressText.textContent = `${currentTaps} / ${maxTaps} Taps`;
        progressBarFill.style.width = `${progressPercent}%`;

        // Mode badge & status bar (keep multiplier visible across all modes)
        activeModeBadge.textContent = modeNames[gameState.activeMode] || 'Classic Arcade';
        modeStatusBar.classList.remove('hidden');

        const classicLevelCounter = document.getElementById('classic-level-counter');
        const classicLevelStat = document.getElementById('classic-level-stat');
        const classicLevelDisplay = document.getElementById('classic-level-display');
        const classicLevelDisplayNum = document.getElementById('classic-level-display-num');
        const classicMaxTapsDisplay = document.getElementById('classic-max-taps-display');

        if (gameState.activeMode === 'classic') {
            if (classicLevelStat) classicLevelStat.style.display = 'block';
            if (classicLevelCounter) classicLevelCounter.textContent = gameState.classicLevel || 1;
            if (classicLevelDisplay) classicLevelDisplay.classList.remove('hidden');
            if (classicLevelDisplayNum) classicLevelDisplayNum.textContent = gameState.classicLevel || 1;
            if (classicMaxTapsDisplay) classicMaxTapsDisplay.textContent = maxTaps;
        } else {
            if (classicLevelStat) classicLevelStat.style.display = 'none';
            if (classicLevelDisplay) classicLevelDisplay.classList.add('hidden');
        }

        if (gameState.activeMode === 'timer') {
            timerDisplay.classList.remove('hidden');
            modeHintDisplay.classList.add('hidden');
            timerCountdown.textContent = timeLeft;
            if (timeAttackRoundStat) timeAttackRoundStat.style.display = 'block';
            if (roundScoreCounter) roundScoreCounter.textContent = timeAttackRoundSliced;
        } else {
            timerDisplay.classList.add('hidden');
            if (gameState.activeMode !== 'classic') {
                modeHintDisplay.classList.remove('hidden');
                modeHintText.textContent = modeHints[gameState.activeMode] || modeHints.classic;
            } else {
                modeHintDisplay.classList.add('hidden');
            }
            if (timeAttackRoundStat) timeAttackRoundStat.style.display = 'none';
        }

        comboMultiplierText.textContent = `${comboMultiplier}x`;

        // Update Stage & Title proportional thresholds based on maxTaps
        const ratio = currentTaps / maxTaps;
        if (currentTaps === 0) {
            stageTitle.textContent = isRotten ? "🤢 ROTTEN MELON!" : (gameState.activeMode === 'classic' ? `Classic Level ${gameState.classicLevel || 1}` : "Whole Watermelon");
            btnText.textContent = isRotten ? "AVOID ROTTEN!" : "TAP WATERMELON!";
            watermelonWhole.classList.remove('hidden');
            watermelonPieces.classList.add('hidden');
            renderCracks(currentTaps, maxTaps);
        } else if (ratio < 0.33) {
            stageTitle.textContent = gameState.activeMode === 'classic' ? `Level ${gameState.classicLevel || 1} - Fresh` : "Fresh Watermelon";
            btnText.textContent = "KEEP TAPPING!";
            watermelonWhole.classList.remove('hidden');
            watermelonPieces.classList.add('hidden');
            renderCracks(currentTaps, maxTaps);
        } else if (ratio < 0.66) {
            stageTitle.textContent = gameState.activeMode === 'classic' ? `Level ${gameState.classicLevel || 1} - Cracking` : "Cracking Melons";
            btnText.textContent = "SMASH HARDER!";
            watermelonWhole.classList.remove('hidden');
            watermelonPieces.classList.add('hidden');
            renderCracks(currentTaps, maxTaps);
        } else if (ratio < 1.0) {
            stageTitle.textContent = gameState.activeMode === 'classic' ? `Level ${gameState.classicLevel || 1} - Almost Split!` : "Almost Split Open!";
            btnText.textContent = "FINAL STRETCH!";
            watermelonWhole.classList.remove('hidden');
            watermelonPieces.classList.add('hidden');
            renderCracks(currentTaps, maxTaps);
        } else {
            stageTitle.textContent = "Sliced Open! 🎉";
            btnText.textContent = "WATERMELON SLICED!";
            watermelonWhole.classList.add('hidden');
            watermelonPieces.classList.remove('hidden');
        }

        // Active tool styling
        toolBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.tool === gameState.activeTool);
        });

        // Mode buttons active styling
        modeBtns.forEach(btn => {
            btn.classList.toggle('active', btn.dataset.mode === gameState.activeMode);
        });

        // Rotten badge display
        rottenBadge.classList.toggle('hidden', !isRotten);

        // Sound button state
        if (soundIcon) {
            soundIcon.textContent = soundEnabled ? '🔊' : '🔇';
        }
        if (soundToggleBtn) {
            soundToggleBtn.setAttribute('aria-label', soundEnabled ? 'Mute Sound' : 'Enable Sound');
            soundToggleBtn.setAttribute('title', soundEnabled ? 'Mute Sound' : 'Enable Sound');
        }
    }

    // Render SVG crack paths proportional to maxTaps across crackPaths.length
    function renderCracks(taps, maxTaps) {
        crackLayer.innerHTML = '';
        if (taps <= 0) return;
        const numCracksToRender = Math.min(crackPaths.length, Math.ceil((taps / maxTaps) * crackPaths.length));
        for (let i = 0; i < numCracksToRender; i++) {
            const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            path.setAttribute('d', crackPaths[i]);
            path.setAttribute('class', 'crack-path');
            crackLayer.appendChild(path);
        }
    }

    // Handle Tap Action
    function handleTap(event) {
        const maxTaps = getMaxTapsForCurrentMode();
        if (gameState.currentTaps >= maxTaps || !celebrationModal.classList.contains('hidden')) return;

        // Check Rotten Melon obstacle in Chaos mode
        if (isRotten) {
            playSound(0.5, false, true);
            gameState.streak = 0;
            comboMultiplier = 1;
            gameState.score = Math.max(0, gameState.score - 3);
            showTapPopup(event, '🤢 ROTTEN! -3 pts');
            triggerShakeAnimation();
            saveGameState();
            updateUI();
            return;
        }

        const tool = tools[gameState.activeTool];
        const power = tool.tapPower;

        gameState.currentTaps = Math.min(maxTaps, gameState.currentTaps + power);
        gameState.streak += 1;

        const isWinningTap = gameState.currentTaps >= maxTaps;

        if (tool.isBomb) {
            playSound(tool.soundPitch, isWinningTap, true);
            triggerBombAnimation();
        } else {
            playSound(tool.soundPitch, isWinningTap, false);
            triggerShakeAnimation();
        }

        const pointsGained = power * comboMultiplier;
        showTapPopup(event, `+${pointsGained} ${tool.emoji} ${comboMultiplier > 1 ? `(${comboMultiplier}x)` : ''}`);

        if (isWinningTap) {
            gameState.score += (1 * comboMultiplier);
            comboMultiplier += 1;

            if (gameState.activeMode === 'timer') {
                timeAttackRoundSliced += 1;
                timeLeft += 3;
                timerCountdown.textContent = timeLeft;
                if (roundScoreCounter) roundScoreCounter.textContent = timeAttackRoundSliced;
                showTapPopup(event, '+3s Time Bonus! ⏱️');
            }

            triggerSliceAnimation();
            setTimeout(() => {
                showCelebrationModal(false);
            }, 500);
        }

        saveGameState();
        updateUI();
    }

    // Shared Timer Interval Starter for Time Attack
    function startTimerInterval() {
        if (timerInterval) return;
        timerInterval = setInterval(() => {
            timeLeft = Math.max(0, timeLeft - 1);
            timerCountdown.textContent = timeLeft;
            if (timeLeft <= 0) {
                stopTimerMode();
                comboMultiplier = 1;
                saveGameState();
                updateUI();
                showTapPopup(null, '⏱️ Time’s Up!');
                showCelebrationModal(true);
            }
        }, 1000);
    }

    function stopTimerMode() {
        if (timerInterval) {
            clearInterval(timerInterval);
            timerInterval = null;
        }
    }

    // Chaos Mode Rotten Melon spawner
    function scheduleRottenCheck() {
        if (rottenTimeout) {
            clearTimeout(rottenTimeout);
            rottenTimeout = null;
        }

        if (gameState.activeMode === 'chaos') {
            const nextCheckTime = 4000 + Math.random() * 5000;
            rottenTimeout = setTimeout(() => {
                if (gameState.activeMode !== 'chaos') return;
                const maxTaps = getMaxTapsForCurrentMode();
                if (gameState.currentTaps < maxTaps && celebrationModal.classList.contains('hidden')) {
                    isRotten = true;
                    updateUI();

                    // Rotten active for 2.5 seconds
                    rottenTimeout = setTimeout(() => {
                        if (gameState.activeMode !== 'chaos') return;
                        isRotten = false;
                        updateUI();
                        scheduleRottenCheck();
                    }, 2500);
                } else {
                    scheduleRottenCheck();
                }
            }, nextCheckTime);
        }
    }

    // Trigger bomb explosion animation and shockwave / fire sparks on inner melon element
    function triggerBombAnimation() {
        watermelonWhole.classList.remove('blowing');
        void watermelonWhole.offsetWidth;
        watermelonWhole.classList.add('blowing');
        if (bombTimeout) clearTimeout(bombTimeout);
        bombTimeout = setTimeout(() => {
            watermelonWhole.classList.remove('blowing');
        }, 600);

        const flash = document.createElement('div');
        flash.className = 'explosion-flash';
        watermelonWrapper.appendChild(flash);
        setTimeout(() => {
            flash.remove();
        }, 500);

        for (let i = 0; i < 12; i++) {
            const spark = document.createElement('div');
            spark.className = 'fire-spark';
            spark.textContent = ['🔥', '💥', '✨', '⚡'][Math.floor(Math.random() * 4)];

            const angle = (i / 12) * 360 + (Math.random() * 30);
            const dist = 45 + Math.random() * 55;
            const rad = (angle * Math.PI) / 180;
            const dx = Math.cos(rad) * dist;
            const dy = Math.sin(rad) * dist;

            spark.style.left = '50%';
            spark.style.top = '50%';
            spark.style.setProperty('--dx', `${dx}px`);
            spark.style.setProperty('--dy', `${dy}px`);

            watermelonWrapper.appendChild(spark);
            setTimeout(() => {
                spark.remove();
            }, 600);
        }
    }

    // Trigger dramatic slice animation and juice particle burst
    function triggerSliceAnimation() {
        const slashLine = document.getElementById('slash-line');
        if (slashLine) {
            slashLine.classList.remove('slashing');
            void slashLine.offsetWidth;
            slashLine.classList.add('slashing');
        }

        for (let i = 0; i < 16; i++) {
            const particle = document.createElement('div');
            particle.className = 'juice-particle';

            const angle = (i / 16) * 360 + (Math.random() * 20 - 10);
            const distance = 45 + Math.random() * 70;
            const rad = (angle * Math.PI) / 180;
            const endX = Math.cos(rad) * distance;
            const endY = Math.sin(rad) * distance;

            particle.style.left = '50%';
            particle.style.top = '50%';
            particle.style.setProperty('--end-x', `${endX}px`);
            particle.style.setProperty('--end-y', `${endY}px`);

            watermelonWrapper.appendChild(particle);

            setTimeout(() => {
                particle.remove();
            }, 700);
        }
    }

    // Shake animation trigger on inner #watermelon-whole so wrapper movement is never disrupted
    function triggerShakeAnimation() {
        watermelonWhole.classList.remove('shaking');
        void watermelonWhole.offsetWidth;
        watermelonWhole.classList.add('shaking');
        if (shakeTimeout) clearTimeout(shakeTimeout);
        shakeTimeout = setTimeout(() => {
            watermelonWhole.classList.remove('shaking');
        }, 360);
    }

    // Floating score / damage popup at click/tap coordinates
    function showTapPopup(event, text) {
        const popup = document.createElement('div');
        popup.className = 'tap-popup';
        popup.textContent = text;

        const stageRect = popupContainer.getBoundingClientRect();
        let x = stageRect.width / 2 + (Math.random() * 80 - 40);
        let y = stageRect.height / 2 + (Math.random() * 60 - 30);

        if (event && event.clientX) {
            x = event.clientX - stageRect.left;
            y = event.clientY - stageRect.top;
        }

        popup.style.left = `${x}px`;
        popup.style.top = `${y}px`;

        popupContainer.appendChild(popup);
        setTimeout(() => {
            popup.remove();
        }, 600);
    }

    // Celebration modal display
    function showCelebrationModal(isTimeUp = false) {
        if (isTimeUp) {
            modalBadge.textContent = '⏱️ TIME’S UP! ⏱️';
            modalTitle.textContent = 'Time Attack Complete!';
            modalSubtitle.textContent = `You sliced ${timeAttackRoundSliced} watermelon${timeAttackRoundSliced === 1 ? '' : 's'} in this 30s round!`;

            // Check if New Record
            const isNewRecord = timeAttackRoundSliced > 0 && timeAttackRoundSliced > timeAttackBest;
            if (isNewRecord) {
                saveTimeAttackBest(timeAttackRoundSliced);
                if (newRecordBadge) newRecordBadge.classList.remove('hidden');
            } else {
                if (newRecordBadge) newRecordBadge.classList.add('hidden');
            }

            if (modalStatsContainer) {
                modalStatsContainer.innerHTML = `
                    <div class="modal-stat">
                        <span>Round Sliced</span>
                        <strong>${timeAttackRoundSliced}</strong>
                    </div>
                    <div class="modal-stat">
                        <span>Best Result</span>
                        <strong>${timeAttackBest}</strong>
                    </div>
                `;
            }
        } else {
            if (newRecordBadge) newRecordBadge.classList.add('hidden');
            modalBadge.textContent = '🎉 SPLASH! 🎉';
            modalTitle.textContent = 'Watermelon Sliced Open!';
            if (gameState.activeMode === 'timer') {
                modalSubtitle.textContent = `Active Time Attack Round: ${timeAttackRoundSliced} sliced so far!`;
            } else {
                modalSubtitle.textContent = 'Juicy perfection! You successfully cracked open the watermelon!';
            }

            if (modalStatsContainer) {
                if (gameState.activeMode === 'timer') {
                    modalStatsContainer.innerHTML = `
                        <div class="modal-stat">
                            <span>Round Sliced</span>
                            <strong>${timeAttackRoundSliced}</strong>
                        </div>
                        <div class="modal-stat">
                            <span>Best Result</span>
                            <strong>${timeAttackBest}</strong>
                        </div>
                    `;
                } else {
                    modalStatsContainer.innerHTML = `
                        <div class="modal-stat">
                            <span>Total Slices</span>
                            <strong id="modal-score">${gameState.score}</strong>
                        </div>
                        <div class="modal-stat">
                            <span>Tool Used</span>
                            <strong id="modal-tool">${tools[gameState.activeTool].name}</strong>
                        </div>
                    `;
                }
            }
        }

        celebrationModalToggle(true);
    }

    function celebrationModalToggle(show) {
        celebrationModal.classList.toggle('hidden', !show);
    }

    // Clear active combo/rotten timeouts
    function clearActiveTimers() {
        if (comboTimer) {
            clearTimeout(comboTimer);
            comboTimer = null;
        }
        if (rottenTimeout) {
            clearTimeout(rottenTimeout);
            rottenTimeout = null;
        }
    }

    // Reset game
    function resetGame() {
        stopTimerMode();
        clearActiveTimers();
        gameState.currentTaps = 0;
        gameState.streak = 0;
        comboMultiplier = 1;
        isRotten = false;

        if (gameState.activeMode === 'timer') {
            timeAttackRoundSliced = 0;
            if (roundScoreCounter) roundScoreCounter.textContent = timeAttackRoundSliced;
            startTimerMode();
        } else if (gameState.activeMode === 'chaos') {
            scheduleRottenCheck();
        }

        saveGameState();
        updateUI();
        celebrationModalToggle(false);
    }

    // Instant Slice Action
    function instantSlice() {
        const maxTaps = getMaxTapsForCurrentMode();
        if (gameState.currentTaps >= maxTaps || !celebrationModal.classList.contains('hidden')) return;
        gameState.currentTaps = maxTaps;
        gameState.score += (1 * comboMultiplier);
        comboMultiplier += 1;
        gameState.streak += 5;

        if (gameState.activeMode === 'timer') {
            timeAttackRoundSliced += 1;
            if (roundScoreCounter) roundScoreCounter.textContent = timeAttackRoundSliced;
            timeLeft += 3;
            timerCountdown.textContent = timeLeft;
        }

        playSound(1.2, true);
        triggerSliceAnimation();
        saveGameState();
        updateUI();
        setTimeout(() => {
            showCelebrationModal(false);
        }, 500);
    }

    // Event Listeners
    watermelonWrapper.addEventListener('click', (e) => {
        handleTap(e);
    });

    tapActionBtn.addEventListener('click', () => {
        const rect = watermelonWrapper.getBoundingClientRect();
        const fakeEvent = {
            clientX: rect.left + rect.width / 2,
            clientY: rect.top + rect.height / 2
        };
        handleTap(fakeEvent);
    });

    toolBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const toolName = btn.dataset.tool;
            if (tools[toolName]) {
                gameState.activeTool = toolName;
                saveGameState();
                updateUI();
            }
        });
    });

    modeBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const modeName = btn.dataset.mode;
            gameState.activeMode = modeName;
            
            // Clamp or reset currentTaps cleanly when switching modes (e.g. if currentTaps >= newMaxTaps)
            const newMaxTaps = getMaxTapsForCurrentMode();
            if (gameState.currentTaps >= newMaxTaps) {
                gameState.currentTaps = 0;
            }

            comboMultiplier = 1;
            isRotten = false;
            stopTimerMode();
            clearActiveTimers();

            if (modeName === 'timer') {
                timeAttackRoundSliced = 0;
                if (roundScoreCounter) roundScoreCounter.textContent = timeAttackRoundSliced;
                startTimerMode();
            } else if (modeName === 'chaos') {
                scheduleRottenCheck();
            }

            celebrationModalToggle(false);
            saveGameState();
            updateUI();
        });
    });

    resetBtn.addEventListener('click', () => {
        resetGame();
    });

    autoSliceBtn.addEventListener('click', () => {
        instantSlice();
    });

    soundToggleBtn.addEventListener('click', () => {
        soundEnabled = !soundEnabled;
        saveSoundPreference();
        updateUI();
        if (soundEnabled) {
            playSound(1.0, false, false);
        }
    });

    nextMelonBtn.addEventListener('click', () => {
        clearActiveTimers();

        if (gameState.activeMode === 'classic') {
            gameState.classicSlices = (gameState.classicSlices || 0) + 1;
            gameState.classicLevel = Math.floor(gameState.classicSlices / 3) + 1;
        }

        gameState.currentTaps = 0;
        isRotten = false;

        if (gameState.activeMode === 'timer' && timeLeft <= 0) {
            timeAttackRoundSliced = 0;
            if (roundScoreCounter) roundScoreCounter.textContent = timeAttackRoundSliced;
            comboMultiplier = 1;
            startTimerMode();
        } else if (gameState.activeMode === 'timer') {
            // Mid-round "Fresh Melon Ready!" click continuing active round without resetting round counter or timer
            startTimerInterval();
        } else if (gameState.activeMode === 'chaos') {
            scheduleRottenCheck();
        }

        saveGameState();
        updateUI();
        celebrationModalToggle(false);
    });

    // Initial mode startup
    if (gameState.activeMode === 'timer') {
        startTimerMode();
    } else if (gameState.activeMode === 'chaos') {
        scheduleRottenCheck();
    }

    // Smooth JavaScript Movement & 4-Edge Bouncing across all modes
    let melonX = 0;
    let melonY = 0;
    let velX = 210;
    let velY = 165;
    let positionInitialized = false;
    let lastFrameTime = null;

    function animateMelon(timestamp) {
        const dt = lastFrameTime ? Math.min(0.05, (timestamp - lastFrameTime) / 1000) : 0.016;
        lastFrameTime = timestamp;

        const maxX = Math.max(0, watermelonContainer.clientWidth - watermelonWrapper.offsetWidth);
        const maxY = Math.max(0, watermelonContainer.clientHeight - watermelonWrapper.offsetHeight);

        if (!positionInitialized && (maxX > 0 || maxY > 0)) {
            melonX = maxX / 2;
            melonY = maxY / 2;
            positionInitialized = true;
        }

        const maxTaps = getMaxTapsForCurrentMode();
        const isActivePlay = gameState.currentTaps < maxTaps && celebrationModal.classList.contains('hidden');

        if (isActivePlay) {
            let speedMultiplier = 1.0;
            if (gameState.activeMode === 'combo') {
                speedMultiplier = 1.15;
            } else if (gameState.activeMode === 'timer') {
                speedMultiplier = 1.45;
            } else if (gameState.activeMode === 'chaos') {
                speedMultiplier = 1.65;
            }

            melonX += velX * speedMultiplier * dt;
            melonY += velY * speedMultiplier * dt;

            if (melonX >= maxX) {
                melonX = maxX;
                velX = -Math.abs(velX);
            } else if (melonX <= 0) {
                melonX = 0;
                velX = Math.abs(velX);
            }

            if (melonY >= maxY) {
                melonY = maxY;
                velY = -Math.abs(velY);
            } else if (melonY <= 0) {
                melonY = 0;
                velY = Math.abs(velY);
            }
        } else {
            melonX = Math.min(Math.max(0, melonX), maxX);
            melonY = Math.min(Math.max(0, melonY), maxY);
        }

        watermelonWrapper.style.transform = `translate3d(${melonX}px, ${melonY}px, 0)`;
        requestAnimationFrame(animateMelon);
    }
    requestAnimationFrame(animateMelon);

    // Initial render
    updateUI();
});
