"""Compile the original Yotzim display wordmark glyphs into a tiny webfont.

Hand-drawn silhouettes on a 1000-unit design grid: broad silhouettes,
asymmetric corners, and small incisions. Not a full Hebrew typeface.
Run with Python, fonttools. The generated TTF is committed.
"""
from pathlib import Path
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.transformPen import TransformPen
from fontTools.svgLib.path import parse_path

# Original coordinates, drawn in the upright sign-painter's grid (y down).
# Every letter has its own silhouette; counters are narrow carved gestures.
forms = {
    "alef": (710, "M26 10 L298 2 Q300 107 389 179 Q410 196 423 177 Q431 162 413 146 Q347 91 348 4 L681 20 L681 206 Q661 261 630 291 L685 351 L680 599 L428 604 Q421 493 323 418 Q306 407 293 421 Q283 437 301 451 Q376 507 378 604 L24 588 L27 405 L74 350 L20 300 Z"),
    "lamed": (683, "M28 -121 L242 -116 L246 12 L652 0 L653 211 Q640 387 462 600 L36 595 L39 490 Q222 425 314 253 Q336 207 325 180 L27 184 Z"),
    "finalnun": (286, "M20 6 L267 0 L258 740 L30 746 L34 183 L18 177 Z"),
    "yod": (286, "M20 0 L263 7 L256 290 Q225 340 161 346 L25 338 L31 170 L19 172 Z"),
    "vav": (298, "M20 6 L277 0 L267 597 L31 603 L38 177 L19 176 Z"),
    "tsadi": (690, "M18 10 L278 5 Q279 106 363 177 Q383 195 398 178 Q410 162 392 144 Q333 91 329 8 L659 0 L649 199 Q596 258 523 282 L648 411 L642 596 L21 600 L27 421 L306 417 Q175 316 24 186 Z"),
    # Reverse inner contour creates an irregular, smiling closed counter.
    "finalmem": (687, "M21 11 L642 0 Q665 95 662 194 L663 568 Q580 606 331 605 L24 592 Z M283 263 Q266 263 266 283 Q270 310 305 313 Q363 321 407 301 Q431 292 424 272 Q420 256 398 262 Q338 283 283 263 Z"),
    "question": (439, "M26 137 Q30 13 213 4 Q392 -2 412 144 Q443 260 301 324 Q268 343 269 397 L112 403 Q91 295 219 233 Q276 206 269 166 Q264 126 216 126 Q169 126 154 181 Z M103 473 Q176 440 252 458 Q289 470 288 529 Q286 592 207 603 Q128 615 105 568 Q87 522 103 473 Z"),
    "space": (222, ""),
    ".notdef": (550, "M30 0 L520 0 L520 600 L30 600 Z M96 70 L96 530 L454 530 L454 70 Z"),
}
cmap = dict(zip(map(ord, "אלןיוצם? "), ("alef","lamed","finalnun","yod","vav","tsadi","finalmem","question","space")))
fb = FontBuilder(1000, isTTF=True)
fb.setupGlyphOrder([".notdef"] + [g for g in forms if g != ".notdef"])
fb.setupCharacterMap(cmap)
glyphs, metrics = {}, {}
for name, (width, path) in forms.items():
    p = TTGlyphPen(None)
    if path:
        parse_path(path, TransformPen(p, (1, 0, 0, -1, 0, 600)))
    glyph = p.glyph()
    if glyph.numberOfContours:
        glyph.recalcBounds(None)
        left = glyph.xMin
    else:
        left = 0
    glyphs[name] = glyph
    metrics[name] = (width, left)
fb.setupGlyf(glyphs)
fb.setupHorizontalMetrics(metrics)
fb.setupHorizontalHeader(ascent=810, descent=-190)
fb.setupNameTable({"familyName":"Yotzim Display","styleName":"Regular","uniqueFontIdentifier":"YotzimDisplay-Original-1","fullName":"Yotzim Display","psName":"YotzimDisplay","version":"Version 1.0"})
fb.setupOS2(sTypoAscender=810,sTypoDescender=-190,usWinAscent=810,usWinDescent=190,usWeightClass=800)
fb.setupPost()
font = fb.font
font.save(Path(__file__).resolve().parents[1] / "fonts" / "yotzim-display.ttf")
