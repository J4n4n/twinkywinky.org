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
// 2026-12-06: 15 more clips added (v13-v27) — 25 lines total. Janan's
// feedback was that 10 lines felt repetitive; every further clean,
// self-contained, wiki-verifiable line in the 84 available FGO files was
// used. Same standard: wiki-canonical text (fetched live 2026-12-06),
// fresh faster-whisper small/ja transcription with word timestamps on the
// FINAL clips (verify/whisper_new_clips_20261206.json), RMS -16.4 dB.
// Wiki-vs-Whisper spellings, all the same sounds: v16 だネ/サンキュ
// (Whisper: だね/サンキュー), v17 ほへー (Whisper: ほっへー),
// v21 お疲れ様 (Whisper hiragana おつかれさま), v22 ええと (Whisper えっと),
// v23 ケーチィー (Whisper けーじー), v24 もお (Whisper もー),
// v25 物 (Whisper もの), v26 がんばろ (Whisper がんばろう).
// v21/v24 merge two Whisper units into one kanji unit (疲 = tsu+ka,
// 様 = sa+ma; と = held vowel). No zero-duration units in this batch.
// NOT used: battle lines (missing on Atlas), costume bunny-hood lines
// (11_G062/063 - the pixel art has no bunny hood), the naked-running
// line (0_H186), long story-context lines (Charlemagne/Roland/Traum).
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
  {
    file: 'v13_cando.mp3',
    text: 'うん! いけるいける',
    dur: 1.48,
    src: '0_G020',
    srcLabel: 'Ascension 2',
    words: [
      { t0: 0.00, t1: 0.28, w: 'うん!' },
      { t0: 0.70, t1: 0.78, w: 'い' },
      { t0: 0.78, t1: 0.98, w: 'ける' },
      { t0: 0.98, t1: 1.14, w: 'い' },
      { t0: 1.14, t1: 1.32, w: 'ける' },
    ],
  },
  {
    file: 'v14_wow.mp3',
    text: 'わっはーい! うん! いいね、これ!',
    dur: 3.05,
    src: '0_G030',
    srcLabel: 'Ascension 1',
    words: [
      { t0: 0.00, t1: 0.30, w: 'わ' },
      { t0: 0.30, t1: 0.40, w: 'っ' },
      { t0: 0.40, t1: 0.64, w: 'は' },
      { t0: 0.64, t1: 1.04, w: 'ーい!' },
      { t0: 1.36, t1: 1.60, w: 'うん!' },
      { t0: 1.92, t1: 2.16, w: 'いい' },
      { t0: 2.16, t1: 2.40, w: 'ね、' },
      { t0: 2.50, t1: 2.72, w: 'これ!' },
    ],
  },
  {
    file: 'v15_greatest.mp3',
    text: 'うんうん! 最高!',
    dur: 1.86,
    src: '0_G040',
    srcLabel: 'Ascension 3',
    words: [
      { t0: 0.00, t1: 0.34, w: 'うん' },
      { t0: 0.34, t1: 0.70, w: 'うん!' },
      { t0: 0.94, t1: 1.24, w: '最' },
      { t0: 1.24, t1: 1.60, w: '高!' },
    ],
  },
  {
    file: 'v16_perfect.mp3',
    text: 'パーフェクト! だネ! マスター、サンキュ!',
    dur: 3.38,
    src: '0_G050',
    srcLabel: 'Ascension 4',
    words: [
      { t0: 0.00, t1: 0.16, w: 'パ' },
      { t0: 0.16, t1: 0.46, w: 'ーフ' },
      { t0: 0.46, t1: 0.58, w: 'ェ' },
      { t0: 0.58, t1: 0.62, w: 'ク' },
      { t0: 0.62, t1: 0.90, w: 'ト!' },
      { t0: 1.00, t1: 1.20, w: 'だ' },
      { t0: 1.20, t1: 1.42, w: 'ネ!' },
      { t0: 1.80, t1: 2.04, w: 'マ' },
      { t0: 2.04, t1: 2.12, w: 'ス' },
      { t0: 2.12, t1: 2.32, w: 'ター、' },
      { t0: 2.64, t1: 2.78, w: 'サ' },
      { t0: 2.78, t1: 2.88, w: 'ン' },
      { t0: 2.88, t1: 3.08, w: 'キ' },
      { t0: 3.08, t1: 3.18, w: 'ュ' },
      { t0: 3.18, t1: 3.28, w: 'ー!' },
    ],
  },
  {
    file: 'v17_amazing.mp3',
    text: 'ほへーすごいなぁ',
    dur: 2.30,
    src: '0_H204',
    srcLabel: 'Dialogue 7 (robot)',
    words: [
      { t0: 0.00, t1: 0.24, w: 'ほ' },
      { t0: 0.24, t1: 0.34, w: 'っ' },
      { t0: 0.34, t1: 0.56, w: 'へ' },
      { t0: 0.56, t1: 0.84, w: 'ー' },
      { t0: 1.00, t1: 1.48, w: 'すごい' },
      { t0: 1.48, t1: 1.82, w: 'な' },
      { t0: 1.82, t1: 2.16, w: 'ぁ' },
    ],
  },
  {
    file: 'v18_goodwork.mp3',
    text: 'お疲れ様',
    dur: 0.96,
    src: '0_I020',
    srcLabel: 'Event Dialogue 2 (1st phrase)',
    words: [
      { t0: 0.00, t1: 0.10, w: 'お' },
      { t0: 0.10, t1: 0.36, w: '疲' },
      { t0: 0.36, t1: 0.48, w: 'れ' },
      { t0: 0.48, t1: 0.66, w: '様' },
    ],
  },
  {
    file: 'v19_dinner.mp3',
    text: 'ご飯にする? お風呂にする?',
    dur: 2.22,
    src: '0_I021',
    srcLabel: 'Event Dialogue 2 (2nd phrase)',
    words: [
      { t0: 0.00, t1: 0.14, w: 'ご' },
      { t0: 0.14, t1: 0.30, w: '飯' },
      { t0: 0.30, t1: 0.44, w: 'に' },
      { t0: 0.44, t1: 0.68, w: 'する?' },
      { t0: 1.08, t1: 1.40, w: 'お' },
      { t0: 1.40, t1: 1.52, w: '風' },
      { t0: 1.52, t1: 1.64, w: '呂' },
      { t0: 1.64, t1: 1.76, w: 'に' },
      { t0: 1.76, t1: 1.96, w: 'する?' },
    ],
  },
  {
    file: 'v20_done.mp3',
    text: '終わったー!',
    dur: 1.44,
    src: '0_I060',
    srcLabel: 'Event Dialogue 6 (1st phrase)',
    words: [
      { t0: 0.00, t1: 0.32, w: '終' },
      { t0: 0.32, t1: 0.48, w: 'わ' },
      { t0: 0.48, t1: 0.88, w: 'った' },
      { t0: 0.88, t1: 1.24, w: 'ー!' },
    ],
  },
  {
    file: 'v21_eventwork.mp3',
    text: 'イベントお疲れ様!',
    dur: 1.46,
    src: '0_I070',
    srcLabel: 'Event Dialogue 7 (1st phrase)',
    words: [
      { t0: 0.00, t1: 0.14, w: 'イ' },
      { t0: 0.14, t1: 0.26, w: 'ベ' },
      { t0: 0.26, t1: 0.50, w: 'ント' },
      { t0: 0.50, t1: 0.62, w: 'お' },
      { t0: 0.62, t1: 0.88, w: '疲' },
      { t0: 0.88, t1: 0.98, w: 'れ' },
      { t0: 0.98, t1: 1.24, w: '様!' },
    ],
  },
  {
    file: 'v22_hello.mp3',
    text: 'それからそれから……ええと、よろしく!',
    dur: 3.05,
    src: '0_S011',
    srcLabel: 'Summon (tail)',
    words: [
      { t0: 0.00, t1: 0.22, w: 'それ' },
      { t0: 0.22, t1: 0.42, w: 'から' },
      { t0: 0.42, t1: 0.58, w: 'それ' },
      { t0: 0.58, t1: 0.84, w: 'から!' },
      { t0: 1.22, t1: 1.52, w: 'ええ' },
      { t0: 1.52, t1: 1.78, w: 'と、' },
      { t0: 1.78, t1: 2.36, w: '……' },
      { t0: 2.36, t1: 2.64, w: 'よろしく!' },
    ],
  },
  {
    file: 'v23_stingy.mp3',
    text: 'もー、ケーチィー',
    dur: 1.90,
    src: '11_H9002',
    srcLabel: 'About Costume (2nd phrase)',
    words: [
      { t0: 0.00, t1: 0.40, w: 'も' },
      { t0: 0.40, t1: 0.72, w: 'ー' },
      { t0: 0.72, t1: 0.80, w: '、' },
      { t0: 0.80, t1: 1.08, w: 'ケ' },
      { t0: 1.08, t1: 1.30, w: 'ー' },
      { t0: 1.30, t1: 1.42, w: 'チ' },
      { t0: 1.42, t1: 1.68, w: 'ィー' },
    ],
  },
  {
    file: 'v24_petpet.mp3',
    text: 'もお、召喚した時からペチペチペチペチと',
    dur: 4.29,
    src: '0_H110',
    srcLabel: 'Bond Lv.3 (1st sentence)',
    words: [
      { t0: 0.00, t1: 0.34, w: 'も' },
      { t0: 0.34, t1: 0.88, w: 'お、' },
      { t0: 0.96, t1: 1.32, w: '召' },
      { t0: 1.32, t1: 1.58, w: '喚' },
      { t0: 1.58, t1: 1.80, w: 'した' },
      { t0: 1.80, t1: 1.98, w: '時' },
      { t0: 1.98, t1: 2.26, w: 'から' },
      { t0: 2.26, t1: 2.52, w: 'ペ' },
      { t0: 2.52, t1: 2.64, w: 'チ' },
      { t0: 2.64, t1: 2.82, w: 'ペ' },
      { t0: 2.82, t1: 2.94, w: 'チ' },
      { t0: 2.94, t1: 3.22, w: 'ペ' },
      { t0: 3.22, t1: 3.32, w: 'チ' },
      { t0: 3.32, t1: 3.48, w: 'ペ' },
      { t0: 3.48, t1: 3.64, w: 'チ' },
      { t0: 3.64, t1: 3.98, w: 'と' },
    ],
  },
  {
    file: 'v25_everything.mp3',
    text: '全部! この世界にある物なら嫌なこと以外全部!',
    dur: 4.21,
    src: '0_H061',
    srcLabel: 'Something you Like (answer)',
    words: [
      { t0: 0.00, t1: 0.50, w: '全部!' },
      { t0: 1.02, t1: 1.20, w: 'この' },
      { t0: 1.20, t1: 1.50, w: '世界' },
      { t0: 1.50, t1: 1.70, w: 'に' },
      { t0: 1.70, t1: 1.88, w: 'ある' },
      { t0: 1.88, t1: 2.12, w: '物' },
      { t0: 2.12, t1: 2.36, w: 'なら' },
      { t0: 2.64, t1: 2.94, w: '嫌' },
      { t0: 2.94, t1: 3.06, w: 'な' },
      { t0: 3.06, t1: 3.22, w: 'こと' },
      { t0: 3.22, t1: 3.42, w: '以' },
      { t0: 3.42, t1: 3.58, w: '外' },
      { t0: 3.78, t1: 3.98, w: '全部!' },
    ],
  },
  {
    file: 'v26_together.mp3',
    text: 'まあいいか! ともかく、今度は一緒にがんばろ!',
    dur: 3.41,
    src: '0_H206',
    srcLabel: 'Dialogue 7 (tail)',
    words: [
      { t0: 0.00, t1: 0.26, w: 'まあ' },
      { t0: 0.26, t1: 0.48, w: 'いい' },
      { t0: 0.48, t1: 0.66, w: 'か!' },
      { t0: 1.24, t1: 1.38, w: 'と' },
      { t0: 1.38, t1: 1.54, w: 'も' },
      { t0: 1.54, t1: 1.62, w: 'か' },
      { t0: 1.62, t1: 1.82, w: 'く、' },
      { t0: 2.00, t1: 2.26, w: '今' },
      { t0: 2.26, t1: 2.44, w: '度' },
      { t0: 2.44, t1: 2.54, w: 'は' },
      { t0: 2.54, t1: 2.68, w: '一' },
      { t0: 2.68, t1: 2.82, w: '緒' },
      { t0: 2.82, t1: 2.90, w: 'に' },
      { t0: 2.90, t1: 3.04, w: 'がん' },
      { t0: 3.04, t1: 3.18, w: 'ば' },
      { t0: 3.18, t1: 3.32, w: 'ろ!' },
    ],
  },
  {
    file: 'v27_suit.mp3',
    text: 'どうだい? 似合うだろ、似合うだろ?',
    dur: 3.01,
    src: '11_G061',
    srcLabel: 'Costume Get (2nd phrase)',
    words: [
      { t0: 0.00, t1: 0.26, w: 'どう' },
      { t0: 0.26, t1: 0.42, w: 'だ' },
      { t0: 0.42, t1: 0.68, w: 'い?' },
      { t0: 1.04, t1: 1.12, w: '似' },
      { t0: 1.12, t1: 1.22, w: '合' },
      { t0: 1.22, t1: 1.34, w: 'う' },
      { t0: 1.34, t1: 1.44, w: 'だ' },
      { t0: 1.44, t1: 1.62, w: 'ろ、' },
      { t0: 2.02, t1: 2.24, w: '似' },
      { t0: 2.24, t1: 2.36, w: '合' },
      { t0: 2.36, t1: 2.48, w: 'う' },
      { t0: 2.48, t1: 2.60, w: 'だ' },
      { t0: 2.60, t1: 2.78, w: 'ろ?' },
    ],
  },
];
