// Every form is a list of soft parts. A part: position, radius, half size, angle, colour, ring radius.
const part = (x, y, r, { z = 0, bx = 0, by = 0, bz = 0, a = 0, c = null, ring = 0 } = {}) =>
  ({ v: [x, y, z, r, bx, by, bz, a], c, ring });

export const FORMS = {
  drop: {
    colour: '#ff2f6d', face: [0, -0.05, 1.25, 1],
    parts: [part(0, 0, 1.55), part(0.28, 1.45, 0.34), part(0.55, 1.85, 0.14)]
  },
  website: {
    colour: '#2f7bff', face: [0, -0.3, 1.05, 1],
    parts: [part(0, 0, 0.3, { bx: 1.65, by: 1.05, bz: 0.12 }),
      part(0, 0.93, 0.14, { z: 0.34, bx: 1.55, c: '#bcd6ff' }),
      part(-1.4, 0.93, 0.1, { z: 0.46, c: '#ff5a7a' }), part(-1.12, 0.93, 0.1, { z: 0.46, c: '#ffd23c' }),
      part(-0.84, 0.93, 0.1, { z: 0.46, c: '#3ddc84' })]
  },
  app: {
    colour: '#19c37d', face: [0, 0, 0.95, 1],
    parts: [part(0, 0, 0.36, { bx: 0.62, by: 1.3, bz: 0.08 }),
      part(0, 1.28, 0.1, { z: 0.4, bx: 0.28, c: '#d9ffe9' }),
      part(0, -1.25, 0.15, { z: 0.38, c: '#d9ffe9' })]
  },
  cube: {
    colour: '#8b46ff', face: [0, -0.05, 1.15, 1], spin: 0.55,
    parts: [part(0, 0, 0.3, { bx: 0.95, by: 0.95, bz: 0.95 })]
  },
  game: {
    colour: '#ff7a1a', face: [0, 0.05, 0.85, 1],
    parts: [part(0, 0.15, 0.55, { bx: 1.2, by: 0.25 }), part(-1.3, -0.35, 0.78), part(1.3, -0.35, 0.78),
      part(-1.3, -0.15, 0.11, { z: 0.78, bx: 0.3, c: '#fff1d6' }), part(-1.3, -0.15, 0.11, { z: 0.78, by: 0.3, c: '#fff1d6' }),
      part(1.15, -0.3, 0.16, { z: 0.74, c: '#fff200' }), part(1.55, 0.02, 0.16, { z: 0.7, c: '#ff2f6d' })]
  },
  brand: {
    colour: '#ffb300', face: [0, -0.05, 0.95, 1],
    parts: [part(0, 0, 1.05), ...[0, 1, 2, 3, 4].map(i => {
      const t = Math.PI / 2 + i * Math.PI * 2 / 5;
      return part(Math.cos(t) * 1.15, Math.sin(t) * 1.15, 0.3, { bx: 0.45, a: t });
    })]
  },
  rocket: {
    colour: '#ff3d3d', face: [0, 0.22, 0.8, 1],
    parts: [part(0, 0.05, 0.82, { by: 0.55 }), part(0, 1.35, 0.42), part(0, 1.8, 0.16),
      part(-0.82, -0.75, 0.24, { bx: 0.45, a: 0.95, c: '#ffd23c' }), part(0.82, -0.75, 0.24, { bx: 0.45, a: -0.95, c: '#ffd23c' }),
      part(0, -1.35, 0.38, { c: '#ff9a1a' }), part(0, -1.85, 0.18, { c: '#ffd23c' })]
  },
  heart: {
    colour: '#ff2f6d', face: [0, 0.1, 1.1, 1],
    parts: [part(-0.62, 0.45, 0.92), part(0.62, 0.45, 0.92),
      part(-0.4, -0.28, 0.66, { bx: 0.5, a: -0.8 }), part(0.4, -0.28, 0.66, { bx: 0.5, a: 0.8 }), part(0, -1.05, 0.3)]
  }
};
