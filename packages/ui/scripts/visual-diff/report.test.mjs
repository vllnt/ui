import assert from "node:assert/strict";
import { test } from "node:test";

import {
  annotations,
  COMMENT_MARKER,
  commentMode,
  compare,
  contactSheetHtml,
  emptySummary,
  markUnstable,
  mergeSummaries,
  shardStates,
  shots,
  toMarkdown,
  verdict,
} from "./report.mjs";

const passed = (title, attempts = 1) => ({ attempts, images: {}, message: "", status: "passed", title });
const differs = (title, pixels, images = {}) => ({
  attempts: 3,
  images,
  message: `Error: expect(page).toHaveScreenshot(expected) failed\n\n  ${pixels} pixels (ratio 0.01 of all image pixels) are different.`,
  status: "failed",
  title,
});
const broken = (title) => ({
  attempts: 1,
  images: {},
  message: "Error: The story did not render: Storybook shows its error screen.\n    at render",
  status: "failed",
  title,
});
const allShards = (states) => states.map((state, index) => ({ shard: index + 1, state }));

const BUTTON = "button--primary light";
const CARD = "card--default dark hover";

test("shots() reads the last attempt and its before, after and diff images", () => {
  const report = {
    suites: [
      {
        specs: [],
        suites: [
          {
            specs: [
              {
                tests: [
                  {
                    results: [
                      { status: "failed" },
                      {
                        attachments: [
                          { name: "button--primary--light-expected.png", path: "/r/a-expected.png" },
                          { name: "button--primary--light-actual.png", path: "/r/a-actual.png" },
                          { name: "button--primary--light-diff.png", path: "/r/a-diff.png" },
                          { name: "trace", path: "/r/trace.zip" },
                        ],
                        error: { message: "\u001B[31m12 pixels (ratio 0.01\u001B[39m" },
                        status: "failed",
                      },
                    ],
                  },
                ],
                title: BUTTON,
              },
            ],
          },
        ],
      },
    ],
  };
  assert.deepEqual(shots(report), [
    {
      attempts: 2,
      images: { actual: "/r/a-actual.png", diff: "/r/a-diff.png", expected: "/r/a-expected.png" },
      message: "12 pixels (ratio 0.01",
      status: "failed",
      title: BUTTON,
    },
  ]);
});

test("no change: every shot the same passes, and a clean PR gets no new comment", () => {
  const summary = compare([passed(BUTTON), passed(CARD)], [passed(BUTTON), passed(CARD, 2)]);
  assert.equal(summary.same, 2);
  assert.deepEqual(summary.retried, [{ title: CARD }]);
  assert.deepEqual(verdict(summary), { approvable: false, exit: 0, kind: "same" });
  assert.equal(commentMode(summary), "update");
  assert.deepEqual(annotations(summary), []);
  assert.match(toMarkdown(summary), /No visual change: every shot is pixel-identical/);
});

