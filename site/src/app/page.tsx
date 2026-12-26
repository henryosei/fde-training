const capabilities = [
  {
    title: "Requests, from intake to done",
    description:
      "A form any employee can use, a list the team works from, and a status on every request.",
  },
  {
    title: "Policies in one place",
    description:
      "The company's rules as plain documents, each owned by a team, readable by everyone.",
  },
  {
    title: "One console for the teams",
    description:
      "Operations, finance and support see their open work, by status and by priority, in one place.",
  },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-6 py-16">
      <p className="text-sm font-medium text-neutral-500 dark:text-neutral-400">
        WorkBot
      </p>
      <h1 className="mt-4 max-w-2xl text-4xl font-semibold tracking-tight text-balance sm:text-5xl sm:leading-none">
        The assistant for the teams that keep a company running
      </h1>
      <p className="mt-6 max-w-2xl text-xl leading-relaxed text-muted">
        WorkBot takes in the requests that operations, finance and support teams
        receive, keeps the company&apos;s policies where everyone can read them,
        and gives each team one place to work from.
      </p>
      <ul className="mt-20 grid gap-10 border-t border-neutral-200 pt-12 md:grid-cols-3 dark:border-neutral-800">
        {capabilities.map(({ title, description }) => (
          <li key={title}>
            <h2 className="font-medium">{title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-muted">
              {description}
            </p>
          </li>
        ))}
      </ul>
    </main>
  );
}
