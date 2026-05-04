# Consumables Card Game - Consumables Bundle Puzzle

A trading card CLI game that turns consumables bundle compliance rules into an interactive experience. Given patient information and selected consumable components, players determine which items can be combined in the same bundle and which are mutually exclusive. The rule engine validates selections, LLM generates compliance explanations and extended scenario questions, with progressive scoring levels.

## Project Background

With the centralized volume-based procurement of medical consumables and the reform of medical insurance payment methods, healthcare institutions face increasingly strict compliance management requirements for consumables usage. In clinical work, medical staff need to accurately memorize and understand various combination rules, mutual exclusion relationships, and dosage limits for different consumables, which presents real challenges in daily practice.

This project transforms consumables bundle compliance rules into a trading card CLI game, using a gamified approach to help medical staff learn and master consumables combination rules, making枯燥的合规培训 more interactive and engaging.

## Features

- **Card Game Mechanics**: Trading card CLI with Fisher-Yates shuffle, draw, and play
- **Rule Engine**: Forward-chaining inference engine validating consumables combination compliance (allowed combinations, mutual exclusion detection, dosage limit detection, medical insurance indication checking)
- **Game Modes**: Tutorial mode (3 levels), Level mode (10 levels), Free battle
- **AI Opponent**: Simple rule-based AI, automatically selects valid cards based on patient context
- **LLM Explanation Generation**: Calls Claude API for natural language compliance explanations with graceful degradation
- **Leaderboard**: Local JSON storage, top 10 ranking
- **Game Replay**: Records card play sequence, supports review and teaching
- **WeCom Push**: Optional configuration, pushes notifications when completing levels or breaking high scores
- **Game Statistics**: Current session win rate, average score, time statistics

## How to Play

### Game Objective

In each round, players select appropriate consumables combinations based on patient information to score higher while complying with bundle rules.

### Interface Example

```
╔════════════════════════════════════════════════════════════════════════╗
║                  Consumables Card Game - Round 3                      ║
╠════════════════════════════════════════════════════════════════════════╣
║ Patient Information                                                     ║
║ ------------------------------------------------------------------------║
║ Diagnosis: Acute anterior MI (I21.900)                                 ║
║ Procedure: PCI                                                         ║
║ Department: Cardiology    Age: 58    Gender: Male                       ║
║ Background: Emergency green channel admission, urgent interventional    ║
║             surgery required                                           ║
╠════════════════════════════════════════════════════════════════════════╣
║ Your Hand (7 cards)                                                     ║
║ ------------------------------------------------------------------------║
║ [C001] Coronary Stent       [C002] Rapamycin Eluting Stent  [C007] IV   ║
║ [C008] Syringe             [C015] Balloon Catheter       [C016] Temp   ║
║ [C017] Pigtail Catheter                                            ⏱ 45s ║
╠════════════════════════════════════════════════════════════════════════╣
║ Score: Human 85 vs AI 72   |   Round: 3 / 10                          ║
╚════════════════════════════════════════════════════════════════════════╝
```

### Controls

1. **Select Cards**: Enter card numbers (e.g., `1,3,5`)
2. **Confirm Play**: Press Enter after selection
3. **View Rules**: Enter `R` to view complete rules for current level
4. **Forfeit Round**: Enter `0` to skip current round

### Scoring Rules

| Action | Score |
|--------|-------|
| Correct bundle composition (per card) | +5 |
| Correct mutual exclusion identification | +10 |
| Correct dosage limit detection | +8 |
| Time bonus (remaining time > 30s) | +5 |
| Round failure (non-compliant combination) | -5 |

## Rules

### Allowed Combination Rules

Consumables within a bundle must meet the following conditions to form valid combinations:

