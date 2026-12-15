import { describe, expect, it } from "vitest";

import {
  createManualIntentProvider,
  defaultGestureMap,
  defaultVoiceVocabulary,
  type GestureEvent,
  gestureToIntent,
  type InputIntent,
  inputIntents,
  intentKeys,
  matchVoiceIntent,
  MAX_ITEMS_PER_RING,
  normalizeIntentTarget,
  polarAngles,
  polarRadius,
} from "./spatial";

type Point = readonly [number, number];

function pointAt(angle: number, radius: number): Point {
  const radians = (angle * Math.PI) / 180;
  return [radius * Math.sin(radians), -radius * Math.cos(radians)];
}

function closestPair(points: readonly Point[]): number {
  return Math.min(
    ...points.flatMap((a, index) =>
      points.slice(index + 1).map((b) => Math.hypot(a[0] - b[0], a[1] - b[1])),
    ),
  );
}

function isWireGesture(value: unknown): value is GestureEvent {
  return (
    typeof value === "object" &&
    value !== null &&
    "kind" in value &&
    "phase" in value
  );
}

function fromWire(json: string): GestureEvent {
  const value: unknown = JSON.parse(json);
  if (!isWireGesture(value)) throw new Error("Not a gesture.");
  return value;
}

describe("intentKeys", () => {
  it("lists the keys that run each intent", () => {
    expect(intentKeys).toEqual({
      activate: ["Enter", " "],
      dismiss: ["Escape"],
      next: ["ArrowDown", "ArrowRight"],
      previous: ["ArrowUp", "ArrowLeft"],
    });
  });

  it("gives every intent a key and no key to two intents", () => {
    const keys = inputIntents.flatMap((intent) => intentKeys[intent]);
    expect(inputIntents.every((intent) => intentKeys[intent].length > 0)).toBe(
      true,
    );
    expect(new Set(keys).size).toBe(keys.length);
  });
});

describe("createManualIntentProvider", () => {
  const next: InputIntent = { intent: "next", source: "agent" };

  it("sends to every started listener", () => {
    const provider = createManualIntentProvider();
    const first: InputIntent[] = [];
    const second: InputIntent[] = [];
    provider.start((intent) => first.push(intent));
    provider.start((intent) => second.push(intent));
    provider.send(next);
    expect(first).toEqual([next]);
    expect(second).toEqual([next]);
  });

  it("emits nothing before start and nothing after stop", () => {
    const provider = createManualIntentProvider();
    const received: InputIntent[] = [];
    provider.send(next);
    const stop = provider.start((intent) => received.push(intent));
    provider.send(next);
    stop();
    provider.send(next);
    expect(received).toEqual([next]);
  });

  it("is safe to stop twice and never stops another listener", () => {
    const provider = createManualIntentProvider();
    const kept: InputIntent[] = [];
    const dropped: InputIntent[] = [];
    const stop = provider.start((intent) => dropped.push(intent));
    provider.start((intent) => kept.push(intent));
    stop();
    stop();
    provider.send(next);
    expect(dropped).toEqual([]);
    expect(kept).toEqual([next]);
  });

  it("lets a listener stop itself while a send is running", () => {
    const provider = createManualIntentProvider();
    const received: string[] = [];
    const stop = provider.start(() => {
      received.push("once");
      stop();
    });
    provider.start(() => received.push("always"));
    provider.send(next);
    provider.send(next);
    expect(received).toEqual(["once", "always", "always"]);
  });

  it("starts the same function twice as two listeners", () => {
    const provider = createManualIntentProvider();
    const received: InputIntent[] = [];
    const emit = (intent: InputIntent): void => {
      received.push(intent);
    };
    const stopFirst = provider.start(emit);
    provider.start(emit);
    stopFirst();
    provider.send(next);
    expect(received).toEqual([next]);
  });
});

