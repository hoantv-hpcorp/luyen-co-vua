/** Staunton piece artwork, copied from slide 4 of the learn-chess video (pieces/card). */
import type { PieceRenderObject } from "react-chessboard";

const images = import.meta.glob<string>("./assets/pieces/*.png", { eager: true, import: "default" });

/** Height of each piece relative to the king, so a pawn stays shorter than a rook. */
const HEIGHTS: Record<string, number> = { K: 131, Q: 120, B: 117, N: 108, R: 100, P: 89 };
/** How much of the square the king fills, in percent. */
const KING_HEIGHT = 94;

export const pieces: PieceRenderObject = Object.fromEntries(
  ["w", "b"].flatMap((side) =>
    Object.entries(HEIGHTS).map(([type, height]) => {
      const code = side + type;
      const size = (height / HEIGHTS.K) * KING_HEIGHT;
      return [
        code,
        // An SVG wrapper, like the library's own pieces: the bitmap's size never stretches the square.
        (props) => (
          <svg viewBox="0 0 100 100" width="100%" height="100%" style={props?.svgStyle}>
            <image
              href={images[`./assets/pieces/${code}.png`]}
              y={97 - size}
              width="100"
              height={size}
              preserveAspectRatio="xMidYMax meet"
            />
          </svg>
        ),
      ];
    }),
  ),
);
