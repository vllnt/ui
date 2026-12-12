import { createRef, useState } from "react";

import { fireEvent, render, screen } from "@testing-library/react";
import type { AgentUiEventV1, Json } from "@vllnt/ui-core/agent";
import { describe, expect, it, vi } from "vitest";

import {
  acknowledgeApproval,
  type ResumeRequest,
} from "./__tests__/approval-request-acknowledgement";
import { ApprovalRequestHost } from "./__tests__/approval-request-host";
import {
  ApprovalRequest,
  type ApprovalRequestPlacement,
  type ApprovalRequestRisk,
  type ApprovalRequestStatus,
} from "./approval-request";

const RISKS: readonly ApprovalRequestRisk[] = ["low", "medium", "high"];
const PLACEMENTS: readonly ApprovalRequestPlacement[] = [
  "inline",
  "hud",
  "dialog",
];
const STATUSES: readonly ApprovalRequestStatus[] = [
  "pending",
  "approved",
  "denied",
  "expired",
];
const RESOLVED: readonly ApprovalRequestStatus[] = [
  "approved",
  "denied",
  "expired",
];

const RISK_WORDS: Record<ApprovalRequestRisk, string> = {
  high: "High risk",
  low: "Low risk",
  medium: "Medium risk",
};
const STATUS_WORDS: Record<ApprovalRequestStatus, string> = {
  approved: "Approved",
  denied: "Denied",
  expired: "Expired",
  pending: "Pending",
};

function renderRequest(
  props: Partial<React.ComponentProps<typeof ApprovalRequest>> = {},
) {
  const onApprove = vi.fn();
  const onDeny = vi.fn();
  const view = render(
    <ApprovalRequest
      action="pnpm db:migrate"
      onApprove={onApprove}
      onDeny={onDeny}
      title="Run migration"
      {...props}
    />,
  );
  return { onApprove, onDeny, ...view };
}