test("tiny differences pass and are listed only in the job summary", () => {
  const summary = compare([passed(BUTTON)], [differs(BUTTON, 2)]);
  assert.deepEqual(summary.tiny, [{ detail: "2 px", images: {}, title: BUTTON }]);
  assert.equal(verdict(summary).exit, 0);
  assert.match(toMarkdown(summary), /### Tiny \(≤ 3 px, not failing\) \(1\)/);
  assert.doesNotMatch(toMarkdown(summary, { full: false }), /### Tiny/);
});

test("a real change with a stable base stays changed, and the label approves it", () => {
  const images = { actual: "h.png", diff: "d.png", expected: "b.png" };
  const before = compare([passed(BUTTON)], [differs(BUTTON, 480, images)]);
  // The base re-shoot matched the first base capture.
  const summary = markUnstable(before, [passed(BUTTON)]);
  assert.deepEqual(summary, before);
  assert.deepEqual(summary.changed, [{ detail: "480 px", images, title: BUTTON }]);
  assert.deepEqual(verdict(summary), { approvable: true, exit: 1, kind: "changed" });
  assert.deepEqual(verdict(summary, { approved: true }), { approvable: true, exit: 0, kind: "approved" });
  assert.equal(commentMode(summary), "create");
  const [error] = annotations(summary);
  assert.match(error, /^::error::Shots differ from the base build: button--primary\./);
  assert.match(annotations(summary, { approved: true })[0], /^::notice::.*approved/);
  const comment = toMarkdown(summary, { full: false, runUrl: "https://run", sheetUrl: "https://sheet" });
  assert.ok(comment.startsWith(`${COMMENT_MARKER}\n`));
  assert.match(comment, /\*\*1 shot\(s\) differ from the base build\.\*\* If every change is intended, add the `visual-change-approved` label/);
  assert.match(comment, /\| `button--primary` \| light \| `480 px` \|/);
  assert.match(comment, /\[Contact sheet\]\(https:\/\/sheet\)/);
  assert.match(comment, /\[Workflow run\]\(https:\/\/run\)/);
  assert.match(toMarkdown(summary, { approved: true }), /\*\*Approved:\*\* 1 shot\(s\)/);
});

test("a removed story is a change the label can approve; a new one passes", () => {
  const fresh = { ...passed("chip--new light"), message: "A snapshot doesn't exist at /x", status: "failed" };
  const summary = compare([passed(BUTTON)], [fresh]);
  assert.deepEqual(summary.removed, [{ title: BUTTON }]);
  assert.deepEqual(summary.new, [{ title: "chip--new light" }]);
  assert.equal(verdict(summary).kind, "changed");
});

test("an unstable base is its own result that the label cannot approve, naming the story", () => {
  const before = compare(
    [passed(BUTTON), passed(CARD)],
    [differs(BUTTON, 480), differs(CARD, 77)],
  );
  const recheckImages = { actual: "b2.png", diff: "bd.png", expected: "b1.png" };
  const summary = markUnstable(before, [passed(BUTTON), differs(CARD, 64, recheckImages)]);
  assert.deepEqual(summary.changed.map((row) => row.title), [BUTTON]);
  assert.deepEqual(summary.unstable, [
    { detail: "base differs from itself by 64 px", images: recheckImages, title: CARD },
  ]);
  for (const approved of [false, true]) {
    assert.deepEqual(verdict(summary, { approved }), { approvable: false, exit: 4, kind: "unstable" });
  }
  const lines = annotations(summary, { approved: true });
  assert.equal(lines.length, 1);
  assert.match(lines[0], /^::error::Unstable: card--default\. .*label cannot approve this/);
  const markdown = toMarkdown(summary, { approved: true });
  assert.match(markdown, /### Unstable \(cannot be approved\) \(1\)/);
  assert.match(markdown, /\| `card--default` \| dark hover \| `base differs from itself by 64 px` \|/);
  assert.equal(commentMode(summary), "create");
});

test("a base re-shoot within TINY_PIXELS of the first keeps a real change approvable", () => {
  const before = compare([passed(BUTTON), passed(CARD)], [differs(BUTTON, 480), differs(CARD, 480)]);
  // 1 px and 3 px of glyph jitter between the two base captures: still stable.
  const summary = markUnstable(before, [differs(BUTTON, 1), differs(CARD, 3)]);
  assert.deepEqual(summary, before);
  assert.deepEqual(verdict(summary, { approved: true }), { approvable: true, exit: 0, kind: "approved" });
  // 4 px is past the jitter allowance: unstable.
  const wobbly = markUnstable(before, [differs(BUTTON, 4), passed(CARD)]);
  assert.deepEqual(wobbly.unstable.map((row) => row.title), [BUTTON]);
  assert.equal(verdict(wobbly, { approved: true }).exit, 4);
  // A size change between base captures has no pixel count: unstable.
  const resized = { ...differs(BUTTON, 0), message: "Expected an image 1024px by 720px, received 1024px by 744px." };
  assert.equal(markUnstable(before, [resized, passed(CARD)]).unstable.length, 1);
});

test("render-error text cannot inject links, mentions or HTML into the comment", () => {
  const summary = compare(
    [passed(BUTTON)],
    [{ ...broken(BUTTON), message: "Error: see [here](https://evil.example) @someone <img src=x onerror=alert(1)> `tick` | pipe" }],
  );
  const comment = toMarkdown(summary, { full: false });
  const row = comment.split("\n").find((line) => line.startsWith("| `button--primary`"));
  assert.equal(
    row,
    "| `button--primary` | light | `Error: see [here](https://evil.example) @someone <img src=x onerror=alert(1)> 'tick' \\| pipe` |",
  );
});

test("a base re-shoot that fails to render also marks the shot unstable", () => {
  const before = compare([passed(BUTTON)], [differs(BUTTON, 480)]);
  const summary = markUnstable(before, [broken(BUTTON)]);
  assert.match(summary.unstable[0].detail, /^base re-shoot failed: Error: The story did not render/);
});

test("a story that failed to render cannot be approved, and the error names it", () => {
  // The head of BUTTON throws; the base of CARD threw, so its head shot has nothing to match.
  const noBase = { ...passed(CARD), message: "x", status: "failed" };
  const summary = compare([passed(BUTTON), broken(CARD)], [broken(BUTTON), noBase]);
  assert.deepEqual(summary.errors, [
    { reason: "Error: The story did not render: Storybook shows its error screen.", title: BUTTON },
    { reason: "base: Error: The story did not render: Storybook shows its error screen.", title: CARD },
  ]);
  assert.deepEqual(verdict(summary, { approved: true }), { approvable: false, exit: 3, kind: "errors" });
  assert.match(annotations(summary)[0], /^::error::Failed to render: button--primary, card--default\./);
  assert.match(toMarkdown(summary), /### Failed to render \(2\)/);
});

test("a cancelled shard reads as cancelled, not failed, and leaves the comment alone", () => {
  const reported = new Map([
    [1, { hasSummary: true, status: "success" }],
    [2, { hasSummary: false, status: "cancelled" }],
  ]);
  const shards = shardStates(3, reported, "cancelled");
  assert.deepEqual(shards, allShards(["success", "cancelled", "cancelled"]));
  const summary = { ...mergeSummaries([compare([passed(BUTTON)], [differs(BUTTON, 480)])]), shards };
  assert.deepEqual(verdict(summary, { approved: true }), { approvable: false, exit: 5, kind: "cancelled" });
  assert.equal(commentMode(summary), "none");
  const lines = annotations(summary);
  assert.match(lines[0], /^::error::Visual Diff was cancelled: shard 2, 3 did not finish\./);
  assert.equal(lines.length, 1);
  const markdown = toMarkdown(summary);
  assert.match(markdown, /\*\*Cancelled:\*\* some shards did not finish/);
  assert.match(markdown, /Shards: 1 success · 2 cancelled · 3 cancelled/);
});

test("a failed or silent shard is incomplete, not cancelled", () => {
  const reported = new Map([
    [1, { hasSummary: false, status: "failure" }],
    [2, { hasSummary: false, status: "success" }],
  ]);
  const shards = shardStates(3, reported, "failure");
  assert.deepEqual(shards, allShards(["failure", "missing", "missing"]));
  const summary = { ...emptySummary(), shards };
  assert.deepEqual(verdict(summary), { approvable: false, exit: 2, kind: "incomplete" });
  assert.match(annotations(summary)[0], /^::error::A visual diff shard did not finish: 1 \(failure\), 2 \(missing\), 3 \(missing\)\./);
  assert.equal(commentMode(summary), "create");
});

test("merged shards add up, and all-success shards do not block", () => {
  const one = compare([passed(BUTTON)], [differs(BUTTON, 480)]);
  const two = compare([passed(CARD)], [passed(CARD)]);
  const summary = { ...mergeSummaries([one, two]), shards: allShards(["success", "success"]) };
  assert.equal(summary.same, 1);
  assert.equal(summary.changed.length, 1);
  assert.equal(verdict(summary).kind, "changed");
  assert.doesNotMatch(toMarkdown(summary), /Shards:/);
});

test("the comment caps each table and escapes pipes", () => {
  const summary = emptySummary();
  for (let index = 0; index < 40; index++) {
    summary.changed.push({ detail: "a | b", title: `story-${index}--x light` });
  }
  const comment = toMarkdown(summary, { full: false });
  assert.equal(comment.match(/^\| `story-/gm).length, 30);
  assert.match(comment, /…and 10 more: see the job summary\./);
  assert.match(comment, /`a \\\| b`/);
  assert.equal(toMarkdown(summary).match(/^\| `story-/gm).length, 40);
});

test("the contact sheet shows base, head and diff per shot and escapes text", () => {
  const summary = {
    ...emptySummary(),
    changed: [{ detail: "480 px", images: { actual: "img/h.png", diff: "img/d.png", expected: "img/b.png" }, title: BUTTON }],
    unstable: [{ detail: "<64 px>", images: { actual: "img/b2.png", expected: "img/b1.png" }, title: CARD }],
  };
  const html = contactSheetHtml(summary);
  assert.match(html, /<h2>Changed \(1\)<\/h2>/);
  assert.match(html, /<img loading="lazy" src="img\/b\.png" alt="Base">.*src="img\/h\.png" alt="Head">.*src="img\/d\.png" alt="Diff">/);
  assert.match(html, /<h2>Unstable: two base captures differ \(1\)<\/h2>/);
  assert.match(html, /&lt;64 px&gt;/);
  assert.match(html, /Diff: no image/);
});
