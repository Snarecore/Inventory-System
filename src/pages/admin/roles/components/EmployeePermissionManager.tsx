import { useMemo, useState } from "react";
import { useBranchListQuery } from "@/hooks/useBranchQueries";
import {
  useEmployeePermissionsQuery,
  useSaveEmployeePermissionsMutation,
} from "@/hooks/useEmployeeQueries";
import { menu } from "@/navigation/sidebar";
import { buildAccessUser } from "@/utils/access-user";
import type {
  EmployeeCrudAction,
  EmployeeItem,
  EmployeePermissionActions,
  EmployeePermissionMap,
} from "@/types/employee.types";

const ACTIONS: { key: EmployeeCrudAction; label: string }[] = [
  { key: "create", label: "Create" },
  { key: "read", label: "Read" },
  { key: "update", label: "Update" },
  { key: "delete", label: "Delete" },
];

type SidebarMenuItem = {
  name: string;
  permissionKey?: string;
  subItems?: SidebarMenuItem[];
};

type PermissionRow = {
  key: string;
  labels: string[];
  section: string;
};

const getPermissionRows = (savedPermissions: EmployeePermissionMap): PermissionRow[] => {
  const rowsByKey = new Map<string, PermissionRow>();

  (menu as { sectionName: string; items: SidebarMenuItem[] }[]).forEach((section) => {
    section.items.forEach((item) => {
      [item, ...(item.subItems || [])].forEach((menuItem) => {
        const key = menuItem.permissionKey?.trim();
        if (!key) return;

        const existing = rowsByKey.get(key);
        if (existing) {
          if (!existing.labels.includes(menuItem.name)) existing.labels.push(menuItem.name);
          return;
        }

        rowsByKey.set(key, {
          key,
          labels: [menuItem.name],
          section: section.sectionName,
        });
      });
    });
  });

  Object.keys(savedPermissions).forEach((key) => {
    if (!rowsByKey.has(key)) {
      rowsByKey.set(key, {
        key,
        labels: [key],
        section: "Other Permissions",
      });
    }
  });

  return Array.from(rowsByKey.values());
};

const emptyActions = (): EmployeePermissionActions => ({
  create: false,
  read: false,
  update: false,
  delete: false,
});

const normalizeActions = (value: unknown): EmployeePermissionActions => {
  const actions =
    value && typeof value === "object"
      ? (value as Partial<Record<EmployeeCrudAction, unknown>>)
      : {};

  return {
    create: actions.create === true || actions.create === 1 || actions.create === "true" || actions.create === "1",
    read: actions.read === true || actions.read === 1 || actions.read === "true" || actions.read === "1",
    update: actions.update === true || actions.update === 1 || actions.update === "true" || actions.update === "1",
    delete: actions.delete === true || actions.delete === 1 || actions.delete === "true" || actions.delete === "1",
  };
};

