import { renderToStaticMarkup } from "react-dom/server";
import { expect, test } from "vitest";
import { StatusButtons } from "@/app/requests/[id]/status-buttons";

test.each([
  ["new", ["Mark as in progress", "Mark as done"]],
  ["in-progress", ["Mark as new", "Mark as done"]],
  ["done", ["Mark as new", "Mark as in progress"]],
] as const)("a %s request offers the other statuses", (status, labels) => {
  const markup = renderToStaticMarkup(
    <StatusButtons request={{ id: "1", status }} />,
  );
  const buttons = [...markup.matchAll(/<button[^>]*>(.*?)<\/button>/g)];

  expect(
    buttons.map(([, content]) => content.replace(/<!--.*?-->/g, "")),
  ).toEqual(labels);
});