describe("gestureToIntent", () => {
  it("maps a finished gesture to an intent from the gesture source", () => {
    expect(gestureToIntent({ kind: "pinch", phase: "end" })).toEqual({
      intent: "activate",
      source: "gesture",
    });
    expect(gestureToIntent({ kind: "grab", phase: "end" })).toEqual({
      intent: "dismiss",
      source: "gesture",
    });
  });

  it.each([
    ["right", "next"],
    ["down", "next"],
    ["left", "previous"],
    ["up", "previous"],
  ] as const)("maps a swipe %s to %s", (direction, intent) => {
    expect(
      gestureToIntent({ direction, kind: "swipe", phase: "end" })?.intent,
    ).toBe(intent);
  });

  it.each(
    (["grab", "pinch", "swipe"] as const).flatMap((kind) =>
      (["cancel", "start", "update"] as const).map(
        (phase) => [kind, phase] as const,
      ),
    ),
  )("yields nothing for a %s that is in phase %s", (kind, phase) => {
    expect(
      gestureToIntent({ direction: "right", kind, phase }),
    ).toBeUndefined();
  });

  it("yields nothing for a swipe without a direction", () => {
    expect(gestureToIntent({ kind: "swipe", phase: "end" })).toBeUndefined();
  });

  it("passes the target through and leaves the key out when absent", () => {
    expect(
      gestureToIntent({ kind: "pinch", phase: "end", target: "Copy" }),
    ).toEqual({ intent: "activate", source: "gesture", target: "Copy" });
    expect(
      "target" in (gestureToIntent({ kind: "pinch", phase: "end" }) ?? {}),
    ).toBe(false);
  });

  it("uses the map it is given", () => {
    const map = {
      grab: "next",
      pinch: "dismiss",
      swipe: {
        down: "activate",
        left: "activate",
        right: "activate",
        up: "activate",
      },
    } as const;
    expect(gestureToIntent({ kind: "pinch", phase: "end" }, map)?.intent).toBe(
      "dismiss",
    );
    expect(
      gestureToIntent({ direction: "up", kind: "swipe", phase: "end" }, map)
        ?.intent,
    ).toBe("activate");
  });

  it.each([
    '{"kind":"constructor","phase":"end"}',
    '{"kind":"__proto__","phase":"end"}',
    '{"direction":"constructor","kind":"swipe","phase":"end"}',
    '{"direction":"toString","kind":"swipe","phase":"end"}',
    '{"kind":"pinch","phase":"released"}',
  ])("fails closed on the wire event %s", (json) => {
    expect(gestureToIntent(fromWire(json))).toBeUndefined();
  });

  it("maps every gesture to one of the four intents", () => {
    const mapped = [
      defaultGestureMap.grab,
      defaultGestureMap.pinch,
      ...Object.values(defaultGestureMap.swipe),
    ];
    expect(mapped.every((name) => inputIntents.includes(name))).toBe(true);
  });
});

