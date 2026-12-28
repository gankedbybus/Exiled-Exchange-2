import { describe, expect, it } from "vitest";
import {
  exampleStake,
  findFlips,
  flipResult,
  nextTrade,
  type PairRate,
} from "@/web/currency-flip/flip-math";

const ITEM = "Call of the Shadows";
const VALUES: Record<string, number> = {
  "Divine Orb": 1,
  "Chaos Orb": 1 / 26.5,
  "Exalted Orb": 1 / 299,
};
const valueOf = (name: string): number | undefined => VALUES[name];

const rate = (
  wantAmount: number,
  want: string,
  haveAmount: number,
  have: string,
): PairRate => ({ want, have, wantAmount, haveAmount });

const PER_CHAOS = rate(2, ITEM, 1, "Chaos Orb");
const PER_DIVINE = rate(1, "Divine Orb", 50, ITEM);

describe("findFlips", () => {
  it("gives the margins of the calculator's own example, the best first", () => {
    const [best, ...others] = findFlips(ITEM, [PER_CHAOS, PER_DIVINE], valueOf);
    expect(best).toMatchObject({ start: "Chaos Orb", end: "Divine Orb" });
    expect(best.bought).toBeCloseTo(2);
    expect(best.sold).toBeCloseTo(0.04);
    expect(best.back).toBeCloseTo(1.06);
    expect(best.margin).toBeCloseTo(0.06);
    // Nobody read what the item costs in Divine Orbs, or what it sells for in Chaos Orbs
    expect(others).toEqual([]);
  });

  it("ranks both ways round when all four directions were read", () => {
    const back = [
      rate(45, ITEM, 1, "Divine Orb"),
      rate(1, "Chaos Orb", 2.1, ITEM),
    ];
    const flips = findFlips(ITEM, [PER_CHAOS, PER_DIVINE, ...back], valueOf);
    expect(flips.map(({ start }) => start)).toEqual([
      "Chaos Orb",
      "Divine Orb",
    ]);
    expect(flips[1].margin).toBeCloseTo(45 / 2.1 / 26.5 - 1);
  });

  it("gives none from two purchases or two sales", () => {
    const purchase = rate(45, ITEM, 1, "Divine Orb");
    expect(findFlips(ITEM, [PER_CHAOS, purchase], valueOf)).toEqual([]);
    const sale = rate(1, "Chaos Orb", 2.1, ITEM);
    expect(findFlips(ITEM, [PER_DIVINE, sale], valueOf)).toEqual([]);
  });

  it("turns the currency back with its own ratio, else the opposite one, else the price file's", () => {
    const own = rate(24, "Chaos Orb", 1, "Divine Orb");
    const opposite = rate(1, "Divine Orb", 25, "Chaos Orb");
    const legs = [PER_CHAOS, PER_DIVINE];
    const backWith = (...base: PairRate[]) => {
      const [flip] = findFlips(ITEM, [...legs, ...base], valueOf);
      return [flip.baseSource, Number(flip.back.toFixed(4))];
    };
    expect(backWith(opposite, own)).toEqual(["read", 0.96]);
    expect(backWith(opposite)).toEqual(["opposite", 1]);
    expect(backWith()).toEqual(["hourly", 1.06]);
  });

  it("gives none with one ratio, or without any rate between the currencies", () => {
    expect(findFlips(ITEM, [PER_CHAOS], valueOf)).toEqual([]);
    expect(findFlips(ITEM, [PER_CHAOS, PER_DIVINE], () => undefined)).toEqual(
      [],
    );
  });
});

describe("flipResult", () => {
  it.each([
    [-0.01, "loss"],
    [0, "loss"],
    [0.02, "marginal"],
    [0.03, "worth-it"],
    [0.5, "check"],
  ])("names a margin of %d %s", (margin, result) => {
    expect(flipResult({ margin })).toBe(result);
  });
});

describe("exampleStake", () => {
  it.each([
    [2, 0.04, 50],
    [2, 0.02, 50],
    [3, 5, 1],
    [0.004, 0.1, 500],
  ])("buys %s and sells for %s: %s", (bought, sold, stake) => {
    const flip = { start: "a", item: "b", end: "c", back: 1, margin: 0 };
    expect(exampleStake({ ...flip, bought, sold, baseSource: "read" })).toBe(
      stake,
    );
  });
});

describe("nextTrade", () => {
  it("asks for the trade that is missing, with another currency", () => {
    expect(nextTrade(ITEM, [PER_CHAOS])).toEqual({
      side: "sell",
      currencies: ["Divine Orb", "Exalted Orb"],
    });
    expect(nextTrade(ITEM, [PER_DIVINE])).toEqual({
      side: "buy",
      currencies: ["Chaos Orb", "Exalted Orb"],
    });
  });
});
