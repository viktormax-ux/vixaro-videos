// Shared timeline: every visual event and its matching sound live here.
// 120 BPM -> beat = 0.5 s, 16th = 0.125 s. All shot cuts land on beats.
'use strict';

const r3 = (x) => Math.round(x * 1000) / 1000;

const TL = {
  bpm: 120,
  duration: 26,
  // Bulgarian voiceover (ElevenLabs, Milena). Offset puts its phrases on the cuts.
  vo: { file: 'voiceover.mp3', offset: 0.3 },
  fps: 30,
  shots: [
    { id: 1, s: 0, e: 3 },   // thumb types, hesitates, deletes, taps table
    { id: 2, s: 3, e: 5 },   // copy button -> message drops into chat and sends
    { id: 3, s: 5, e: 8 },   // tablet, 20 cards pop in
    { id: 4, s: 8, e: 11 },  // 3 striped cards slide in
    { id: 5, s: 11, e: 13 }, // 30-day calendar time-lapse
    { id: 6, s: 13, e: 17 }, // product mockup + discount sticker stamp
    { id: 7, s: 17, e: 21.5 }, // bundle: everything in the offer lands on the desk
    { id: 8, s: 21.5, e: 26 }, // calm hero shot, empty centre (CTA)
  ],

  // Shot 1
  keys: [0.25, 0.375, 0.5, 0.625, 0.75, 0.875, 1.0, 1.125, 1.25],
  keyIds: ['r1-6', 'r1-8', 'r2-5', 'space', 'r1-5', 'r2-4', 'space', 'r3-2', 'r1-7'],
  keyTypes: ['c', 'c', 'c', 's', 'c', 'c', 's', 'c', 'c'],
  bsDown: 1.75,
  dels: [1.75, 1.875, 1.9375, 1.99, 2.03, 2.07, 2.1, 2.13, 2.16],
  bsUp: 2.2,
  lift0: 2.28,
  lift1: 2.44,
  tableTap: 2.5,

  // Shot 2
  copyTap: 3.25,
  chip0: 3.37,
  sheetOut0: 3.4,
  sheetOut1: 3.66,
  drop: 3.625,
  send: 3.875,
  land: 4.125,
  ticks: 4.375,

  // Shot 3
  pops: Array.from({ length: 20 }, (_, i) => r3(5.25 + i * 0.125)),

  // Shot 4
  slides: [8.0, 8.5, 9.0],
  slideDur: 0.375,
  pulses: [10.0, 10.25, 10.5],

  // Shot 5 (accelerating time-lapse)
  checks: Array.from({ length: 30 }, (_, k) => r3(11.125 + 1.6 * Math.pow(k / 29, 0.72))),

  // Shot 6
  tabletIn: 13.0,
  fan: 13.25,
  stampStart: 14.25,
  stamp: 14.5,
  sparkles: [15.0, 15.375, 15.75, 16.125],
  shine: 15.5,

  // Shot 7 (landing moments, on the beat)
  bundle: [17.0, 17.5, 18.0, 18.5],
  bundleStampStart: 18.75,
  bundleStamp: 19.0,
  bundleSparkles: [19.5, 19.875, 20.25, 20.625],

  // Shot 8
  hero: 21.5,
};

module.exports = TL;
