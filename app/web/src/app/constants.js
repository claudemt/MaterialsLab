


export const COLORS = Object.freeze({
  a1: 0xc2d0d8,
  a2: 0xa4b8c2,
  a3: 0x88a0ac,
  b1: 0xc8ad73,
  b2: 0xb88f59,
  b3: 0x9f7448,
  site: 0xd2dade,
  conventional: 0xc3c9cb,
  ws: 0x7fa9b8,
  bz: 0xe0b84a,
  g: 0xc96b7d,
  symmetry: 0xc96b7d
});







const CELL_LINE = 0.016;

export const LINE_WEIGHTS = Object.freeze({
  cell: CELL_LINE,          
  plane: CELL_LINE * 0.7,   
  path: CELL_LINE * 0.6,    
  axis: CELL_LINE * 0.6,    
  bond: CELL_LINE * 0.7     
});

export const AXIS_COLORS = Object.freeze([0xb96f5b, 0x7f9977, 0x6d8aa0]);
export const SPACE_VIEWS = Object.freeze(['direct', 'reciprocal', 'overlay']);