describe("ApprovalRequest", () => {
  describe("pending", () => {
    it("renders Approve and Deny buttons that call their handlers", () => {
      const { onApprove, onDeny } = renderRequest();
      fireEvent.click(screen.getByRole("button", { name: "Approve" }));
      expect(onApprove).toHaveBeenCalledTimes(1);
      expect(onDeny).not.toHaveBeenCalled();
      fireEvent.click(screen.getByRole("button", { name: "Deny" }));
      expect(onDeny).toHaveBeenCalledTimes(1);
      expect(onApprove).toHaveBeenCalledTimes(1);
    });

    it("renders buttons as type=button so a host form never submits", () => {
      renderRequest();
      expect(screen.getByRole("button", { name: "Approve" })).toHaveAttribute(
        "type",
        "button",
      );
      expect(screen.getByRole("button", { name: "Deny" })).toHaveAttribute(
        "type",
        "button",
      );
    });

    it("uses defaults when only the required props are passed", () => {
      renderRequest();
      expect(screen.getByText("Low risk")).toBeVisible();
      expect(screen.getByText("Pending")).toBeVisible();
      expect(screen.getByRole("button", { name: "Approve" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Deny" })).toBeVisible();
      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
      expect(screen.getAllByRole("button")).toHaveLength(2);
    });

    it("disables the buttons and the checkbox with the disabled prop", () => {
      renderRequest({
        disabled: true,
        remember: { label: "Always allow this command" },
      });
      expect(screen.getByRole("button", { name: "Approve" })).toBeDisabled();
      expect(screen.getByRole("button", { name: "Deny" })).toBeDisabled();
      expect(screen.getByRole("checkbox")).toBeDisabled();
    });
  });

  describe("resolved", () => {
    it.each(RESOLVED)("%s shows the status word and no buttons", (status) => {
      const { onApprove, onDeny } = renderRequest({ status });
      expect(screen.getByText(STATUS_WORDS[status])).toBeVisible();
      expect(screen.queryByText("Pending")).not.toBeInTheDocument();
      expect(screen.queryByRole("button")).not.toBeInTheDocument();
      expect(onApprove).not.toHaveBeenCalled();
      expect(onDeny).not.toHaveBeenCalled();
    });

    it.each(RESOLVED)("%s hides the remember checkbox", (status) => {
      renderRequest({
        remember: { label: "Always allow this command" },
        status,
      });
      expect(screen.queryByRole("checkbox")).not.toBeInTheDocument();
      expect(
        screen.queryByText("Always allow this command"),
      ).not.toBeInTheDocument();
    });
  });

  describe("host-confirmed interrupts", () => {
    it.each([
      {
        mismatch: "another interrupt",
        response: { interruptId: "export-2" },
      },
      {
        mismatch: "different edit input",
        response: {
          decision: { action: "edit", input: { filename: "other.csv" } },
        },
      },
    ] satisfies { mismatch: string; response: Partial<ResumeRequest> }[])(
      "keeps the current filename after an acknowledgement with $mismatch",
      async ({ response }) => {
        render(
          <ApprovalRequestHost
            editable
            onDecision={(request) => {
              return Promise.resolve(
                acknowledgeApproval({ ...request, ...response }),
              );
            }}
          />,
        );
        const editor = screen.getByRole("textbox", { name: "Nom du fichier" });
        fireEvent.change(editor, { target: { value: "rapport-final.csv" } });
        fireEvent.click(
          screen.getByRole("button", { name: "Enregistrer le nom" }),
        );

        expect(await screen.findByText("En attente")).toBeVisible();
        expect(screen.getByRole("code")).toHaveTextContent(/^rapport\.csv$/);
        expect(editor).toHaveValue("rapport-final.csv");
      },
    );

    it("displays the confirmed filename from a hydrated acknowledgement", () => {
      render(
        <ApprovalRequestHost
          initialAcknowledgement={{
            action: "edit",
            input: { filename: "rapport-valide.csv" },
          }}
        />,
      );
      expect(screen.getByRole("status")).toHaveTextContent("Nom enregistre");
      expect(screen.getByRole("code")).toHaveTextContent(
        /^rapport-valide\.csv$/,
      );
    });

    type Resume = Extract<AgentUiEventV1, { type: "resume" }>;

    const envelope = { seq: 1, streamId: "approval-test", version: 1 } as const;
    const request = {
      action: "rapport.csv",
      actions: <button type="button">Retry</button>,
      interruptId: "current",
      onApprove: vi.fn(),
      onDeny: vi.fn(),
      title: "Export report",
    };

    it.each([
      { confirmed: "approve", pressed: "Deny" },
      { confirmed: "deny", pressed: "Approve" },
    ] satisfies { confirmed: "approve" | "deny"; pressed: string }[])(
      "keeps $pressed pending after an acknowledgement to $confirmed",
      ({ confirmed, pressed }) => {
        const { rerender } = render(<ApprovalRequest {...request} />);
        fireEvent.click(screen.getByRole("button", { name: pressed }));
        rerender(
          <ApprovalRequest
            {...request}
            acknowledgement={{
              decision: { action: confirmed },
              interruptId: "current",
            }}
          />,
        );
        expect(screen.getByRole("status")).toHaveTextContent("Pending");
        expect(screen.getByRole("button", { name: pressed })).toBeEnabled();
      },
    );

    it("only settles the submitted edit when all JSON input values match", () => {
      const submittedDecision: Resume["decision"] = {
        action: "edit",
        input: { filename: "updated.csv", options: [true, { format: "csv" }] },
      };
      const view = (decision: Resume["decision"]) => (
        <ApprovalRequest
          {...request}
          acknowledgement={{ decision, interruptId: "current" }}
          submittedDecision={submittedDecision}
        />
      );
      const { rerender } = render(
        view({
          action: "edit",
          input: { filename: "other.csv", options: [true, { format: "csv" }] },
        }),
      );
      expect(screen.getByRole("status")).toHaveTextContent("Pending");
      expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled();
      rerender(
        view({
          action: "edit",
          input: Object.fromEntries<Json>([
            ["options", [true, { format: "csv" }]],
            ["filename", "updated.csv"],
          ]),
        }),
      );
      expect(screen.getByRole("status")).toHaveTextContent("Edited");
    });

    it("keeps a rejected slot acknowledgement ignored until the host clears it", () => {
      const acknowledgement = {
        decision: { action: "edit", input: { filename: "final.csv" } },
        interruptId: "current",
      } as const;
      const { rerender } = render(
        <ApprovalRequest
          {...request}
          acknowledgement={acknowledgement}
          submittedDecision={{ action: "retry" }}
        />,
      );
      const status = screen.getByRole("status");
      expect(status).toHaveTextContent("Pending");
      rerender(
        <ApprovalRequest {...request} acknowledgement={acknowledgement} />,
      );
      expect(status).toHaveTextContent("Pending");

      const submittedDecision = acknowledgement.decision;
      rerender(
        <ApprovalRequest
          {...request}
          acknowledgement={{ ...acknowledgement }}
          submittedDecision={submittedDecision}
        />,
      );
      expect(status).toHaveTextContent("Pending");
      rerender(
        <ApprovalRequest {...request} submittedDecision={submittedDecision} />,
      );
      expect(status).toHaveTextContent("Pending");
      rerender(
        <ApprovalRequest
          {...request}
          acknowledgement={acknowledgement}
          submittedDecision={submittedDecision}
        />,
      );
      expect(status).toHaveTextContent("Edited");
    });

    it("blocks a second stock submission before disabled commits", () => {
      const onDeny = vi.fn();
      function Host() {
        const [disabled, setDisabled] = useState(false);
        return (
          <ApprovalRequest
            {...request}
            disabled={disabled}
            onApprove={() => {
              setDisabled(true);
              const deny = screen.getByRole("button", { name: "Deny" });
              expect(deny).toBeEnabled();
              deny.click();
            }}
            onDeny={onDeny}
          />
        );
      }

      render(<Host />);
      fireEvent.click(screen.getByRole("button", { name: "Approve" }));
      expect(screen.getByRole("button", { name: "Deny" })).toBeDisabled();
      expect(onDeny).not.toHaveBeenCalled();
    });

    it.each([
      { decision: { action: "edit", input: null }, word: "Edited" },
      { decision: { action: "retry" }, word: "Retried" },
    ] satisfies { decision: Resume["decision"]; word: string }[])(
      "uses a neutral word and a colored border for $word",
      ({ decision, word }) => {
        render(
          <ApprovalRequest
            {...request}
            acknowledgement={{ decision, interruptId: "current" }}
          />,
        );
        const badge = screen.getByRole("status");
        expect(badge).toHaveTextContent(word);
        expect(badge).toHaveClass("text-foreground", "border-success/40");
        expect(badge).not.toHaveClass("text-success");
      },
    );

    it("keeps actions pending after a callback and ignores legacy status and another interrupt's acknowledgement", () => {
      const { rerender } = render(<ApprovalRequest {...request} />);
      fireEvent.click(screen.getByRole("button", { name: "Approve" }));
      expect(request.onApprove).toHaveBeenCalledTimes(1);
      expect(screen.getByRole("status")).toHaveTextContent("Pending");

      const acknowledgement: Resume = {
        ...envelope,
        decision: { action: "approve" },
        interruptId: "previous",
        type: "resume",
      };
      rerender(
        <ApprovalRequest
          {...request}
          acknowledgement={acknowledgement}
          status="approved"
        />,
      );
      expect(screen.getByRole("status")).toHaveTextContent("Pending");
      expect(screen.getByRole("button", { name: "Retry" })).toBeEnabled();
    });

    const decisions: readonly [Resume["decision"], string][] = [
      [{ action: "approve" }, "Approved"],
      [{ action: "deny" }, "Denied"],
      [{ action: "cancel" }, "Cancelled"],
      [{ action: "edit", input: { filename: "updated.csv" } }, "Edited"],
      [{ action: "retry" }, "Retried"],
    ];

    it.each(decisions)(
      "shows the host-confirmed %j decision as %s",
      (decision, word) => {
        const acknowledgement: Resume = {
          ...envelope,
          decision,
          interruptId: "current",
          type: "resume",
        };
        render(
          <ApprovalRequest {...request} acknowledgement={acknowledgement} />,
        );
        expect(screen.getByRole("status")).toHaveTextContent(word);
        expect(screen.queryByRole("button")).not.toBeInTheDocument();
      },
    );

    it("leaves focus with a user who moved away before acknowledgement", () => {
      const view = (acknowledgement?: Resume) => (
        <>
          <ApprovalRequest {...request} acknowledgement={acknowledgement} />
          <button type="button">Next request</button>
        </>
      );
      const { rerender } = render(view());
      screen.getByRole("button", { name: "Approve" }).focus();
      const next = screen.getByRole("button", { name: "Next request" });
      next.focus();
      rerender(
        view({
          ...envelope,
          decision: { action: "approve" },
          interruptId: "current",
          type: "resume",
        }),
      );
      expect(next).toHaveFocus();
    });
  });

  describe("words", () => {
    it.each(RISKS)("shows the %s risk word", (risk) => {
      renderRequest({ risk });
      expect(screen.getByText(RISK_WORDS[risk])).toBeVisible();
    });

    it("exposes the status word as a status region", () => {
      renderRequest({ status: "approved" });
      expect(screen.getByRole("status")).toHaveTextContent("Approved");
    });

    it.each(
      RISKS.flatMap((risk) =>
        STATUSES.flatMap((status) =>
          PLACEMENTS.map((placement) => ({ placement, risk, status })),
        ),
      ),
    )(
      "carries a risk word and a status word for $risk / $status / $placement",
      ({ placement, risk, status }) => {
        renderRequest({ placement, risk, status });
        const group = screen.getByRole("group", { name: "Run migration" });
        expect(group).toHaveTextContent(RISK_WORDS[risk]);
        expect(group).toHaveTextContent(STATUS_WORDS[status]);
      },
    );

    it("replaces the default words with the caller's labels", () => {
      renderRequest({
        labels: {
          approve: "Autoriser",
          deny: "Refuser",
          risk: { high: "Risque eleve" },
          status: { pending: "En attente" },
        },
        risk: "high",
      });
      expect(screen.getByText("Risque eleve")).toBeVisible();
      expect(screen.getByText("En attente")).toBeVisible();
      expect(screen.getByRole("button", { name: "Autoriser" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Refuser" })).toBeVisible();
    });

    it("keeps the default word for a label that is missing, empty or blank", () => {
      renderRequest({
        labels: {
          approve: "",
          deny: "   ",
          risk: {},
          status: { pending: "" },
        },
      });
      expect(screen.getByText("Low risk")).toBeVisible();
      expect(screen.getByText("Pending")).toBeVisible();
      expect(screen.getByRole("button", { name: "Approve" })).toBeVisible();
      expect(screen.getByRole("button", { name: "Deny" })).toBeVisible();
    });

    it("keeps the default status word when only another status is customised", () => {
      renderRequest({
        labels: { status: { approved: "Allowed" } },
        status: "denied",
      });
      expect(screen.getByText("Denied")).toBeVisible();
      expect(screen.queryByText("Allowed")).not.toBeInTheDocument();
    });
  });

  describe("remember", () => {
    it("calls onCheckedChange and flips aria-checked when uncontrolled", () => {
      const onCheckedChange = vi.fn();
      renderRequest({
        remember: { label: "Always allow this command", onCheckedChange },
      });
      const checkbox = screen.getByRole("checkbox", {
        name: "Always allow this command",
      });
      expect(checkbox).toHaveAttribute("aria-checked", "false");
      fireEvent.click(checkbox);
      expect(onCheckedChange).toHaveBeenLastCalledWith(true);
      expect(checkbox).toHaveAttribute("aria-checked", "true");
      fireEvent.click(checkbox);
      expect(onCheckedChange).toHaveBeenLastCalledWith(false);
      expect(onCheckedChange).toHaveBeenCalledTimes(2);
    });

    it("follows the checked prop when controlled", () => {
      const onCheckedChange = vi.fn();
      renderRequest({
        remember: {
          checked: true,
          label: "Always allow this command",
          onCheckedChange,
        },
      });
      const checkbox = screen.getByRole("checkbox");
      expect(checkbox).toBeChecked();
      fireEvent.click(checkbox);
      expect(onCheckedChange).toHaveBeenCalledWith(false);
      expect(checkbox).toBeChecked();
    });

    it("toggles from its label", () => {
      const onCheckedChange = vi.fn();
      renderRequest({
        remember: { label: "Always allow this command", onCheckedChange },
      });
      fireEvent.click(screen.getByText("Always allow this command"));
      expect(onCheckedChange).toHaveBeenCalledWith(true);
    });

    it("does not throw when onCheckedChange is missing", () => {
      renderRequest({ remember: { label: "Always allow this command" } });
      const checkbox = screen.getByRole("checkbox");
      fireEvent.click(checkbox);
      expect(checkbox).toBeChecked();
    });

    it("shows a default label when the label is blank", () => {
      renderRequest({ remember: { label: " " } });
      expect(
        screen.getByRole("checkbox", { name: "Remember my choice" }),
      ).toBeVisible();
    });
  });

  describe("structure", () => {
    it("labels the root group with the title", () => {
      renderRequest({ title: "Delete build output" });
      const group = screen.getByRole("group", { name: "Delete build output" });
      expect(group.tagName).toBe("FIELDSET");
      expect(group).toHaveAccessibleName("Delete build output");
    });

    it("renders the action in monospace and the optional detail", () => {
      renderRequest({
        action: "rm -rf ./dist",
        detail: "Removes the build output of the registry.",
      });
      expect(screen.getByText("rm -rf ./dist")).toHaveClass("font-mono");
      expect(
        screen.getByText("Removes the build output of the registry."),
      ).toBeVisible();
    });

    it("omits the detail paragraph when there is no detail", () => {
      const { container } = renderRequest();
      expect(container.querySelectorAll("p")).toHaveLength(1);
    });

    it("changes only the surface for each placement", () => {
      const classes = PLACEMENTS.map((placement) => {
        const { unmount } = renderRequest({ placement });
        const group = screen.getByRole("group");
        const value = group.className;
        expect(screen.getByRole("button", { name: "Approve" })).toBeVisible();
        unmount();
        return value;
      });
      expect(new Set(classes).size).toBe(PLACEMENTS.length);
      expect(classes[0]).toContain("bg-card");
      expect(classes[1]).toContain("max-w-sm");
      expect(classes[2]).toContain("max-w-lg");
    });

    it("merges className and passes the ref and other props to the root", () => {
      const reference = createRef<HTMLFieldSetElement>();
      renderRequest({
        className: "custom-class",
        id: "approval-root",
        ref: reference,
      });
      const group = screen.getByRole("group");
      expect(group).toHaveAttribute("id", "approval-root");
      expect(group).toHaveClass("custom-class");
      expect(group).toHaveClass("rounded-lg");
      expect(reference.current).toBe(group);
    });

    it("sets a display name", () => {
      expect(ApprovalRequest.displayName).toBe("ApprovalRequest");
    });
  });
});
