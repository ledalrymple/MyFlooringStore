import { PageShell, PageStack, PageHeader } from "../components/layout/PageShell";

export default function Dashboard() {
  return (
    <PageShell>
      <PageStack>
        <PageHeader title="Dashboard" subtitle="Quick access to family essentials." />
        <div className="page-grid page-grid--dashboard">
          {[
            { title: "Upcoming Events", text: "Calendar, RSVPs, and reminders." },
            { title: "Grocery Lists", text: "Live-in shopping lists." },
            { title: "Household Todos", text: "Shared tasks with quick toggles." },
            { title: "Notes", text: "Personal and household notes." },
          ].map((tile) => (
            <div className="card" key={tile.title}>
              <h4 className="card-title">{tile.title}</h4>
              <p className="muted" style={{ margin: 0 }}>{tile.text}</p>
            </div>
          ))}
        </div>
      </PageStack>
    </PageShell>
  );
}
