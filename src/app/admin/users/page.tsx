import { listUsers } from "@/lib/admin/queries";
import { endAccess, grantAccess, setUserRole } from "@/lib/admin/actions/users";
import { AddReaderForm } from "@/components/admin/add-reader-form";
import { FilterBar, filterHref } from "@/components/admin/journal-filter";
import { ROLE_ORDER, ROLE_LABEL, ROLE_DESCRIPTION } from "@/lib/roles";
import { PageHeader, DataTable, Badge, Card } from "@/components/admin/ui";

export const metadata = { title: "Users" };

const ACCESS_FILTERS = {
  all: "All",
  ltims: "LTIMS access",
  reading: "Reading only",
  imported: "From old site",
  none: "No access",
} as const;
type AccessFilter = keyof typeof ACCESS_FILTERS;

export default async function AdminUsersPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; access?: string }>;
}) {
  const sp = await searchParams;
  const q = (sp.q ?? "").trim().toLowerCase();
  const access: AccessFilter =
    sp.access && sp.access in ACCESS_FILTERS ? (sp.access as AccessFilter) : "all";
  const users = await listUsers();
  const matches = (u: (typeof users)[number], f: AccessFilter) =>
    f === "all" ||
    (f === "ltims" && u.grants.some((g) => g.tier === "ltims" || g.tier === "all")) ||
    (f === "reading" && u.grants.some((g) => !g.canDownload)) ||
    (f === "imported" && u.grants.some((g) => g.source === "hound-import")) ||
    (f === "none" && u.grants.length === 0);
  const searched = users.filter(
    (u) =>
      !q ||
      (u.email ?? "").toLowerCase().includes(q) ||
      (u.name ?? "").toLowerCase().includes(q),
  );
  const shown = searched.filter((u) => matches(u, access));
  const admins = users.filter((u) => u.role === "admin").length;
  const editors = users.filter((u) => u.role === "editor").length;

  return (
    <>
      <PageHeader
        title="Users"
        description="Every reader account, including members carried over from the old site. Complimentary access lets a reader into a journal without paying."
      />

      <Card className="mb-6">
        <dl className="grid gap-4 sm:grid-cols-3">
          {ROLE_ORDER.map((role) => (
            <div key={role}>
              <dt className="text-sm font-medium">{ROLE_LABEL[role]}</dt>
              <dd className="mt-1 text-xs text-muted-foreground">
                {ROLE_DESCRIPTION[role]}
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="mb-6">
        <h2 className="text-sm font-medium">Add a reader</h2>
        <p className="mt-1 mb-4 max-w-2xl text-sm text-muted-foreground">
          They can read every article in both journals on the site, but not
          download PDFs. We email them a one-time password and ask them to
          choose their own.
        </p>
        <AddReaderForm />
      </Card>

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <form className="flex gap-2" action="/admin/users">
          {access !== "all" && <input type="hidden" name="access" value={access} />}
          <input
            type="search"
            name="q"
            defaultValue={sp.q ?? ""}
            placeholder="Search name or email"
            className="h-9 w-64 rounded-md border border-border bg-background px-3 text-sm"
          />
          <button
            type="submit"
            className="h-9 rounded-md border border-border px-3 text-sm hover:bg-surface-muted"
          >
            Search
          </button>
        </form>
        <FilterBar
          label="Filter by access"
          options={(Object.keys(ACCESS_FILTERS) as AccessFilter[]).map((f) => ({
            label: ACCESS_FILTERS[f],
            href: filterHref("/admin/users", { q: sp.q, access: f === "all" ? undefined : f }),
            count: searched.filter((u) => matches(u, f)).length,
            active: access === f,
          }))}
        />
      </div>

      <DataTable head={["Email", "Name", "Role", "Access", "Change role to"]}>
        {shown.map((u) => (
          <tr key={u.id}>
            <td className="px-4 py-3">{u.email ?? "—"}</td>
            <td className="px-4 py-3 text-muted-foreground">{u.name ?? "—"}</td>
            <td className="px-4 py-3">
              <Badge
                tone={
                  u.role === "admin"
                    ? "good"
                    : u.role === "editor"
                      ? "warn"
                      : "neutral"
                }
              >
                {ROLE_LABEL[u.role]}
              </Badge>
            </td>
            <td className="px-4 py-3">
              <div className="flex flex-wrap items-center gap-2">
                {u.grants.map((g) => (
                  <Badge key={g.id} tone="good">
                    {g.tier === "all" ? "Both journals" : g.tier.toUpperCase()}
                    {g.source === "hound-import" ? " · old site" : ""}
                    {g.canDownload ? "" : " · reading only"}
                  </Badge>
                ))}
                {u.invitedUntil && (
                  <Badge tone="warn">
                    {u.invitedUntil > new Date()
                      ? "Hasn't signed in yet"
                      : "One-time password expired"}
                  </Badge>
                )}
                {u.grants.some((g) => g.tier === "all") && (
                  <form action={endAccess.bind(null, u.id, "all")}>
                    <button
                      type="submit"
                      className="rounded-md border border-border px-2.5 py-1 text-xs transition-colors hover:bg-surface-muted"
                    >
                      End access
                    </button>
                  </form>
                )}
                {u.grants.some((g) => g.tier === "ltims") ? (
                  <form action={endAccess.bind(null, u.id, "ltims")}>
                    <button
                      type="submit"
                      className="rounded-md border border-border px-2.5 py-1 text-xs transition-colors hover:bg-surface-muted"
                    >
                      End LTIMS access
                    </button>
                  </form>
                ) : (
                  <form action={grantAccess.bind(null, u.id, "ltims")}>
                    <button
                      type="submit"
                      className="rounded-md border border-border px-2.5 py-1 text-xs transition-colors hover:bg-surface-muted"
                    >
                      Give LTIMS access
                    </button>
                  </form>
                )}
              </div>
            </td>
            <td className="px-4 py-3">
              <div className="flex flex-wrap justify-end gap-2">
                {ROLE_ORDER.filter((r) => r !== u.role).map((role) => {
                  const change = setUserRole.bind(null, u.id, role);
                  return (
                    <form key={role} action={change}>
                      <button
                        type="submit"
                        className="rounded-md border border-border px-2.5 py-1 text-xs transition-colors hover:bg-surface-muted"
                      >
                        {ROLE_LABEL[role]}
                      </button>
                    </form>
                  );
                })}
              </div>
            </td>
          </tr>
        ))}
        {shown.length === 0 && (
          <tr>
            <td
              colSpan={5}
              className="px-4 py-8 text-center text-sm text-muted-foreground"
            >
              No users match.
            </td>
          </tr>
        )}
      </DataTable>

      <Card className="mt-6">
        <p className="text-sm text-muted-foreground">
          {admins} admin{admins === 1 ? "" : "s"}, {editors} editor
          {editors === 1 ? "" : "s"}. A brand-new database has neither — put
          addresses in <code className="text-foreground">ADMIN_EMAILS</code> or{" "}
          <code className="text-foreground">EDITOR_EMAILS</code> and they are
          promoted on sign-in. The last admin cannot be demoted from here.
        </p>
      </Card>
    </>
  );
}
