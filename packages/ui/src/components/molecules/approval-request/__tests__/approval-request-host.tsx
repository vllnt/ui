"use client";

import { useId, useRef, useState } from "react";

import type { Decision } from "@vllnt/ui-core/agent";

import { Button } from "../../../atoms/button/button";
import { Label } from "../../../atoms/label/label";
import { Textarea } from "../../../atoms/textarea/textarea";
import { ApprovalRequest } from "../approval-request";

import {
  acknowledgeApproval,
  type Resume,
  type ResumeRequest,
} from "./approval-request-acknowledgement";

type ErrorKind = "host" | "validation";

type HostProps = {
  editable?: boolean;
  initialAcknowledgement?: Decision;
  initialDisabled?: boolean;
  initialError?: ErrorKind;
  onDecision?: (request: ResumeRequest) => Promise<null | Resume>;
};

const interruptId = "export-1";
const original = "rapport.csv";

function useHostDecision({
  initialAcknowledgement,
  initialDisabled = false,
  initialError,
  onDecision = (request) => Promise.resolve(acknowledgeApproval(request)),
}: HostProps) {
  const [acknowledgement, setAcknowledgement] = useState<Resume | undefined>(
    initialAcknowledgement &&
      acknowledgeApproval({
        decision: initialAcknowledgement,
        interruptId,
        type: "resume",
      }),
  );
  const [disabled, setDisabled] = useState(initialDisabled);
  const [error, setError] = useState(initialError);
  const [submittedDecision, setSubmittedDecision] = useState<Decision>();
  const sending = useRef(false);

  async function send(decision: Decision) {
    if (sending.current || disabled) return;
    sending.current = true;
    setSubmittedDecision(decision);
    setAcknowledgement(undefined);
    setDisabled(true);
    try {
      const confirmed = await onDecision({
        decision,
        interruptId,
        type: "resume",
      });
      if (confirmed) setAcknowledgement(confirmed);
      else setError("host");
    } catch {
      setError("host");
    } finally {
      sending.current = false;
      setDisabled(false);
    }
  }

  return {
    acknowledgement,
    disabled,
    error,
    send,
    setError,
    submittedDecision,
  };
}

function HostActions({
  disabled,
  editable,
  error,
  send,
  setError,
}: ReturnType<typeof useHostDecision> & Pick<HostProps, "editable">) {
  const [draft, setDraft] = useState(original);
  const editorReference = useRef<HTMLTextAreaElement>(null);
  const editorId = useId();
  const errorId = useId();
  const invalid = !disabled && error === "validation";

  function submitEdit() {
    if (!draft.trim().endsWith(".csv")) {
      setError("validation");
      editorReference.current?.focus();
      return;
    }
    void send({ action: "edit", input: { filename: draft } });
  }

  return (
    <>
      {editable ? (
        <div className="flex min-w-0 flex-col items-start gap-2">
          <Label htmlFor={editorId}>Nom du fichier</Label>
          <Textarea
            aria-describedby={invalid ? errorId : undefined}
            aria-invalid={invalid || undefined}
            id={editorId}
            onChange={(event) => {
              setDraft(event.target.value);
              if (error === "validation") setError(undefined);
            }}
            ref={editorReference}
            value={draft}
          />
          <Button onClick={submitEdit} type="button" variant="outline">
            Enregistrer le nom
          </Button>
        </div>
      ) : null}
      {error && !disabled ? (
        <p id={errorId} role="alert">
          {error === "validation"
            ? "Le nom doit se terminer par .csv."
            : "Le service a refuse la demande. Vous pouvez reessayer."}
        </p>
      ) : null}
      {error === "host" ? (
        <div>
          <Button
            onClick={() => {
              void send({ action: "retry" });
            }}
            type="button"
            variant="outline"
          >
            Reessayer
          </Button>
        </div>
      ) : null}
    </>
  );
}

export function ApprovalRequestHost({ editable, ...props }: HostProps) {
  const host = useHostDecision(props);
  const { acknowledgement, disabled, send, submittedDecision } = host;
  const decision =
    acknowledgement?.interruptId === interruptId
      ? acknowledgement.decision
      : undefined;
  const input = decision?.action === "edit" ? decision.input : null;
  const matchesSubmission =
    submittedDecision === undefined ||
    (submittedDecision.action === "edit" &&
      JSON.stringify(input) === JSON.stringify(submittedDecision.input));
  const filename =
    matchesSubmission &&
    input &&
    typeof input === "object" &&
    "filename" in input &&
    typeof input.filename === "string"
      ? input.filename
      : original;
  return (
    <ApprovalRequest
      acknowledgement={acknowledgement}
      action={filename}
      actions={<HostActions editable={editable} {...host} />}
      disabled={disabled}
      interruptId={interruptId}
      labels={{
        approve: "Autoriser",
        deny: "Refuser",
        risk: { low: "Risque faible" },
        status: {
          approved: "Autorisee",
          denied: "Refusee",
          edited: "Nom enregistre",
          pending: disabled ? "Envoi en cours" : "En attente",
          retried: "Relancee",
        },
      }}
      onApprove={() => {
        void send({ action: "approve" });
      }}
      onDeny={() => {
        void send({ action: "deny" });
      }}
      submittedDecision={submittedDecision}
      title="Exporter le rapport"
    />
  );
}
