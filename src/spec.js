// Gridfinity dimensions in mm, after the unofficial specification (https://gridfinity.xyz/specification/).
export const PITCH = 42; // one grid unit
export const UNIT_H = 7; // one height unit
export const GAP = 0.5; // a box is this much smaller than its grid cells
export const R_BOX = 3.75; // corner radius of a box
export const R_CELL = 4; // corner radius of a base plate cell

/** Foot of a box, [height, distance from the box side]; one foot per cell. */
export const FOOT = [[0, 2.95], [0.8, 2.15], [2.6, 2.15], [4.75, 0]];
export const FOOT_H = 4.75;
/** Socket of a base plate, [height, distance from the cell edge]. */
export const SOCKET = [[0, 2.85], [0.7, 2.15], [2.5, 2.15], [4.65, 0]];
export const SOCKET_H = 4.4; // the plate ends just below, so that the ribs are 0.5 mm wide at the top
/** Opening of the stacking lip, [height above the box, distance from the box side]; the top edge is cut off 0.6 mm wide. */
export const LIP = [[0, 2.6], [0.7, 1.9], [2.5, 1.9], [3.8, 0.6]];
export const LIP_H = 3.8;
export const LIP_IN = 2.6;

export const FLOOR = 7; // top of the floor: the first height unit is foot and floor
export const MAGNET_AT = 13; // magnets sit ±13 mm from the middle of a cell

export const DENSITY = 1.24e-3; // PLA, g/mm³
export const BED = { x: 250, y: 210 }; // default print bed

export const mm = (v) => String(Math.round(v * 10) / 10);
export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** Outside size of a box of n cells. */
export const outerSize = (n) => n * PITCH - GAP;
