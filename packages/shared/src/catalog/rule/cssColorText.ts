/** The CSS color keywords (CSS Color 4 §6.1), `transparent` with them. */
const NAMES = new Set(
  (
    "aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown " +
    "burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan " +
    "darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid " +
    "darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey darkturquoise darkviolet " +
    "deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite forestgreen fuchsia gainsboro " +
    "ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory khaki " +
    "lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow " +
    "lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray " +
    "lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine " +
    "mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise " +
    "mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab " +
    "orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru " +
    "pink plum powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown " +
    "seagreen seashell sienna silver skyblue slateblue slategray slategrey snow springgreen steelblue tan " +
    "teal thistle tomato transparent turquoise violet wheat white whitesmoke yellow yellowgreen"
  ).split(" "),
);
const HEX = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;
const FUNCTION =
  /^(?:(?:rgba?|hsla?|hwb|lab|lch|oklch)\(\s*[-+.\d][^()]*\)|color\(\s*[a-z][\w-]*\s+[-+.\d][^()]*\)|color-mix\(\s*in\s.+\))$/i;

/**
 * Whether a text taken from data is a CSS color both consumers paint: the browser and the Canvas
 * (`cssColorToHex`). Anything else (a word, `var(…)`, `oklab(…)`) leaves the DOM's declaration
 * invalid and the Canvas on its own fallback — two looks for one value.
 */
export function isCssColorText(value: string): boolean {
  const text = value.trim();
  return NAMES.has(text.toLowerCase()) || HEX.test(text) || FUNCTION.test(text);
}