const EmployeePermissionManager = ({
  employee,
  initialBranchId,
  onBack,
}: {
  employee: EmployeeItem;
  initialBranchId?: number;
  onBack: () => void;
}) => {
  const accessUser = buildAccessUser();
  const organizationId = Number(employee.organizationId || accessUser.orgId);
  const employeeId = Number(employee.id || (employee as any).employeeId);
  const { data: branches = [], isLoading: isLoadingBranches } = useBranchListQuery();
  const [branchId, setBranchId] = useState(() =>
    String(initialBranchId || accessUser.branchId || "")
  );

  const scope = {
    orgId: organizationId,
    branchId: Number(branchId),
    employeeId,
  };
  const {
    data: savedPermissions = {},
    isLoading: isLoadingPermissions,
    isFetching,
    error: permissionsError,
  } = useEmployeePermissionsQuery(scope);
  const [draft, setDraft] = useState<{
    scopeKey: string;
    permissions: EmployeePermissionMap;
  }>({ scopeKey: "", permissions: {} });
  const mutation = useSaveEmployeePermissionsMutation();

  const rows = useMemo(() => getPermissionRows(savedPermissions), [savedPermissions]);
  const groupedRows = useMemo(
    () =>
      rows.reduce<Record<string, PermissionRow[]>>((groups, row) => {
        (groups[row.section] ||= []).push(row);
        return groups;
      }, {}),
    [rows]
  );

  const permissionScopeKey = `${organizationId}:${scope.branchId}:${employeeId}`;
  const savedDraft = useMemo(() => {
    const nextDraft: EmployeePermissionMap = {};
    rows.forEach(({ key }) => {
      nextDraft[key] = normalizeActions(savedPermissions[key]);
    });
    return nextDraft;
  }, [rows, savedPermissions]);
  const activeDraft =
    draft.scopeKey === permissionScopeKey ? draft.permissions : savedDraft;

  const updateDraft = (permissions: EmployeePermissionMap) => {
    setDraft({ scopeKey: permissionScopeKey, permissions });
  };

  const togglePermission = (key: string, action: EmployeeCrudAction, checked: boolean) => {
    updateDraft({
      ...activeDraft,
      [key]: {
        ...(activeDraft[key] || emptyActions()),
        [action]: checked,
      },
    });
  };

  const toggleAll = (action: EmployeeCrudAction, checked: boolean) => {
    const next = { ...activeDraft };
    rows.forEach(({ key }) => {
      next[key] = {
        ...(next[key] || emptyActions()),
        [action]: checked,
      };
    });
    updateDraft(next);
  };

  const handleSave = () => {
    if (!organizationId || !scope.branchId || !employeeId) return;

    mutation.mutate({
      ...scope,
      updatedBy: accessUser.phone || "",
      permissions: activeDraft,
    });
  };

  const isLoading = isLoadingBranches || isLoadingPermissions || isFetching;
  const canSave = organizationId > 0 && scope.branchId > 0 && employeeId > 0;

  return (
    <section className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-3 shadow-sm dark:border-gray-700 dark:bg-gray-900 sm:p-5">
      <header className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg border border-gray-200 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:text-gray-200 dark:hover:bg-gray-800"
          >
            Back
          </button>
          <div>
            <h2 className="text-base font-bold text-gray-900 dark:text-gray-100">
              CRUD Permissions
            </h2>
            <p className="mt-0.5 text-sm text-gray-500 dark:text-gray-400">
              {employee.fullName || `Employee #${employeeId}`} · {employee.employeeCode || `EMP-${employeeId}`}
            </p>
          </div>
        </div>

        <label className="flex items-center gap-2 text-sm font-medium text-gray-700 dark:text-gray-200">
          Branch
          <select
            value={branchId}
            onChange={(event) => setBranchId(event.target.value)}
            disabled={isLoadingBranches || branches.length === 0}
            className="min-w-52 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-gray-600 dark:bg-gray-800"
          >
            <option value="">Select branch</option>
            {branches.map((branch) => {
              const id = Number(branch.branchId ?? branch.id);
              return (
                <option key={id} value={id}>
                  {branch.name || `Branch #${id}`}
                </option>
              );
            })}
          </select>
        </label>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-gray-50 px-3 py-2 dark:bg-gray-800/70">
        <p className="text-xs text-gray-600 dark:text-gray-300">
          Configure Create, Read, Update, and Delete for each menu permission key.
        </p>
        <button
          type="button"
          onClick={() => updateDraft(Object.fromEntries(rows.map(({ key }) => [key, emptyActions()])))}
          disabled={isLoading || rows.length === 0}
          className="text-xs font-semibold text-red-600 hover:text-red-700 disabled:opacity-50 dark:text-red-400"
        >
          Clear all
        </button>
      </div>

      {permissionsError && (
        <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/30 dark:text-red-300">
          Could not load permissions: {permissionsError.message}
        </div>
      )}

      {!scope.branchId ? (
        <div className="rounded-lg border border-dashed border-gray-300 p-8 text-center text-sm text-gray-500 dark:border-gray-700">
          Select a branch to load and configure this employee&apos;s permissions.
        </div>
      ) : isLoading ? (
        <div className="py-10 text-center text-sm text-gray-500">Loading permissions…</div>
      ) : (
        <div className="overflow-x-auto rounded-lg border border-gray-200 dark:border-gray-700">
          <table className="w-full min-w-[760px] border-collapse text-sm">
            <thead className="bg-gray-50 text-xs uppercase text-gray-600 dark:bg-gray-800 dark:text-gray-300">
              <tr>
                <th scope="col" className="px-4 py-3 text-left">Menu / Submenu</th>
                <th scope="col" className="px-3 py-3 text-left">Permission key</th>
                {ACTIONS.map(({ key, label }) => (
                  <th scope="col" key={key} className="px-3 py-3 text-center">
                    <span className="mb-1 block">{label}</span>
                    <input
                      type="checkbox"
                      aria-label={`Toggle all ${label.toLowerCase()} permissions`}
                      checked={rows.length > 0 && rows.every(({ key: rowKey }) => activeDraft[rowKey]?.[key])}
                      onChange={(event) => toggleAll(key, event.target.checked)}
                      className="accent-sky-600"
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Object.entries(groupedRows).map(([section, sectionRows]) => (
                <FragmentGroup key={section} section={section} rows={sectionRows} draft={activeDraft} onToggle={togglePermission} />
              ))}
            </tbody>
          </table>
        </div>
      )}

      <footer className="flex justify-end border-t border-gray-100 pt-3 dark:border-gray-800">
        <button
          type="button"
          onClick={handleSave}
          disabled={!canSave || isLoading || mutation.isPending || Boolean(permissionsError)}
          className="rounded-lg bg-[var(--primary-color,#009fe3)] px-5 py-2 text-sm font-semibold text-white hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {mutation.isPending ? "Saving permissions…" : "Save permissions"}
        </button>
      </footer>
    </section>
  );
};

const FragmentGroup = ({
  section,
  rows,
  draft,
  onToggle,
}: {
  section: string;
  rows: PermissionRow[];
  draft: EmployeePermissionMap;
  onToggle: (key: string, action: EmployeeCrudAction, checked: boolean) => void;
}) => (
  <>
    <tr className="bg-gray-50/70 dark:bg-gray-800/50">
      <th colSpan={6} className="px-4 py-2 text-left text-xs font-bold uppercase tracking-wide text-gray-600 dark:text-gray-300">
        {section}
      </th>
    </tr>
    {rows.map((row) => (
      <tr key={row.key} className="border-t border-gray-100 dark:border-gray-800">
        <td className="px-4 py-3 font-medium text-gray-800 dark:text-gray-100">
          {row.labels.join(" / ")}
        </td>
        <td className="px-3 py-3 font-mono text-xs text-gray-500 dark:text-gray-400">{row.key}</td>
        {ACTIONS.map(({ key, label }) => (
          <td key={key} className="px-3 py-3 text-center">
            <input
              type="checkbox"
              checked={draft[row.key]?.[key] ?? false}
              onChange={(event) => onToggle(row.key, key, event.target.checked)}
              aria-label={`${label} permission for ${row.labels[0]}`}
              className="h-4 w-4 accent-sky-600"
            />
          </td>
        ))}
      </tr>
    ))}
  </>
);

export default EmployeePermissionManager;