| Bundle Name | Included Consumables | Min Qty | Max Qty |
|-------------|---------------------|---------|---------|
| PCI Interventional Bundle | Coronary Stent, Balloon Catheter, Pigtail Catheter | 2 | 5 |
| Hip Replacement Bundle | Hip Prosthesis, Orthopedic Locking Plate, Skin Stapler, Syringe | 3 | 8 |
| Knee Replacement Bundle | Knee Prosthesis, Orthopedic Locking Plate, Skin Stapler, Syringe | 3 | 8 |
| General Anesthesia Bundle | Endotracheal Tube, Anesthesia Kit, Anesthesia Gas Module, IV Set, Syringe | 3 | 10 |
| Hemodialysis Bundle | Hemodialyzer, Blood Transfusion Set, IV Set, Syringe | 2 | 6 |

### Mutual Exclusion Rules

The following consumables combinations **cannot be used simultaneously** on the same patient:

| Exclusion Group | Excluded Consumables | Reason |
|-----------------|---------------------|--------|
| Stent Exclusion | Plain Stent + Drug-Eluting Stent | Same product type cannot be reused |
| Joint Prosthesis Exclusion | Hip Prosthesis + Knee Prosthesis | Two types for different joints |
| Dialyzer Exclusion | Hemodialyzer + Hemofilter | Two treatment modes are mutually exclusive |
| Anesthesia Kit Exclusion | Anesthesia Kit + Endotracheal Tube (General Anesthesia) | Different anesthesia methods, consumables cannot be mixed |
| Cardiac Patch Exclusion | Cardiac Surgical Patch + Hemostatic Gauze | Patch is the preferred hemostatic material |

### Dosage Limits

Some consumables have maximum single-use quantity limits:

| Consumable | Max Single Dose | Unit | Description |
|------------|-----------------|------|-------------|
| Disposable IV Set | 5 | sets | Single infusion not exceeding 5 sets |
| Disposable Syringe | 10 | sets | Avoid subcutaneous induration from over-injection |
| Endotracheal Tube | 2 | tubes | Re-intubation requires strict evaluation |
| Titanium Clip | 20 | clips | Excessive use may affect tissue healing |
| Hemostatic Gauze | 5 | sheets | Excessive use may cause foreign body reaction |

## Game Modes

### Tutorial Mode

3 tutorial levels, introducing progressively:
- **Level 1**: Combination only (introducing basic card play)
- **Level 2**: Mutual exclusion detection (introducing exclusion card identification)
- **Level 3**: Dosage limits (introducing dosage thresholds)

Each tutorial level provides LLM-generated rule explanations.

### Level Mode

10 official levels covering different departments:

| Level | Name | Difficulty | Department |
|-------|------|------------|------------|
| 1 | Cardiology PCI Interventional | Easy | Cardiology |
| 2 | Orthopedic Hip Replacement | Easy | Orthopedics |
| 3 | Orthopedic Knee Replacement | Medium | Orthopedics |
| 4 | Anesthesia General Anesthesia | Medium | Anesthesiology |
| 5 | Nephrology Hemodialysis | Medium | Nephrology |
| 6 | ICU Critical Patient Comprehensive | Hard | ICU |
| 7 | General Surgery Laparoscopic Surgery | Hard | General Surgery |
| 8 | Ophthalmology Cataract Surgery | Medium | Ophthalmology |
| 9 | Cardiac Surgery Heart Surgery | Hard | Cardiac Surgery |
| 10 | Emergency Comprehensive Rescue | Extreme | Emergency |

### Challenge Mode

Battle against AI opponent, score higher within specified rounds.

## Configuration Guide

### Environment Configuration

Create a `.env` file in the project root:

```bash
# Anthropic API Key (LLM explanation generation, optional)
ANTHROPIC_API_KEY=your_api_key_here

# WeCom Robot Webhook (optional, no push if not configured)
WECOM_WEBHOOK_URL=your_webhook_url_here
```

### LLM Feature Description

When `ANTHROPIC_API_KEY` is configured, the following LLM features are available:
- **Compliance Explanation Generation**: Natural language explanations for non-compliant combinations
- **Rule Details**: Generate illustrated rule explanations
- **Extended Scenarios**: AI generates more practice scenarios

