import { expectRendered, test } from "../../../../playwright/ct";

import { Badge } from "../../atoms/badge/badge";
import { AIChatInput } from "./ai-chat-input";

test.describe("AIChatInput Visual", () => {
  test("default", async ({ mount, page }) => {
    await mount(
      <div className="max-w-2xl p-6">
        <AIChatInput
          helperText="Use @ to reference recent files"
          status="Ready"
          toolbar={<Badge variant="secondary">Workspace context</Badge>}
          value="Can you rewrite this section so it sounds more concise?"
        />
      </div>,
    );

    await expectRendered(page);
  });
});
