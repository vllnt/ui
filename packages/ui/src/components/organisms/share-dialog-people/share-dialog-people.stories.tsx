import type { Meta, StoryObj } from "@storybook/react-vite";
import { expect, waitFor, within } from "storybook/test";
import * as React from "react";

import { demoPlay, entered } from "../../../../.storybook/demo";

import {
  ShareDialogPeople,
  type ShareDialogPeopleKind,
  type ShareDialogPeoplePerson,
} from "./share-dialog-people";

const noop = (): void => undefined;

const meta = {
  args: {
    kind: "list",
    layout: "desktop",
    linkUrl: "https://ui.vllnt.com/share/launch-plan",
    onClose: noop,
    onRemove: noop,
    people: [
      {
        email: "ada@example.com",
        id: "ada",
        name: "Ada Lovelace",
        role: "owner",
      },
      {
        email: "alan@example.com",
        id: "alan",
        name: "Alan Turing",
        role: "editor",
      },
      {
        email: "grace@example.com",
        id: "grace",
        name: "Grace Hopper",
        role: "viewer",
      },
    ],
    roles: [
      { label: "Viewer", value: "viewer" },
      { label: "Editor", value: "editor" },
      { label: "Owner", value: "owner" },
    ],
    title: "Share launch plan",
  },
  argTypes: {
    kind: {
      control: "select",
      options: ["list", "invite"],
    },
    layout: {
      control: "select",
      options: ["desktop", "phone"],
    },
  },
  component: ShareDialogPeople,
  title: "Utility/ShareDialogPeople",
} satisfies Meta<typeof ShareDialogPeople>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const Invite: Story = {
  args: { kind: "invite" },
};

export const Phone: Story = {
  args: { layout: "phone" },
};

export const PhoneInvite: Story = {
  args: { kind: "invite", layout: "phone" },
};

export const Empty: Story = {
  args: { people: [] },
};

export const WithoutLink: Story = {
  args: { linkUrl: undefined },
};

const DEMO_PEOPLE: ShareDialogPeoplePerson[] = [
  { email: "ada@example.com", id: "ada", name: "Ada Lovelace", role: "owner" },
  { email: "alan@example.com", id: "alan", name: "Alan Turing", role: "viewer" },
];

const DEMO_ROLES = [
  { label: "Viewer", value: "viewer" },
  { label: "Editor", value: "editor" },
  { label: "Owner", value: "owner" },
];

function SharePanel() {
  const [kind, setKind] = React.useState<ShareDialogPeopleKind>("list");
  const [people, setPeople] = React.useState(DEMO_PEOPLE);
  return (
    <ShareDialogPeople
      kind={kind}
      onInvite={(email, role) => {
        const local = email.split("@")[0] ?? email;
        const name = local.charAt(0).toUpperCase() + local.slice(1);
        setPeople((previous) => [...previous, { email, id: email, name, role }]);
        setKind("list");
      }}
      onKindChange={setKind}
      onRoleChange={(id, role) => {
        setPeople((previous) =>
          previous.map((person) => (person.id === id ? { ...person, role } : person)),
        );
      }}
      people={people}
      roles={DEMO_ROLES}
      title="Share launch plan"
    />
  );
}

/**
 * Invites a new person as an editor: opens the invite form, types the
 * address, picks the Editor role and sends. It ends on the list with the new
 * person.
 */
export const Demo: Story = {
  parameters: { demo: { durationMs: 10000 } },
  play: demoPlay(async (demo, { canvas, canvasElement }) => {
    const page = within(canvasElement.ownerDocument.body);
    await demo.click(canvas.getByRole("button", { name: "Invite" }));
    await demo.type(canvas.getByRole("textbox", { name: "Email address" }), "kat@example.com");
    await demo.click(canvas.getByRole("combobox", { name: "Role for the new person" }));
    const roles = await entered(await page.findByRole("listbox"));
    await demo.click(within(roles).getByRole("option", { name: "Editor" }));
    await waitFor(() => expect(page.queryByRole("listbox")).toBeNull());
    await expect(
      canvas.getByRole("combobox", { name: "Role for the new person" }),
    ).toHaveTextContent("Editor");
    await demo.click(canvas.getByRole("button", { name: "Send" }));
    await expect(await canvas.findByText("kat@example.com")).toBeVisible();
    await expect(canvas.getByRole("combobox", { name: "Kat role" })).toHaveTextContent("Editor");
  }),
  render: () => <SharePanel />,
  // Its play function starts on load: the visual diff would capture it
  // before the play function finishes.
  tags: ["demo", "visual-skip"],
};