describe("matchVoiceIntent", () => {
  const accepted: readonly (readonly [string, InputIntent])[] = [
    ["next", { intent: "next", source: "voice" }],
    ["Next.", { intent: "next", source: "voice" }],
    ["  NEXT!  ", { intent: "next", source: "voice" }],
    ["previous", { intent: "previous", source: "voice" }],
    ["close", { intent: "dismiss", source: "voice" }],
    ["Cancel", { intent: "dismiss", source: "voice" }],
    ["dismiss", { intent: "dismiss", source: "voice" }],
    ["select", { intent: "activate", source: "voice" }],
    ["activate", { intent: "activate", source: "voice" }],
    ["select Copy", { intent: "activate", source: "voice", target: "copy" }],
    ["Select  Copy.", { intent: "activate", source: "voice", target: "copy" }],
    [
      "choose Save as draft",
      { intent: "activate", source: "voice", target: "save as draft" },
    ],
    [
      "select, Don't save",
      { intent: "activate", source: "voice", target: "don't save" },
    ],
    [
      "select Don’t save",
      { intent: "activate", source: "voice", target: "don't save" },
    ],
    ["select next", { intent: "activate", source: "voice", target: "next" }],
  ];

  it.each(accepted)("accepts %j", (transcript, expected) => {
    expect(matchVoiceIntent(transcript)).toEqual(expected);
  });

  const rejected: readonly string[] = [
    "",
    "   ",
    "...",
    "please",
    "nxt",
    "nextt",
    "next please",
    "please next",
    "next next",
    "do not select copy",
    "don't select",
    "selection copy",
    "selected copy",
    "unselect",
    "select-copy",
    "closer",
    "enclose",
    "cancelled",
    "previously",
    "delete everything",
    "constructor",
    "toString",
    "__proto__",
  ];

  it.each(rejected)("rejects the near-miss %j", (transcript) => {
    expect(matchVoiceIntent(transcript)).toBeUndefined();
  });

  it("matches the whole utterance, so a phrase inside a sentence is ignored", () => {
    expect(matchVoiceIntent("I think the next one is fine")).toBeUndefined();
    expect(matchVoiceIntent("go to the next item")).toBeUndefined();
  });

  it("takes a target after an activate phrase and after no other", () => {
    expect(matchVoiceIntent("next copy")).toBeUndefined();
    expect(matchVoiceIntent("close copy")).toBeUndefined();
  });

  it("does not use the default vocabulary when given another", () => {
    const french = {
      activate: ["choisir"],
      dismiss: ["fermer"],
      next: ["suivant"],
      previous: ["précédent"],
    };
    expect(matchVoiceIntent("suivant", french)).toEqual({
      intent: "next",
      source: "voice",
    });
    expect(matchVoiceIntent("Choisir Copier", french)).toEqual({
      intent: "activate",
      source: "voice",
      target: "copier",
    });
    expect(matchVoiceIntent("précédent!", french)?.intent).toBe("previous");
    expect(matchVoiceIntent("next", french)).toBeUndefined();
  });

  it("reads a letter with a separate accent mark as the same word", () => {
    const french = { ...defaultVoiceVocabulary, previous: ["précédent"] };
    expect(matchVoiceIntent("précédent", french)?.intent).toBe("previous");
  });

  it("fails closed when a phrase belongs to two intents", () => {
    const clash = {
      activate: ["go"],
      dismiss: ["go"],
      next: ["next"],
      previous: ["previous"],
    };
    expect(matchVoiceIntent("go", clash)).toBeUndefined();
    expect(matchVoiceIntent("next", clash)?.intent).toBe("next");
  });

  it("fails closed when two activate phrases read one utterance as two targets", () => {
    const overlap = {
      activate: ["select", "select item"],
      dismiss: [],
      next: [],
      previous: [],
    };
    expect(matchVoiceIntent("select item copy", overlap)).toBeUndefined();
    expect(matchVoiceIntent("select copy", overlap)?.target).toBe("copy");
  });

  it("fails closed on empty phrases in a vocabulary", () => {
    const blank = {
      activate: [""],
      dismiss: [" . "],
      next: [],
      previous: [],
    };
    expect(matchVoiceIntent("", blank)).toBeUndefined();
    expect(matchVoiceIntent("anything", blank)).toBeUndefined();
  });

  it("accepts the same phrase twice for one intent", () => {
    const repeated = {
      activate: ["select", "select"],
      dismiss: [],
      next: [],
      previous: [],
    };
    expect(matchVoiceIntent("select", repeated)?.intent).toBe("activate");
  });

  it("gives every intent a phrase and no phrase to two intents by default", () => {
    const phrases = inputIntents.flatMap(
      (intent) => defaultVoiceVocabulary[intent],
    );
    expect(
      inputIntents.every((intent) => defaultVoiceVocabulary[intent].length > 0),
    ).toBe(true);
    expect(new Set(phrases).size).toBe(phrases.length);
  });
});

