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
//
// 2026-12-01: 5 more clips added (v02/v06/v07/v08/v09) — 10 lines total.
// Same standard: wiki-canonical text, fresh faster-whisper small/ja
// transcription (checks/whisper_new_clips.json). Deviations from the
// 2026-11-26 clip map (voice-real/REPORT.md), all per the wiki text
// fetched live 2026-12-01 (fategrandorder.fandom.com Sub:Astolfo/Dialogue):
//  - v02: wiki Bond Lv.3 laugh is katakana 「アハハハハ」 (REPORT had
//    hiragana あはははは!); no trailing ! — the wiki has 、 after the
//    laugh, not ！. Whisper hears the same laugh (はっはっはっはっ!).
//    One degenerate Whisper unit (0.96–0.96 'は', zero duration) dropped.
//  - v06: wiki Level Up is 「やったー！ ちょっぴり強くなったぞ」 — NO
//    trailing punctuation after ぞ (REPORT added !). No ! added here.
//  - v09: wiki Bond Lv.5 spells it ボク (REPORT had 僕); clip is the
//    middle phrase only, cut after 刃 where the wiki has 、 — no
//    trailing ! added. Text: 「ボクは君の剣、君の刃」.
//  - v07/v08 match the REPORT exactly (wiki: あれ、なんか変なこと言った？
//    / 行こう行こう！).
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
  {
    file: 'v02_giggle.mp3',
    text: 'アハハハハ',
    dur: 1.20,
    src: '0_H112',
    srcLabel: 'Bond Lv.3 (laugh part)',
    words: [
      { t0: 0.00, t1: 0.30, w: 'は' },
      { t0: 0.30, t1: 0.48, w: 'っ' },
      { t0: 0.48, t1: 0.54, w: 'は' },
      { t0: 0.54, t1: 0.72, w: 'っ' },
      { t0: 0.72, t1: 0.76, w: 'は' },
      { t0: 0.76, t1: 0.96, w: 'っ' },
      { t0: 0.96, t1: 1.04, w: 'っ!' },
    ],
  },
  {
    file: 'v06_best.mp3',
    text: 'やったー! ちょっぴり強くなったぞ',
    dur: 2.39,
    src: '0_G010',
    srcLabel: 'Level Up',
    words: [
      { t0: 0.00, t1: 0.26, w: 'や' },
      { t0: 0.26, t1: 0.56, w: 'った' },
      { t0: 0.56, t1: 0.86, w: 'ー!' },
      { t0: 1.00, t1: 1.14, w: 'ちょ' },
      { t0: 1.14, t1: 1.30, w: 'っぴ' },
      { t0: 1.30, t1: 1.40, w: 'り' },
      { t0: 1.40, t1: 1.58, w: '強' },
      { t0: 1.58, t1: 1.74, w: 'く' },
      { t0: 1.74, t1: 1.86, w: 'な' },
      { t0: 1.86, t1: 2.02, w: 'った' },
      { t0: 2.02, t1: 2.16, w: 'ぞ!' },
    ],
  },
  {
    file: 'v07_huh.mp3',
    text: 'あれ、なんか変なこと言った?',
    dur: 2.02,
    src: '0_H101',
    srcLabel: 'Bond Lv.2 (2nd sentence)',
    words: [
      { t0: 0.00, t1: 0.20, w: 'あれ?' },
      { t0: 0.66, t1: 1.04, w: 'なんか' },
      { t0: 1.04, t1: 1.30, w: '変' },
      { t0: 1.30, t1: 1.42, w: 'な' },
      { t0: 1.42, t1: 1.56, w: 'こと' },
      { t0: 1.56, t1: 1.76, w: '言' },
      { t0: 1.76, t1: 1.92, w: 'った?' },
    ],
  },
  {
    file: 'v08_adventure.mp3',
    text: '行こう行こう!',
    dur: 0.90,
    src: '0_H020',
    srcLabel: 'During an Event (last phrase)',
    words: [
      { t0: 0.00, t1: 0.20, w: '行' },
      { t0: 0.20, t1: 0.22, w: 'こう' },
      { t0: 0.22, t1: 0.36, w: '行' },
      { t0: 0.36, t1: 0.68, w: 'こう' },
    ],
  },
  {
    file: 'v09_knight.mp3',
    text: 'ボクは君の剣、君の刃',
    dur: 2.85,
    src: '0_H130',
    srcLabel: 'Bond Lv.5 (middle phrase)',
    words: [
      { t0: 0.00, t1: 0.64, w: '僕' },
      { t0: 0.64, t1: 0.82, w: 'は' },
      { t0: 0.82, t1: 1.06, w: '君' },
      { t0: 1.06, t1: 1.24, w: 'の' },
      { t0: 1.24, t1: 1.50, w: '剣、' },
      { t0: 1.88, t1: 2.08, w: '君' },
      { t0: 2.08, t1: 2.28, w: 'の' },
      { t0: 2.28, t1: 2.52, w: '刃!' },
    ],
  },
];
