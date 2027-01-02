import { defineCatalog } from "@json-render/core";
import { schema } from "@json-render/react/schema";
import { z } from "zod";
import { priorities, requestSchema, teams } from "@/lib/request-model";

const tone = z.enum(["neutral", "info", "success", "warning", "danger"]);

const points = z
  .array(z.object({ label: z.string(), value: z.number() }))
  .min(1);

/**
 * The components a model may use when it answers with an interface. This file
 * says what each one accepts; it does not render anything.
 *
 * The model reads the descriptions and the prop types, but not limits such as
 * min and max, so a description has to state those. Props that can be left out
 * are nullish: the prompt shows a nullable prop as optional, but validation
 * would then reject an answer without it.
 */
export const catalog = defineCatalog(schema, {
  components: {
    // Layout
    Page: {
      props: z.object({ title: z.string(), description: z.string().nullish() }),
      slots: ["default"],
      description:
        "Use once, as the root of every answer. It shows the main title, so do not repeat that in a Heading.",
    },
    Stack: {
      props: z.object({ direction: z.enum(["vertical", "horizontal"]) }),
      slots: ["default"],
      description:
        "Use to place children one after another: vertical for most content, horizontal for a few small items such as Badges or Buttons. For equal columns, use Grid.",
    },
    Grid: {
      props: z.object({
        columns: z.union([z.literal(2), z.literal(3), z.literal(4)]),
      }),
      slots: ["default"],
      description:
        "Use to show similar items side by side in equal columns, such as a row of Metrics or Cards. For one column, use Stack.",
    },
    Card: {
      props: z.object({
        title: z.string().nullish(),
        description: z.string().nullish(),
      }),
      slots: ["default"],
      description:
        "Use to group content about one subject and set it apart from the rest. Do not put a Card inside a Card, or wrap the whole page in one.",
    },

    // Text
    Heading: {
      props: z.object({ text: z.string(), level: z.enum(["2", "3"]) }),
      description:
        "Use to name a section that is not in a Card, which has its own title. Level 2 is for a section, level 3 for a part of it.",
    },
    Text: {
      props: z.object({ text: z.string(), muted: z.boolean().nullish() }),
      description:
        "Use for a sentence or a paragraph of plain text; Markdown is not rendered. Set muted for secondary details such as a source or a note.",
    },

    // Numbers
    Metric: {
      props: z.object({
        label: z.string(),
        value: z.string(),
        change: z.string().nullish(),
        trend: z.enum(["up", "down", "flat"]).nullish(),
      }),
      description:
        "Use for one key number that should stand out. Format value for reading, such as $1,200 or 98%. Set change, such as +12%, and trend only when you know the earlier number.",
    },
    Progress: {
      props: z.object({ label: z.string(), value: z.number().min(0).max(100) }),
      description:
        "Use for how far something has come towards a known end, as a percentage from 0 to 100. For any other number, use Metric.",
    },

    // Labels
    Badge: {
      props: z.object({ label: z.string(), tone }),
      description:
        "Use for a status, priority or category of one or two words, next to what it describes. Use neutral for a category, and the other tones only when the color means something. For a sentence, use Alert.",
    },
    Alert: {
      props: z.object({
        title: z.string(),
        description: z.string().nullish(),
        tone,
      }),
      description:
        "Use for a message the reader must not miss: info for a notice, success for a finished action, warning for a risk, danger for an error. Use at most one or two. For ordinary text, use Text.",
    },

    // Data
    Table: {
      props: z.object({
        columns: z.array(z.string()).min(1),
        rows: z.array(z.array(z.string())),
      }),
      description:
        "Use to list records that share the same fields, or when exact values matter. Give every row one cell for each column, in the same order.",
    },
    BarChart: {
      props: z.object({ title: z.string(), data: points }),
      description:
        "Use to compare one number across categories, such as requests per team. For change over time, use LineChart.",
    },
    LineChart: {
      props: z.object({ title: z.string(), data: points }),
      description:
        "Use to show how one number changes over time. Give at least 3 points, oldest first. For categories, use BarChart.",
    },
    PieChart: {
      props: z.object({
        title: z.string(),
        data: z
          .array(z.object({ label: z.string(), value: z.number().min(0) }))
          .min(2)
          .max(6),
      }),
      description:
        "Use to show how a whole divides into 2 to 6 parts that add up to it. Values cannot be negative. For more parts, or to compare sizes closely, use BarChart.",
    },
    Timeline: {
      props: z.object({
        items: z
          .array(
            z.object({
              title: z.string(),
              date: z.string().nullish(),
              description: z.string().nullish(),
            }),
          )
          .min(1),
      }),
      description:
        "Use for events or steps whose order matters, such as the history of a request. Put them in order, earliest first. For numbers over time, use LineChart.",
    },
    Tabs: {
      props: z.object({ labels: z.array(z.string()).min(2) }),
      slots: ["default"],
      description:
        "Use for 2 or more views of which the reader needs one at a time. Give exactly one child for each label, in the same order. Do not hide anything important in a later tab.",
    },

    // Form
    Form: {
      props: z.object({ title: z.string().nullish() }),
      slots: ["default"],
      events: ["submit"],
      description:
        "Use when the reader has to send something. Put the fields and one submit Button inside. Bind the submit event to an action, and read its params from the state the fields are bound to.",
    },
    Input: {
      props: z.object({
        label: z.string(),
        value: z.string(),
        type: z.enum(["text", "email", "number", "date"]),
        placeholder: z.string().nullish(),
        required: z.boolean().nullish(),
      }),
      description:
        "Use for a short answer on one line, such as a title. For longer text, use Textarea; for known choices, use Select. Always bind value to state with $bindState.",
    },
    Textarea: {
      props: z.object({
        label: z.string(),
        value: z.string(),
        placeholder: z.string().nullish(),
        required: z.boolean().nullish(),
      }),
      description:
        "Use for an answer of more than one sentence, such as the details of a request. Always bind value to state with $bindState.",
    },
    Select: {
      props: z.object({
        label: z.string(),
        value: z.string(),
        options: z
          .array(z.object({ label: z.string(), value: z.string() }))
          .min(2),
        required: z.boolean().nullish(),
      }),
      description:
        "Use to choose one of 2 or more known options, such as a team. For yes or no, use Checkbox. Always bind value to state with $bindState.",
    },
    Checkbox: {
      props: z.object({ label: z.string(), checked: z.boolean() }),
      description:
        "Use for one yes or no choice. Write the label so that checked means yes. Always bind checked to state with $bindState.",
    },
    Button: {
      props: z.object({
        label: z.string(),
        type: z.enum(["submit", "button"]),
        variant: z.enum(["primary", "secondary"]),
      }),
      events: ["press"],
      description:
        "Use for something the reader can do. Start the label with a verb. Type submit sends the Form around it, so do not bind press; for type button, bind press to an action. Use primary for the main action only.",
    },
  },
  actions: {
    submit_request: {
      params: requestSchema,
      // prompt() leaves params out, so the description has to list them.
      description: `Files a work request with a team. Bind it to the submit event of a Form. Params: title (required, at most 120 characters), details (optional), team (required: ${teams.join(", ")}), priority (optional: ${priorities.join(", ")}).`,
    },
  },
});
