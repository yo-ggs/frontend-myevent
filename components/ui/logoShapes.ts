// Formes et réglages du logo myEvent (cornet + confettis), dans un carré de 48 × 48.
// Source : design/logo-myevent-confetti-nuit 3.svg (Figma). Pour passer en pixels : × size / 48.

export const CONE_PATH =
  'M18.213 18.7674C17.9064 18.4729 17.5272 18.2573 17.1106 18.1406C16.6939 18.0238 16.2533 18.0096 15.8294 18.0993C15.4056 18.1891 15.0121 18.3798 14.6856 18.6539C14.359 18.9279 14.1098 19.2765 13.9611 19.6673L7.11374 37.7176C6.97219 38.0908 6.92634 38.4912 6.98007 38.885C7.03379 39.2788 7.18551 39.6544 7.42244 39.9802C7.65937 40.306 7.97456 40.5725 8.34144 40.7571C8.70833 40.9418 9.11616 41.0392 9.53054 41.0411C9.83492 41.0406 10.1369 40.989 10.4227 40.8886L29.2575 34.3265C29.6658 34.1845 30.03 33.9462 30.3166 33.6335C30.6031 33.3207 30.8027 32.9438 30.8969 32.5375C30.991 32.1313 30.9767 31.7088 30.8552 31.3092C30.7337 30.9097 30.509 30.5459 30.2018 30.2517L18.213 18.7674ZM14.6856 39.4034L8.9034 32.9999L9.94592 30.2517L17.5 38.4229L14.6856 39.4034ZM21.2153 37.1284L11.3692 26.4999L12.5 23.519L24.5 35.984L21.2153 37.1284Z';

// Centre du cornet : il grossit et tourne autour de ce point
export const CONE_CENTER = [19, 30];

export const PINK = '#FF3D8B';
export const PURPLE = '#9659D2';
export const PEACH = '#FFAA78';

// Les 7 confettis. Un trait (d) ou une pastille (r).
// center : point autour duquel il grossit et tourne
// from : d'où il part au début du pop (décalage depuis sa place finale)
// delay : quand il sort du cornet (ms)
// float : son mouvement quand il flotte [x, y, rotation en degrés]
export type Confetti = {
  color: string;
  d?: string;
  r?: number;
  center: number[];
  from: number[];
  delay: number;
  float: number[];
};

export const CONFETTI: Confetti[] = [
  {
    color: PURPLE,
    d: 'M25 9C27 10.6667 27.1667 12.5 25.5 14.5C23.8333 16.5 24 18.3333 26 20',
    center: [25.5, 14.5],
    from: [-1, 11],
    delay: 450,
    float: [0.6, -1.4, 4],
  },
  {
    color: PURPLE,
    d: 'M33 21.5H39',
    center: [36, 21.5],
    from: [-12, 4],
    delay: 520,
    float: [0, -1.8, -6],
  },
  {
    color: PEACH,
    d: 'M31 27.5L35 30.5',
    center: [33, 29],
    from: [-9, -3],
    delay: 560,
    float: [0.8, -1.2, 8],
  },
  {
    color: PEACH,
    d: 'M33 14.5L38 12',
    center: [35.5, 13.25],
    from: [-11, 12],
    delay: 600,
    float: [-0.5, -1.6, -8],
  },
  { color: PEACH, r: 1.5, center: [20, 12], from: [4, 14], delay: 660, float: [0, -2, 0] },
  { color: PINK, r: 1.8, center: [32.8, 9.8], from: [-9, 16], delay: 700, float: [0.6, -1.5, 0] },
  { color: PINK, r: 1.5, center: [39, 31], from: [-15, -5], delay: 740, float: [0, -1.8, 0] },
];

// Animation « explosion » : petites billes qui jaillissent du cornet puis retombent.
// Pas de blanc : elles doivent se voir sur les écrans clairs.
export const BURST_START = [25, 25];
export const BURST = [
  { color: PINK, r: 1.2, to: [6, -15], delay: 300 },
  { color: PEACH, r: 1, to: [14, -11], delay: 320 },
  { color: PURPLE, r: 1.3, to: [18, -3], delay: 340 },
  { color: PEACH, r: 1, to: [-2, -17], delay: 310 },
  { color: PINK, r: 1.1, to: [12, -19], delay: 360 },
  { color: PEACH, r: 0.9, to: [19, -13], delay: 330 },
  { color: PURPLE, r: 1, to: [4, -9], delay: 350 },
  { color: PINK, r: 0.9, to: [16, 3], delay: 370 },
];

// En explosion, les confettis du logo sortent après les billes
export const BURST_EXTRA_DELAY = 550;
