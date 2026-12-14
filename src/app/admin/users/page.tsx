import { listUsers } from "@/lib/admin/queries";
import { setUserRole } from "@/lib/admin/actions/users";
import { ROLE_ORDER, ROLE_LABEL, ROLE_DESCRIPTION } from "@/lib/roles";
import { PageHeader, DataTable, Badge, Card } from "@/components/admin/ui";

export const metadata = { title: "Users" };

export default async function AdminUsersPage() {
  const users = await listUsers();
  const admins = users.filter((u) => u.role === "admin").length;
  const editors = users.filter((u) => u.role === "editor").length;

  return (
    <>
      <PageHeader
        title="Users"
        description="Everyone who has signed in. Accounts are created the first time someone uses an emailed link."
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

      <DataTable head={["Email", "Name", "Role", "Change to"]}>
        {users.map((u) => (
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
        {users.length === 0 && (
          <tr>
            <td
              colSpan={4}
              className="px-4 py-8 text-center text-sm text-muted-foreground"
            >
              Nobody has signed in yet.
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
