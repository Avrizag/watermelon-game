/* ==========================================
   MelonMash! - Interactive Game Logic
   Requirements:
   1. Display watermelon graphic on main screen.
   2. When user taps watermelon, it shakes slightly and shows progressive cracks.
   3. After 30 taps, the watermelon cuts open into pieces.
   4. Clean and cool frontend design.
   ========================================== */

document.addEventListener('DOMContentLoaded', () => {
    // Game State
    const MAX_TAPS = 30;
    let currentTaps = 0;
    let slicesUnlocked = 0;
    let currentStreak = 0;
    let selectedTool = 'fist';
    let isSliced = false;

    // DOM Elements
    const watermelonWrapper = document.getElementById('watermelon-wrapper');
    const watermelonWhole = document.getElementById('watermelon-whole');
    const watermelonPieces = document.getElementById('watermelon-pieces');
    const crackLayer = document.getElementById('crack-layer');
    const tapActionBtn = document.getElementById('tap-action-btn');
    const btnText = document.getElementById('btn-text');
    const progressBarFill = document.getElementById('progress-bar-fill');
    const tapProgressText = document.getElementById('tap-progress-text');
    const scoreCounter = document.getElementById('score-counter');
    const streakCounter = document.getElementById('streak-counter');
    const stageTitle = document.getElementById('stage-title');
    const popupContainer = document.getElementById('popup-container');
    const toolBtns = document.querySelectorAll('.tool-btn');
    const resetBtn = document.getElementById('reset-btn');
    const autoSliceBtn = document.getElementById('auto-slice-btn');
    const celebrationModal = document.getElementById('celebration-modal');
    const nextMelonBtn = document.getElementById('next-melon-btn');
    const modalScore = document.getElementById('modal-score');
    const modalTool = document.getElementById('modal-tool');

    // Crack paths configuration mapped across tap milestones (up to 30 taps)
    // Each crack has path coordinates inside the 300x300 SVG viewbox
    const crackPaths = [
        // Early minor cracks (taps 1 - 9)
        "M150,110 Q145,130 155,145",
        "M150,90 Q130,100 120,110",
        "M150,160 Q165,180 160,195",
        "M120,110 Q105,125 95,120",
        "M180,110 Q195,120 205,115",
        "M150,90 Q165,80 175,70",
        "M150,160 Q135,175 125,185",
        "M110,140 Q95,150 85,160",
        "M190,140 Q205,145 215,135",
        // Medium expanding cracks (taps 10 - 19)
        "M155,145 Q170,155 185,160",
        "M120,110 Q100,95 85,85",
        "M180,110 Q200,95 215,80",
        "M150,45 Q140,70 145,90",
        "M150,230 Q160,200 155,170",
        "M95,120 Q75,125 60,120",
        "M205,115 Q225,120 240,115",
        "M125,185 Q105,195 90,210",
        "M175,70 Q190,55 200,45",
        "M85,160 Q70,180 55,190",
        // Heavy fracturing cracks (taps 20 - 29)
        "M215,135 Q235,140 250,150",
        "M145,90 Q120,70 100,50",
        "M155,170 Q180,190 200,210",
        "M60,120 Q40,115 25,100",
        "M240,115 Q260,120 275,135",
        "M90,210 Q75,235 60,250",
        "M200,45 Q215,30 230,20",
        "M150,265 Q145,230 150,195",
        "M150,45 Q155,80 150,110",
        "M150,150 Q150,160 150,170"
    ];

    // Tool text mappings for floating effects & modals
    const toolDetails = {
        fist: { name: 'Power Fist', emoji: '👊', soundText: 'SMASH! 💥' },
        cleaver: { name: 'Chef Cleaver', emoji: '🔪', soundText: 'CHOP! ⚔️' },
        hammer: { name: 'Mega Mallet', emoji: '🔨', soundText: 'BANG! ⚡' }
    };

    // Initialize UI
    function updateUI() {
        const percent = (currentTaps / MAX_TAPS) * 100;
        progressBarFill.style.width = `${Math.min(percent, 100)}%`;
        tapProgressText.textContent = `${currentTaps} / ${MAX_TAPS} Taps`;
        scoreCounter.textContent = slicesUnlocked;
        streakCounter.textContent = currentStreak;

        if (currentTaps === 0) {
            stageTitle.textContent = "Whole Watermelon";
        } else if (currentTaps < 10) {
            stageTitle.textContent = "Fresh Melon (Starting Cracks)";
        } else if (currentTaps < 20) {
            stageTitle.textContent = "Fracturing Melon (Deep Cracks)";
        } else if (currentTaps < 30) {
            stageTitle.textContent = "⚠️ About to Burst Open!";
        } else {
            stageTitle.textContent = "🍉 Sliced Open!";
        }

        if (isSliced) {
            btnText.textContent = "MELON SLICED OPEN!";
            tapActionBtn.style.opacity = "0.7";
        } else {
            btnText.textContent = `TAP WATERMELON! (${MAX_TAPS - currentTaps} left)`;
            tapActionBtn.style.opacity = "1";
        }
    }

    // Handle Tap / Action event
    function handleWatermelonTap(event) {
        if (isSliced) return;

        currentTaps++;
        currentStreak++;

        // Trigger Shake animation
        triggerShake();

        // Add progressive crack corresponding to tap count
        addCrack(currentTaps - 1);

        // Show floating damage text / emoji popup
        showTapPopup(event);

        // Check if we hit 30 taps requirement!
        if (currentTaps >= MAX_TAPS) {
            sliceWatermelon();
        }

        updateUI();
    }

    // Trigger visual shake effect
    function triggerShake() {
        watermelonWhole.classList.remove('shaking');
        // Force reflow
        void watermelonWhole.offsetWidth;
        watermelonWhole.classList.add('shaking');

        setTimeout(() => {
            watermelonWhole.classList.remove('shaking');
        }, 350);
    }

    // Add progressive crack SVG path
    function addCrack(index) {
        if (index >= crackPaths.length) return;
        const pathData = crackPaths[index];
        const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
        pathEl.setAttribute('d', pathData);
        pathEl.setAttribute('class', 'crack-path');
        crackLayer.appendChild(pathEl);
    }

    // Floating text popup on tap coordinate
    function showTapPopup(event) {
        const popup = document.createElement('div');
        popup.className = 'tap-popup';
        
        const tool = toolDetails[selectedTool];
        const randomMsg = [tool.soundText, `+1 Tap 🍉`, `Juicy! ✨`, `${tool.emoji} Nice!`][Math.floor(Math.random() * 4)];
        popup.textContent = randomMsg;

        // Position popup near tap or center of stage
        const rect = watermelonWrapper.getBoundingClientRect();
        let x = rect.width / 2 + (Math.random() * 60 - 30);
        let y = rect.height / 2 + (Math.random() * 60 - 30);

        if (event && event.clientX) {
            const stageRect = popupContainer.getBoundingClientRect();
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

    // Cut open watermelon into pieces (30th tap reached)
    function sliceWatermelon() {
        isSliced = true;
        slicesUnlocked++;

        // Hide whole watermelon, show cut pieces
        watermelonWhole.classList.add('hidden');
        watermelonPieces.classList.remove('hidden');

        // Update modal details
        modalScore.textContent = slicesUnlocked;
        modalTool.textContent = toolDetails[selectedTool].name;

        // Show celebration modal after a short delay for slice animation to play
        setTimeout(() => {
            celebrationModal.classList.remove('hidden');
        }, 400);
    }

    // Reset game to fresh whole watermelon
    function resetGame() {
        currentTaps = 0;
        currentStreak = 0;
        isSliced = false;
        crackLayer.innerHTML = '';
        watermelonPieces.classList.add('hidden');
        watermelonWhole.classList.remove('hidden');
        celebrationModal.classList.add('hidden');
        updateUI();
    }

    // Instant cut cheat button
    function instantSlice() {
        if (isSliced) return;
        currentTaps = MAX_TAPS;
        // Fill all cracks
        crackLayer.innerHTML = '';
        crackPaths.forEach(path => {
            const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
            pathEl.setAttribute('d', path);
            pathEl.setAttribute('class', 'crack-path');
            crackLayer.appendChild(pathEl);
        });
        updateUI();
        sliceWatermelon();
    }

    // Event Listeners
    watermelonWrapper.addEventListener('click', handleWatermelonTap);
    tapActionBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        handleWatermelonTap(e);
    });

    resetBtn.addEventListener('click', resetGame);
    autoSliceBtn.addEventListener('click', instantSlice);
    nextMelonBtn.addEventListener('click', resetGame);

    // Tool selector logic
    toolBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            toolBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');
            selectedTool = btn.getAttribute('data-tool');
        });
    });

    // Initial render
    updateUI();
});
