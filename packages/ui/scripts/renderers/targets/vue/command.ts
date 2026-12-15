import { generation } from "./generate.ts";

const command = process.argv[2];
if (command === "generate" || command === "check") {
  await generation(command === "check");
} else {
  throw new Error(`Unknown Vue command ${command}`);
}