If API key is not configured, the system uses preset default explanation text.

### WeCom Push Description

After configuring `WECOM_WEBHOOK_URL`, notifications are automatically pushed in the following cases:
- When completing a level
- When breaking personal high score
- When refreshing leaderboard records

Push message example:
```
🏆 Consumables Card Game
✅ Congratulations on completing "Level 3: Orthopedic Knee Replacement"!
📊 This level score: 85 | ⏱ Time: 2m 30s
🏅 Stars earned: ★★★☆☆

🌟 Current overall ranking: #5
```

## Technical Architecture

```
consumables-card-game/
├── src/
│   ├── types/              # Type definitions
│   │   ├── consumable.ts   # Consumable type definitions
│   │   ├── patient.ts      # Patient context types
│   │   ├── game-config.ts  # Game configuration types
│   │   └── replay.ts       # Replay data structures
│   ├── engine/             # Rule engine layer
│   │   ├── rule-engine.ts  # Forward-chaining inference engine
│   │   └── package-validator.ts  # Validation result wrapper
│   ├── game/               # Game logic layer
│   │   ├── card.ts         # Card data structures
│   │   ├── card-deck.ts    # Deck management (Fisher-Yates shuffle)
│   │   ├── card-hand.ts    # Hand management
│   │   ├── turn-manager.ts # Turn state machine
│   │   ├── player.ts       # Player state management
│   │   ├── ai-opponent.ts  # AI opponent logic
│   │   ├── score-calculator.ts  # Score calculation
│   │   ├── leaderboard.ts  # Leaderboard
│   │   ├── level-manager.ts    # Level management
│   │   ├── replay-recorder.ts  # Replay recording
│   │   └── tutorial-levels.ts  # Tutorial mode configuration
│   ├── cli/                # Interface layer
│   │   ├── card-renderer.ts    # ASCII card rendering
│   │   ├── game-ui.ts          # Main game loop
│   │   ├── rule-info-view.ts    # Rule details view
│   │   └── stats-panel.ts      # Statistics panel
│   ├── llm/                # LLM integration layer
│   │   └── explanation-generator.ts  # Explanation generator
│   └── integrations/       # Integration layer
│       └── wecom-robot.ts  # WeCom robot
├── data/                   # Game data
│   ├── consumables.json    # Consumables data (30 items)
│   ├── package-rules.json  # Bundle rules
│   ├── patients.json       # Patient backgrounds (15 items)
│   ├── levels.json         # Level configurations (10 levels)
│   └── leaderboard.json    # Leaderboard data
└── bin/
    └── run.cjs             # CLI entry point
```

### Module Description

- **Data Layer** (data/): Consumables data, rule configurations, patient data, level configurations
- **Engine Layer** (engine/): Forward-chaining rule inference, validating consumables combination compliance
- **Game Layer** (game/): Card game logic, turn management, AI opponent, scoring system
- **Interface Layer** (cli/): CLI interface rendering, user interaction, statistics display
- **Integration Layer** (integrations/): WeCom push, LLM explanation generation

## Installation & Usage

```bash
# Install dependencies
npm install

# Run in development mode
npm run dev

# Build production version
npm run build

# Run the game
npm start

# Run tests
npm test

# View test coverage
npm run test:coverage
```

## Contributing

Issues and Pull Requests are welcome!

---

## Support Author

If you find this project helpful, you're welcome to support the author!
Wechat:gdgdmp
![Buy Me a Coffee](buymeacoffee.png)

**Buy me a coffee (crypto)**

| Currency | Address |
|----------|---------|
| BTC | `bc1qc0f5tv577z7yt59tw8sqaq3tey98xehy32frzd` |
| ETH / USDT | `0x3b7b6c47491e4778157f0756102f134d05070704` |
| SOL | `6Xuk373zc6x6XWcAAuqvbWW92zabJdCmN3CSwpsVM6sd` |
