import { TableOfContents } from "./table-of-contents";

const sections = [
  { id: "overview", title: "Overview" },
  { id: "setup", title: "Setup" },
  { id: "examples", title: "Examples" },
];

export function TableOfContentsPage(): React.ReactElement {
  return (
    <div className="grid grid-cols-[1fr_16rem] gap-8 px-8">
      <main className="pt-40">
        {sections.map(({ id, title }) => (
          <section className="min-h-[125vh]" key={id}>
            <h2 className="scroll-mt-40" id={id}>
              {title}
            </h2>
          </section>
        ))}
      </main>
      <TableOfContents sections={sections} />
    </div>
  );
}
