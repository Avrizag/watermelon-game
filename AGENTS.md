# AGENTS.md - Developer Guide for MelonMash!

Welcome to **MelonMash!** (`Avrizag/watermelon-game`), an interactive browser-based watermelon tapping, cutting, and arcade game built with clean HTML5, CSS3, and vanilla JavaScript.

## 1. Project Overview

MelonMash! offers multiple engaging game modes (Classic Arcade, Time Attack, Chaos Mode, and Combo Breaker), interactive tools (Power Fist, Chef Cleaver, Mega Mallet, and Juicy Bomb), progressive crack visuals, realistic bouncing physics, particle bursts, and Web Audio sound effects with sound toggle persistence.

## 2. File Responsibilities

- **`index.html`**: The single-page application structure. Contains the header, game mode selector card, mode status bar (timer and combo multiplier), progress bar card, interactive watermelon stage (`#watermelon-container`, `#watermelon-wrapper`, `#watermelon-whole`, `#watermelon-pieces`, `#slash-line`), control cards for tools and actions, sound toggle button (`#sound-toggle-btn`), and celebration modal (`#celebration-modal`).
- **`style.css`**: Modern stylesheet using custom CSS variables (`:root`), responsive flexbox/grid layouts, floating background decorations, shake and explosion keyframe animations, progressive crack styles, slice shard flyouts, and button states.
- **`script.js`**: Game controller handling user input events, Web Audio API sound synthesizer (`playSound`), game mode timers (`Time Attack`), obstacle spawning (`Chaos Mode` rotten melons), local storage persistence for game state and sound preferences (`localStorage`), and requestAnimationFrame bouncing physics loop (`animateMelon`).
- **`README.md`**: User-facing project description and quick start instructions.

## 3. Game Modes & Tools

- **Game Modes**:
  - `classic`: Standard progressive level-based cracking gameplay starting at Level 1 (30 taps), scaling up 10 taps per level (`maxTaps = 30 + (classicLevel - 1) * 10`) every 3 sliced watermelons. Other modes (`timer`, `chaos`, `combo`) remain fixed at 30 taps without leveling.
  - `timer`: 30-second Ticking Timer mode where successful slices add +3s bonus time.
  - `chaos`: Obstacle mode where rotten melons (`#rotten-badge`) appear periodically; tapping them deducts points and resets the streak.
  - `combo`: Speed bonus mode with a multiplier that grows with consecutive quick slices.
- **Tools**:
  - Power Fist (1 tap power)
  - Chef Cleaver (1 tap power, high pitch)
  - Mega Mallet (2 tap power, deep pitch)
  - Juicy Bomb (15 tap power, explosion shockwave and fire sparks)

## 4. State & `localStorage` Persistence

- **Game State (`melonmash_game_state_v2`)**: Stores score, streak, current taps, active tool, active mode, combo multiplier, classicLevel, and classicSlices as a JSON object in `localStorage`.
- **Sound Preference (`melonmash_sound_enabled`)**: Stores a boolean (`true`/`false`) representing whether sound effects are enabled. Defaults to `true` (sound on) if not set. Restores button visual state (`🔊`/`🔇`) and mutes or enables Web Audio synthesis instantly on page load.
- **Time Attack Best Result (`melonmash_time_attack_best`)**: Stores the highest number of watermelons successfully sliced within a single 30-second Time Attack round as an integer in `localStorage`.

## 5. Important Technical Conventions & Gotchas

- **Movement vs. Inner Animations**: Keep bounding movement CSS transforms (`translate3d(x, y, 0)` applied to `#watermelon-wrapper`) strictly separate from inner hit/shake animations (applied to `#watermelon-whole` or `#watermelon-pieces`). Never apply animations that override or conflict with wrapper coordinate translation.
- **Timer & Mode Reset Cleanup**: Always clear active intervals and timeouts (`stopTimerMode()`, `clearActiveTimers()`, `clearTimeout()`) when resetting the game, switching game modes, or opening/closing modals to prevent stale asynchronous timer callbacks.
- **CSS Cleanliness**: Avoid duplicate CSS rules, keyframes, or selectors across `style.css`. Ensure every opening `<div>` has its matching closing `</div>` in `index.html`.
- **Audio Context**: Web Audio API requires user interaction to resume audio context state. The `playSound` helper safely guards against suspended audio contexts and respects `soundEnabled`.