describe("normalizeIntentTarget", () => {
  it.each([
    ["Copy", "copy"],
    ["  Copy.  ", "copy"],
    ["Save   as\tdraft", "save as draft"],
    ["Don't save", "don't save"],
    ["Don’t save", "don't save"],
    ["Café", "café"],
    ["", ""],
    ["...", ""],
  ])("turns %j into %j", (text, expected) => {
    expect(normalizeIntentTarget(text)).toBe(expected);
  });

  it.each([
    ["a soft hyphen", "Co­py", "copy"],
    ["a zero width space", "Co​py", "copy"],
    ["a zero width joiner", "Co‍py", "copy"],
    ["a zero width non-joiner", "Co‌py", "copy"],
    ["a word joiner and a byte order mark", "⁠Copy﻿", "copy"],
    ["a variation selector", "Copy️", "copy"],
    ["a Hangul filler", "Coㅤpy", "copy"],
    ["an ignorable between a letter and its mark", "e‍́", "é"],
    ["fullwidth letters", "Ｃｏｐｙ", "copy"],
    ["a ligature", "ﬁle", "file"],
    ["a circled number", "Step ①", "step 1"],
    ["a roman numeral", "Ⅳ", "iv"],
    ["an ignorable inside a word with a hyphen", "built­-in", "built-in"],
  ])("ignores what a reader does not see: %s", (_name, text, expected) => {
    expect(normalizeIntentTarget(text)).toBe(expected);
  });

  it("matches a label that hides characters with a spoken target", () => {
    const label = "Co\u200Bpy";
    expect(matchVoiceIntent("select copy")?.target).toBe(
      normalizeIntentTarget(label),
    );
    expect(matchVoiceIntent("select Ｃｏｐｙ")?.target).toBe("copy");
  });

  it("gives a label and a spoken target the same form", () => {
    const label = "Don’t save";
    const heard = matchVoiceIntent("Select, don't save!");
    expect(heard?.target).toBe(normalizeIntentTarget(label));
  });

  it.each([
    "Select Don’t Save.",
    "Ｃｏ\u00ADpy ﬁle",
    "İstanbul ǅ ẞ K",
    "e\u200D\u0301 Ⅳ ①",
  ])("is a fixed point for %j", (text) => {
    const once = normalizeIntentTarget(text);
    expect(normalizeIntentTarget(once)).toBe(once);
  });
});

