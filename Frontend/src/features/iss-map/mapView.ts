// Moving the built-in map. One unit is one degree; y is negated latitude.

export interface Centre {
  x: number;
  y: number;
}

/**
 * The centre after moving by (dx, dy). Longitude wraps around the world; latitude stops
 * where the edge of the view reaches a pole. `halfHeight` is half the visible height.
 */
export function moveCentre({ x, y }: Centre, dx: number, dy: number, halfHeight: number): Centre {
  const limit = Math.max(0, 90 - halfHeight);
  return {
    x: ((((x + dx + 180) % 360) + 360) % 360) - 180,
    y: Math.min(limit, Math.max(-limit, y + dy)) || 0, // never -0
  };
}
