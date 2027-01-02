"use client";

import type { InferComponentProps, Spec } from "@json-render/core";
import { flattenToPointers } from "@json-render/core/store-utils";
import {
  createStateStore,
  defineRegistry,
  JSONUIProvider,
  Renderer,
  useBoundProp,
} from "@json-render/react";
import { cn } from "cn";
import {
  CircleAlertIcon,
  CircleCheckIcon,
  InfoIcon,
  MinusIcon,
  TrendingDownIcon,
  TrendingUpIcon,
  TriangleAlertIcon,
} from "lucide-react";
import {
  createContext,
  useContext,
  useEffect,
  useId,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import {
  NativeSelect,
  NativeSelectOption,
} from "@/components/ui/native-select";
import {
  Progress,
  ProgressLabel,
  ProgressValue,
} from "@/components/ui/progress";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { catalog } from "@/lib/catalog";
import { requestSchema } from "@/lib/request-model";

type Props<Name extends keyof typeof catalog.data.components> =
  InferComponentProps<typeof catalog, Name>;

/**
 * Shows an interface that a model built from the catalog. Give it a new key for
 * a new interface, or what someone typed in the old one stays.
 */
export function GeneratedUI({
  spec,
  loading = false,
}: {
  spec: Spec | null;
  /** True while the spec streams in. Its forms cannot be sent until then. */
  loading?: boolean;
}) {
  const [{ store, copyState }] = useState(() => createSpecStore(spec?.state));
  // On every new spec, not only on a new spec.state: state can stream in after
  // the element that reads it, and into the same object as before.
  useEffect(() => copyState(spec?.state), [copyState, spec]);

  const safeSpec = useMemo(() => withoutWatch(spec), [spec]);

  // Not in the spec's own state: a model writes that, and could claim there
  // that a request was sent.
  const [actionState, setActionState] = useState<Record<string, unknown>>({});
  const [actionHandlers] = useState(() =>
    handlers(
      () => setActionState,
      () => ({}),
    ),
  );
  return (
    <SubmissionContext value={actionState.submission as Submission | undefined}>
      <JSONUIProvider
        registry={registry}
        store={store}
        handlers={actionHandlers}
      >
        <Renderer spec={safeSpec} registry={registry} loading={loading} />
      </JSONUIProvider>
    </SubmissionContext>
  );
}

/**
 * Leaves out watch, which runs actions when a value changes. An interface could
 * otherwise file a request that nobody pressed a button for.
 */
export function withoutWatch(spec: Spec | null): Spec | null {
  if (!spec) return null;
  const elements = Object.entries(spec.elements).map(([key, element]) => [
    key,
    { ...element, watch: undefined },
  ]);
  return { ...spec, elements: Object.fromEntries(elements) };
}

/**
 * A store for a spec's state, and a function that copies in what changed there
 * since the last copy. Only that, so what someone typed stays.
 *
 * Compares and copies by value: a patch that adds a row changes the array it
 * was in, and the store ignores an array it already holds.
 */
export function createSpecStore(initial: Spec["state"]) {
  const store = createStateStore();
  const copied = new Map<string, string>();
  function copyState(state: Spec["state"] = {}) {
    const updates: Record<string, unknown> = {};
    for (const [path, value] of Object.entries(flattenToPointers(state))) {
      const json = JSON.stringify(value);
      if (copied.get(path) === json) continue;
      copied.set(path, json);
      updates[path] = JSON.parse(json);
    }
    store.update(updates);
  }
  copyState(initial);
  return { store, copyState };
}

// ponytail: one for the whole interface, so two forms would both show it. Key
// it by form if the catalog gets a second action.
type Submission =
  { status: "sending" | "sent" } | { status: "failed"; message: string };
const SubmissionContext = createContext<Submission | undefined>(undefined);

const gridColumns = {
  2: "sm:grid-cols-2",
  3: "sm:grid-cols-2 lg:grid-cols-3",
  4: "sm:grid-cols-2 lg:grid-cols-4",
};

// A list prop can read from state that has not streamed in yet, and is then
// undefined whatever its type says. Hence each `?? []` below.
export const { registry, handlers } = defineRegistry(catalog, {
  components: {
    // Layout
    // One level below what the catalog says: the page around it has the h1.
    Page: ({ props, children }) => (
      <div className="grid gap-6">
        <header className="grid gap-1">
          <h2 className="text-2xl font-semibold tracking-tight">
            {props.title}
          </h2>
          {props.description && (
            <p className="text-muted-foreground">{props.description}</p>
          )}
        </header>
        {children}
      </div>
    ),
    Stack: ({ props, children }) => (
      <div
        className={cn(
          "flex min-w-0 gap-4",
          props.direction === "horizontal"
            ? "flex-wrap items-center"
            : "flex-col",
        )}
      >
        {children}
      </div>
    ),
    Grid: ({ props, children }) => (
      <div className={cn("grid gap-4 *:min-w-0", gridColumns[props.columns])}>
        {children}
      </div>
    ),
    Card: ({ props, children }) => (
      <Card>
        {(props.title || props.description) && (
          <CardHeader>
            {props.title && <CardTitle>{props.title}</CardTitle>}
            {props.description && (
              <CardDescription>{props.description}</CardDescription>
            )}
          </CardHeader>
        )}
        <CardContent className="grid gap-4 *:min-w-0">{children}</CardContent>
      </Card>
    ),

    // Text
    Heading: ({ props }) =>
      props.level === "3" ? (
        <h4 className="font-semibold">{props.text}</h4>
      ) : (
        <h3 className="text-lg font-semibold tracking-tight">{props.text}</h3>
      ),
    Text: ({ props }) => (
      <p
        className={cn(
          "text-sm whitespace-pre-line",
          props.muted && "text-muted-foreground",
        )}
      >
        {props.text}
      </p>
    ),

    // Numbers
    Metric: ({ props }) => <Metric {...props} />,
    Progress: ({ props }) => (
      <Progress value={props.value}>
        <ProgressLabel>{props.label}</ProgressLabel>
        <ProgressValue />
      </Progress>
    ),

    // Labels
    Badge: ({ props }) => (
      <Badge variant="secondary" className={toneColors[props.tone]}>
        {props.label}
      </Badge>
    ),
    Alert: ({ props }) => {
      const Icon = toneIcons[props.tone];
      const urgent = props.tone === "danger" || props.tone === "warning";
      return (
        <Alert
          role={urgent ? "alert" : "status"}
          className={toneColors[props.tone]}
        >
          <Icon aria-hidden="true" />
          <AlertTitle>{props.title}</AlertTitle>
          {props.description && (
            <AlertDescription className="text-foreground">
              {props.description}
            </AlertDescription>
          )}
        </Alert>
      );
    },

    // Data
    Table: ({ props }) => <DataTable {...props} />,
    BarChart: ({ props }) => <BarChart {...props} />,
    LineChart: ({ props }) => <LineChart {...props} />,
    PieChart: ({ props }) => <PieChart {...props} />,
    Timeline: ({ props }) => (
      <ol className="ml-1 grid gap-4 border-l pl-5 text-sm">
        {(props.items ?? []).map((item, index) => (
          <li key={index} className="relative">
            <span
              aria-hidden="true"
              className="absolute top-1.5 -left-6 size-2 rounded-full bg-chart-1"
            />
            <p className="font-medium">{item.title}</p>
            {item.date && <p className="text-muted-foreground">{item.date}</p>}
            {item.description && <p className="mt-1">{item.description}</p>}
          </li>
        ))}
      </ol>
    ),
    Tabs: ({ props, children }) => {
      // By position, so a child that has not streamed in yet keeps its place.
      const panels: ReactNode[] = Array.isArray(children)
        ? children
        : [children];
      const labels = props.labels ?? [];
      return (
        <Tabs defaultValue={0}>
          <div className="overflow-x-auto">
            <TabsList>
              {labels.map((label, index) => (
                <TabsTrigger key={index} value={index}>
                  {label}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          {labels.map((_, index) => (
            <TabsContent key={index} value={index} className="min-w-0">
              {panels[index]}
            </TabsContent>
          ))}
        </Tabs>
      );
    },

    // Form
    Form: ({ props, children, emit, loading }) => (
      <Form {...props} disabled={loading} onSubmit={() => emit("submit")}>
        {children}
      </Form>
    ),
    Input: ({ props, bindings }) => (
      <TextField {...props} path={bindings?.value} />
    ),
    Textarea: ({ props, bindings }) => (
      <TextField {...props} multiline path={bindings?.value} />
    ),
    Select: ({ props, bindings }) => (
      <SelectField {...props} path={bindings?.value} />
    ),
    Checkbox: ({ props, bindings }) => (
      <CheckboxField {...props} path={bindings?.checked} />
    ),
    Button: ({ props, emit }) => (
      <Button
        type={props.type}
        variant={props.variant === "secondary" ? "outline" : "default"}
        className="w-fit"
        // The form around a submit button emits submit instead.
        onClick={props.type === "button" ? () => emit("press") : undefined}
      >
        {props.label}
      </Button>
    ),
  },
  actions: {
    submit_request: async (params, setState) => {
      const report = (submission: Submission) =>
        setState((state) => ({ ...state, submission }));
      report({ status: "sending" });
      report(await sendRequest(params));
    },
  },
});

/** Files what the form holds. The server checks it again. */
async function sendRequest(values: object = {}): Promise<Submission> {
  const failed = (message: string) => ({ status: "failed" as const, message });
  const explain = (issues: { message: string }[] = []) =>
    issues.map(({ message }) => message).join(". ");

  // A field left empty holds "" or nothing. Without it the schema's default
  // applies, and a title has none.
  const filled = Object.entries(values).filter(
    ([, value]) => value !== "" && value != null,
  );
  const request = requestSchema.safeParse({
    title: "",
    ...Object.fromEntries(filled),
  });
  if (!request.success) return failed(explain(request.error.issues));

  try {
    const response = await fetch("/api/requests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(request.data),
    });
    if (response.ok) return { status: "sent" };
    const body: { issues?: { message: string }[] } = await response
      .json()
      .catch(() => ({}));
    return failed(explain(body.issues) || "Something went wrong. Try again.");
  } catch {
    return failed("Could not reach the server. Try again.");
  }
}

const toneColors = {
  neutral: "",
  info: "bg-blue-500/10 text-blue-700 dark:text-blue-300",
  success: "bg-green-500/10 text-green-800 dark:text-green-300",
  warning: "bg-amber-500/10 text-amber-800 dark:text-amber-300",
  danger: "bg-red-500/10 text-red-700 dark:text-red-300",
};

const toneIcons = {
  neutral: InfoIcon,
  info: InfoIcon,
  success: CircleCheckIcon,
  warning: TriangleAlertIcon,
  danger: CircleAlertIcon,
};

const trendIcons = {
  up: TrendingUpIcon,
  down: TrendingDownIcon,
  flat: MinusIcon,
};

function Metric({ label, value, change, trend }: Props<"Metric">) {
  // No color: up is good for some numbers and bad for others.
  const Icon = trend && trendIcons[trend];
  return (
    <Card className="gap-1 px-(--card-spacing)">
      <p className="text-muted-foreground">{label}</p>
      <p className="text-3xl font-semibold">{value}</p>
      {(change || Icon) && (
        <p className="flex items-center gap-1 text-muted-foreground">
          {Icon && <Icon className="size-4" role="img" aria-label={trend} />}
          {change}
        </p>
      )}
    </Card>
  );
}

function DataTable({ columns, rows }: Props<"Table">) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          {(columns ?? []).map((column, index) => (
            <TableHead key={index}>{column}</TableHead>
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {(rows ?? []).map((row, index) => (
          <TableRow key={index}>
            {/* By column, because a row can have too few cells or too many. */}
            {(columns ?? []).map((_, column) => (
              <TableCell key={column} className="whitespace-normal">
                {row[column]}
              </TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

const format = (value: number) => value.toLocaleString("en-US");

function Chart({ title, children }: { title: string; children: ReactNode }) {
  return (
    <figure className="grid gap-3 text-sm">
      <figcaption className="font-medium">{title}</figcaption>
      {children}
    </figure>
  );
}

function BarChart({ title, data }: Props<"BarChart">) {
  const values = (data ?? []).map(({ value }) => value);
  // From 0, so that a bar's length is its value.
  const low = Math.min(0, ...values);
  const span = Math.max(0, ...values) - low || 1;
  return (
    <Chart title={title}>
      <ul className="grid grid-cols-[fit-content(40%)_1fr_auto] gap-x-3 gap-y-2">
        {(data ?? []).map(({ label, value }, index) => (
          <li
            key={index}
            className="col-span-full grid grid-cols-subgrid items-center"
          >
            <span className="wrap-break-word text-muted-foreground">
              {label}
            </span>
            <span aria-hidden="true" className="relative h-4">
              <span
                className={cn(
                  "absolute inset-y-0 bg-chart-1",
                  value < 0 ? "rounded-l-sm" : "rounded-r-sm",
                )}
                style={{
                  left: `${((Math.min(value, 0) - low) / span) * 100}%`,
                  width: `${(Math.abs(value) / span) * 100}%`,
                }}
              />
            </span>
            <span className="text-right tabular-nums">{format(value)}</span>
          </li>
        ))}
      </ul>
    </Chart>
  );
}

function LineChart({ title, data }: Props<"LineChart">) {
  const values = (data ?? []).map(({ value }) => value);
  if (!values.length) return <Chart title={title}>No data</Chart>;
  const low = Math.min(...values);
  const high = Math.max(...values);
  // In percent of the plot, from its top left corner.
  const points = data.map(({ label, value }, index) => ({
    label,
    value,
    x: data.length > 1 ? (index / (data.length - 1)) * 100 : 50,
    y: ((high - value) / (high - low || 1)) * 100,
  }));
  return (
    <Chart title={title}>
      <div
        aria-hidden="true"
        className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-xs text-muted-foreground"
      >
        <div className="-my-2 flex flex-col justify-between text-right tabular-nums">
          <span>{format(high)}</span>
          {low !== high && <span>{format(low)}</span>}
        </div>
        <div className="relative mr-1 h-40 border-y">
          {/* Stretched to fit, so the dots are HTML: a circle would stretch. */}
          <svg
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            className="absolute inset-0 size-full overflow-visible"
          >
            <polyline
              points={points.map(({ x, y }) => `${x},${y}`).join(" ")}
              vectorEffect="non-scaling-stroke"
              className="fill-none stroke-chart-1 stroke-2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          {points.map(({ label, value, x, y }, index) => (
            // As wide as the space between points, so it is easy to hit.
            <div
              key={index}
              className="group absolute inset-y-0 -translate-x-1/2"
              style={{ left: `${x}%`, width: `${100 / points.length}%` }}
            >
              <div className="absolute inset-y-0 left-1/2 w-px bg-border opacity-0 group-hover:opacity-100" />
              <div
                className={cn(
                  "absolute left-1/2 size-2 -translate-1/2 rounded-full bg-chart-1 ring-2 ring-card",
                  points.length > 12 && "opacity-0 group-hover:opacity-100",
                )}
                style={{ top: `${y}%` }}
              />
              <div
                className={cn(
                  "pointer-events-none absolute top-2 z-10 rounded-md border bg-popover px-2 py-1 whitespace-nowrap text-popover-foreground opacity-0 shadow-sm group-hover:opacity-100",
                  // Towards the middle, so that it stays inside the plot.
                  x > 50 ? "right-1/2 mr-2" : "left-1/2 ml-2",
                )}
              >
                {label}: <span className="font-medium">{format(value)}</span>
              </div>
            </div>
          ))}
        </div>
        <div className="col-start-2 flex justify-between gap-4">
          <span>{points[0].label}</span>
          {points.length > 1 && <span>{points.at(-1)?.label}</span>}
        </div>
      </div>
      {/* For a keyboard, a touch screen or a screen reader. */}
      <details className="text-xs">
        <summary className="w-fit cursor-pointer text-muted-foreground">
          Show as a table
        </summary>
        <DataTable
          columns={["Label", "Value"]}
          rows={data.map(({ label, value }) => [label, format(value)])}
        />
      </details>
    </Chart>
  );
}

const sliceColors = [
  "stroke-chart-1 bg-chart-1",
  "stroke-chart-2 bg-chart-2",
  "stroke-chart-3 bg-chart-3",
  "stroke-chart-4 bg-chart-4",
  "stroke-chart-5 bg-chart-5",
  "stroke-chart-6 bg-chart-6",
];

function PieChart({ title, data }: Props<"PieChart">) {
  const parts = data ?? [];
  const total = parts.reduce((sum, { value }) => sum + value, 0);
  const share = (value: number) => (total ? (value / total) * 100 : 0);
  return (
    <Chart title={title}>
      <div className="flex flex-wrap items-center gap-6">
        {/* Each slice is a dash of a circle whose length counts as 100. */}
        <svg
          aria-hidden="true"
          viewBox="0 0 32 32"
          className="size-36 shrink-0 -rotate-90"
        >
          {parts.map(({ value }, index) => {
            const before = parts
              .slice(0, index)
              .reduce((sum, part) => sum + share(part.value), 0);
            // A gap between slices, unless one slice is the whole.
            const gap = share(value) < 100 ? 0.8 : 0;
            return value > 0 ? (
              <circle
                key={index}
                cx="16"
                cy="16"
                r="12"
                fill="none"
                strokeWidth="7"
                pathLength={100}
                strokeDasharray={`${Math.max(share(value) - gap, 0.2)} 100`}
                strokeDashoffset={-before}
                className={sliceColors[index % sliceColors.length]}
              />
            ) : null;
          })}
        </svg>
        <ul className="grid grid-cols-[auto_1fr_auto_auto] gap-x-3 gap-y-1.5">
          {parts.map(({ label, value }, index) => (
            <li
              key={index}
              className="col-span-full grid grid-cols-subgrid items-center"
            >
              <span
                aria-hidden="true"
                className={cn(
                  "size-2.5 rounded-full",
                  sliceColors[index % sliceColors.length],
                )}
              />
              <span>{label}</span>
              <span className="text-right tabular-nums">{format(value)}</span>
              <span className="text-right text-muted-foreground tabular-nums">
                {Math.round(share(value))}%
              </span>
            </li>
          ))}
        </ul>
      </div>
    </Chart>
  );
}

function Form({
  title,
  disabled,
  onSubmit,
  children,
}: Props<"Form"> & {
  disabled?: boolean;
  onSubmit: () => void;
  children: ReactNode;
}) {
  const submission = useContext(SubmissionContext);
  const sending = submission?.status === "sending";
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        onSubmit();
      }}
    >
      <fieldset
        disabled={disabled || sending}
        className="grid max-w-xl min-w-0 gap-4"
      >
        {title && <legend className="mb-4 font-medium">{title}</legend>}
        {children}
      </fieldset>
      <p
        role="status"
        className={cn(
          "mt-3 text-sm empty:hidden",
          submission?.status === "failed" && "text-destructive",
        )}
      >
        {sending && "Sending…"}
        {submission?.status === "sent" && "Request sent."}
        {submission?.status === "failed" && submission.message}
      </p>
    </form>
  );
}

/** Where a field writes what someone enters, such as /form/title. */
type Bound = { path: string | undefined };

function FieldLabel({
  htmlFor,
  label,
  required,
}: {
  htmlFor: string;
  label: string;
  required?: boolean | null;
}) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium">
      {label}
      {!required && (
        <span className="font-normal text-muted-foreground"> (optional)</span>
      )}
    </label>
  );
}

function TextField({
  label,
  value,
  placeholder,
  required,
  type,
  multiline,
  path,
}: Props<"Textarea"> &
  Partial<Pick<Props<"Input">, "type">> &
  Bound & { multiline?: boolean }) {
  const id = useId();
  const [current, setCurrent] = useBoundProp<string>(value, path);
  const field = {
    id,
    value: current ?? "",
    placeholder: placeholder ?? undefined,
    required: required ?? false,
    onChange: (event: { target: { value: string } }) =>
      setCurrent(event.target.value),
  };
  return (
    <div className="grid gap-2">
      <FieldLabel htmlFor={id} label={label} required={required} />
      {multiline ? (
        <Textarea {...field} rows={4} />
      ) : (
        <Input {...field} type={type} />
      )}
    </div>
  );
}

function SelectField({
  label,
  value,
  options,
  required,
  path,
}: Props<"Select"> & Bound) {
  const id = useId();
  const [current, setCurrent] = useBoundProp<string>(value, path);
  return (
    <div className="grid gap-2">
      <FieldLabel htmlFor={id} label={label} required={required} />
      <NativeSelect
        id={id}
        value={current ?? ""}
        required={required ?? false}
        onChange={(event) => setCurrent(event.target.value)}
        className="w-full"
      >
        <NativeSelectOption value="">Choose one</NativeSelectOption>
        {(options ?? []).map((option) => (
          <NativeSelectOption key={option.value} value={option.value}>
            {option.label}
          </NativeSelectOption>
        ))}
      </NativeSelect>
    </div>
  );
}

function CheckboxField({ label, checked, path }: Props<"Checkbox"> & Bound) {
  const [current, setCurrent] = useBoundProp<boolean>(checked, path);
  return (
    <label className="flex w-fit items-center gap-2 text-sm font-medium">
      <Checkbox checked={current ?? false} onCheckedChange={setCurrent} />
      {label}
    </label>
  );
}