describe("polarAngles", () => {
  it("is empty for no items", () => {
    expect(polarAngles({ count: 0 })).toEqual([]);
  });

  it("puts one item at the start angle", () => {
    expect(polarAngles({ count: 1 })).toEqual([0]);
    expect(polarAngles({ count: 1, startAngle: 45 })).toEqual([45]);
  });

  it("spreads a full circle evenly, clockwise from the top", () => {
    expect(polarAngles({ count: 4 })).toEqual([0, 90, 180, 270]);
    expect(polarAngles({ count: 3, startAngle: 90 })).toEqual([90, 210, 330]);
  });

  it("gives each item an equal share of a partial sweep", () => {
    expect(polarAngles({ count: 3, sweep: 180 })).toEqual([0, 60, 120]);
  });

  it("runs counter-clockwise for a negative sweep", () => {
    expect(polarAngles({ count: 4, sweep: -360 })).toEqual([
      0, -90, -180, -270,
    ]);
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects the count %s",
    (count) => {
      expect(() => polarAngles({ count })).toThrow(RangeError);
    },
  );

  it.each([0, 361, -361, Number.NaN, Number.POSITIVE_INFINITY])(
    "rejects the sweep %s",
    (sweep) => {
      expect(() => polarAngles({ count: 3, sweep })).toThrow(RangeError);
    },
  );

  it.each([Number.NaN, Number.POSITIVE_INFINITY, Number.NEGATIVE_INFINITY])(
    "rejects the start angle %s",
    (startAngle) => {
      expect(() => polarAngles({ count: 3, startAngle })).toThrow(RangeError);
      expect(() => polarAngles({ count: 0, startAngle })).toThrow(RangeError);
    },
  );

  it("holds eight items in a ring", () => {
    expect(MAX_ITEMS_PER_RING).toBe(8);
    expect(polarAngles({ count: MAX_ITEMS_PER_RING })).toHaveLength(8);
  });
});

describe("polarRadius", () => {
  it("is 0 when there is no neighbour to keep apart", () => {
    expect(polarRadius({ count: 0, targetMin: 44 })).toBe(0);
    expect(polarRadius({ count: 1, targetMin: 44 })).toBe(0);
  });

  it("puts two items on opposite sides, one distance apart", () => {
    expect(polarRadius({ count: 2, gap: 6, targetMin: 44 })).toBeCloseTo(25, 9);
  });

  it("puts four items on a square whose side is the distance", () => {
    expect(polarRadius({ count: 4, targetMin: 10 })).toBeCloseTo(
      10 / Math.SQRT2,
      9,
    );
  });

  it("treats gap as 0 when omitted", () => {
    expect(polarRadius({ count: 4, targetMin: 10 })).toBe(
      polarRadius({ count: 4, gap: 0, targetMin: 10 }),
    );
  });

  it("grows with the gap and with the target", () => {
    const base = polarRadius({ count: 6, targetMin: 44 });
    expect(polarRadius({ count: 6, gap: 8, targetMin: 44 })).toBeGreaterThan(
      base,
    );
    expect(polarRadius({ count: 6, targetMin: 60 })).toBeGreaterThan(base);
  });

  it("grows with the count", () => {
    const radii = Array.from({ length: MAX_ITEMS_PER_RING - 1 }, (_, index) =>
      polarRadius({ count: index + 2, targetMin: 44 }),
    );
    expect([...radii].sort((a, b) => a - b)).toEqual(radii);
    expect(new Set(radii).size).toBe(radii.length);
  });

  const cases = Array.from(
    { length: MAX_ITEMS_PER_RING },
    (_, index) => index + 1,
  ).flatMap((count) =>
    [360, 270, 180, 90, 30, -360, -120].flatMap((sweep) =>
      [24, 44, 60].flatMap((targetMin) =>
        [0, 4, 12].flatMap((gap) =>
          [0, 37, -90].map((startAngle) => ({
            count,
            gap,
            startAngle,
            sweep,
            targetMin,
          })),
        ),
      ),
    ),
  );

  function slack(ring: (typeof cases)[number]): number {
    const radius = polarRadius(ring);
    const points = polarAngles(ring).map((angle) => pointAt(angle, radius));
    return closestPair(points) - (ring.targetMin + ring.gap);
  }

  it("keeps every pair of items at least targetMin + gap apart, for 1 to 8 items", () => {
    expect(cases.length).toBeGreaterThan(1000);
    expect(cases.filter((ring) => slack(ring) < -1e-9)).toEqual([]);
  });

  it("is the smallest such radius: the closest pair sits exactly one distance apart", () => {
    const loose = cases.filter(
      (ring) => ring.count >= 2 && Math.abs(slack(ring)) > 1e-9,
    );
    expect(loose).toEqual([]);
  });

  it.each([
    [{ count: -1, targetMin: 44 }],
    [{ count: 2.5, targetMin: 44 }],
    [{ count: 3, sweep: 0, targetMin: 44 }],
    [{ count: 3, sweep: 400, targetMin: 44 }],
    [{ count: 3, targetMin: -1 }],
    [{ count: 3, targetMin: Number.NaN }],
    [{ count: 3, targetMin: Number.POSITIVE_INFINITY }],
    [{ count: 3, gap: -50, targetMin: 44 }],
    [{ count: 1, targetMin: -1 }],
  ])("rejects %j", (input) => {
    expect(() => polarRadius(input)).toThrow(RangeError);
  });
});
