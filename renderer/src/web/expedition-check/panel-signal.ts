// Decides from one scan's text whether the Runeshape Combinations panel is open.
//
// With automatic scanning on, this sees whatever is in the capture region all
// session long, and ground loot reads much like rewards do: "5x Verisium" is a
// loot label too. What loot does not have is the panel's layout. The game
// right-aligns the reward names, so they all end at the same x (within 0.01 of
// the region's width on nearly every capture checked), while loot labels end
// anywhere.
//
// Alignment alone is not enough: a shop or stash window opened over the ground
// cuts every label behind it off at the same x. So two more things about the
// panel are checked: its rewards are written in mixed case, where the game puts
// labels in the world in capitals, and they end near the region's right edge.

import { looksLikeGemReward, normalize, parseLine } from "./parsing";

export interface SignalRow {
  text: string;
  /** right edge of the text, as a fraction (0-1) of the region's width */
  right?: number;
}

// The panel's own title is proof on its own, though parseLine() rightly rejects
// it as a reward row. Only a bonus: a region cropped to the rows never shows it.
const PANEL_TITLE = "runeshape";

/** How far apart right edges may be and still count as one column. */
const ALIGN_TOLERANCE = 0.015;
/** Text cut off by the region's edge all "ends" there, so it says nothing about alignment. */
const CUT_OFF = 0.99;
/** Reward names end at 0.90 or further right on every capture checked. */
const MIN_COLUMN = 0.8;

/**
 * Text in capitals, the way the game writes labels in the world. Mostly rather
 * than entirely, because OCR reads some capitals as lower case ("VERlSlUM").
 */
function isWorldLabel(text: string): boolean {
  const name = text.replace(/^\s*\d+\s*x\s*/i, "");
  const upper = name.match(/\p{Lu}/gu)?.length ?? 0;
  const lower = name.match(/\p{Ll}/gu)?.length ?? 0;
  return upper > lower;
}

/** The largest group of lines ending at the same x. */
function alignedRows(rows: SignalRow[]): SignalRow[] {
  const placed = rows.filter(
    (r) =>
      r.right !== undefined &&
      r.right >= MIN_COLUMN &&
      r.right < CUT_OFF &&
      !isWorldLabel(r.text),
  );
  let best: SignalRow[] = [];
  for (const anchor of placed) {
    const group = placed.filter((r) => Math.abs(r.right! - anchor.right!) <= ALIGN_TOLERANCE);
    if (group.length > best.length) best = group;
  }
  return best;
}

/**
 * "strong" - the panel's title, or reward rows laid out like the panel: half of
 *            all text, and at least three different lines, ending at the same x
 *            near the right edge, and not in capitals.
 *            Different, because a pile of the same drop also lines up. Two lines
 *            can line up by chance, so they also need a reward's own marker (an
 *            "Nx" quantity, or the "Skill Level 20:"/"Support:" form). Longer
 *            panels don't: "Unique Ring", "Unique Belt"... carry none.
 * "weak"   - something parses as a reward row but is not laid out like the panel.
 *            Enough for a hotkey press, where the user says the panel is there;
 *            never for an automatic scan.
 * "none"   - nothing parses at all.
 */
export function panelSignal(rows: SignalRow[]): "strong" | "weak" | "none" {
  if (rows.some((r) => normalize(r.text).includes(PANEL_TITLE))) return "strong";

  const aligned = alignedRows(rows).filter((r) => parseLine(r.text));
  const different = new Set(aligned.map((r) => normalize(r.text))).size;
  const marked = aligned.some(
    (r) => parseLine(r.text)!.explicitQuantity || looksLikeGemReward(r.text),
  );
  if (aligned.length * 2 >= rows.length && (different >= 3 || (different === 2 && marked))) {
    return "strong";
  }

  return rows.some((r) => parseLine(r.text)) ? "weak" : "none";
}
