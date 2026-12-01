// Voice <-> subtitle pairing for the Twinky pixel character.
//
// Every clip is a genuine Rumi Okubo (FGO Astolfo, Rider) line. The Japanese
// text is the EXACT line from the official FGO dialogue (Fate/Grand Order
// Wiki, Sub:Astolfo/Dialogue, fetched 2026-11-30), verified against the
// clip's Whisper transcription (faster-whisper small, ja, word timestamps).
// Word timings are the Whisper word units; the subtitle reveals the canonical
// text proportionally across those units (see rig.js visibleChars()).
//
// Corrections vs the 2026-11-26 clip map (voice-real/REPORT.md):
//  - v03: "ひゃうっ!" -> "ひゃう!" (wiki Bond Lv.1 is 「ひゃう！」, no っ;
//    transcripts.json's "キュッ!" is a different reading of the same squeak
//    and is NOT the wiki text).
//  - v10: "触れんなぁ" -> "触れんなー" (wiki Bond Lv.2 ends with a long vowel
//    ー, not ぁ; kanji 乙女の柔肌 confirmed by the wiki).
//  - v11: "ものは" CONFIRMED (wiki "Something you Hate" is
//    「世界全部、大抵のものは好き！」; transcripts.json's "者は" is wrong).
//  - v01: clip is only the opening "やっほー!" of the Summon line; the
//    trailing 0.2 s "ぼっ" bleed from the next phrase (僕の名前は…)
//    was CUT from the mp3 in round 3 (ffmpeg -t 1.10 + 0.15 s fade-out;
//    Whisper on the trimmed clip hears only やっほー!). dur is now 1.10.
//    Words after 1.04 s were already excluded on purpose.
//
// Random clip order uses a shuffle bag (no immediate repeat); the TEXT
// always travels with its own clip — a random clip never gets a random line.
window.VOICE_LINES = [
  {
    file: 'v01_yahoo.mp3',
    text: 'やっほー!',
    dur: 1.10,
    src: '0_S010',
    srcLabel: 'Summon',
    words: [
      { t0: 0.00, t1: 0.24, w: 'や' },
      { t0: 0.24, t1: 0.40, w: 'っ' },
      { t0: 0.40, t1: 0.56, w: 'ほ' },
      { t0: 0.56, t1: 1.04, w: 'ー!' },
    ],
  },
  {
    file: 'v03_pet.mp3',
    text: 'ひゃう!',
    dur: 0.44,
    src: '0_H090',
    srcLabel: 'Bond Lv.1',
    words: [
      { t0: 0.00, t1: 0.18, w: 'ヒ' },
      { t0: 0.18, t1: 0.28, w: 'ュ' },
      { t0: 0.28, t1: 0.32, w: 'ー!' },
    ],
  },
  {
    file: 'v10_cute.mp3',
    text: '乙女の柔肌にガツガツ触れんなー',
    dur: 2.85,
    src: '0_H100',
    srcLabel: 'Bond Lv.2',
    words: [
      { t0: 0.00, t1: 0.20, w: 'お' },
      { t0: 0.20, t1: 0.34, w: 'と' },
      { t0: 0.34, t1: 0.50, w: 'め' },
      { t0: 0.50, t1: 0.62, w: 'の' },
      { t0: 0.62, t1: 0.76, w: 'や' },
      { t0: 0.76, t1: 0.88, w: 'わ' },
      { t0: 0.88, t1: 1.06, w: '肌' },
      { t0: 1.06, t1: 1.20, w: 'に' },
      { t0: 1.20, t1: 1.36, w: 'ガ' },
      { t0: 1.36, t1: 1.50, w: 'ツ' },
      { t0: 1.50, t1: 1.62, w: 'ガ' },
      { t0: 1.62, t1: 1.74, w: 'ツ' },
      { t0: 1.74, t1: 1.98, w: '触' },
      { t0: 1.98, t1: 2.10, w: 'れ' },
      { t0: 2.10, t1: 2.32, w: 'んな' },
    ],
  },
  {
    file: 'v11_love.mp3',
    text: '世界全部、大抵のものは好き!',
    dur: 2.46,
    src: '0_H071',
    srcLabel: 'Something you Hate',
    words: [
      { t0: 0.00, t1: 0.38, w: '世界' },
      { t0: 0.38, t1: 0.72, w: '全部、' },
      { t0: 1.12, t1: 1.24, w: '大' },
      { t0: 1.24, t1: 1.48, w: '抵' },
      { t0: 1.48, t1: 1.60, w: 'の' },
      { t0: 1.60, t1: 1.74, w: 'も' },
      { t0: 1.74, t1: 1.96, w: 'のは' },
      { t0: 1.96, t1: 2.18, w: '好' },
      { t0: 2.18, t1: 2.38, w: 'き!' },
    ],
  },
  {
    file: 'v12_tickle.mp3',
    text: 'はっはっはー!',
    dur: 1.75,
    src: '0_H185',
    srcLabel: 'Dialogue 8 (laugh part)',
    words: [
      { t0: 0.00, t1: 0.20, w: 'は' },
      { t0: 0.20, t1: 0.46, w: 'っ' },
      { t0: 0.46, t1: 0.68, w: 'は' },
      { t0: 0.68, t1: 0.98, w: 'っ' },
      { t0: 0.98, t1: 1.32, w: 'は' },
      { t0: 1.32, t1: 1.58, w: 'ー' },
    ],
  },
];
