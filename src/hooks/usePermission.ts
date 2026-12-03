import { useState, useEffect, useMemo, useCallback } from "react";
import { useEmployeePermissionsQuery } from "@/hooks/useEmployeeQueries";
import {
  hasPermission,
  getActiveUserPermissions,
  setActiveEmployeeCrudPermissions,
  type CrudAction,
} from "@/utils/permission-utils";
import { isUserAdmin } from "@/utils/branch-storage";
import { getUserInfo, getActiveBranchId } from "@/utils/auth-storage";
import { buildAccessUser } from "@/utils/access-user";

export function usePermission() {
  const userInfo = getUserInfo();
  const isAdmin = useMemo(
    () => isUserAdmin() || userInfo?.isSuperAdmin === true,
    [userInfo?.isSuperAdmin]
  );
  const employeeId = Number(userInfo?.employeeId || userInfo?.userId || 0);
  const orgId = Number(buildAccessUser().orgId || 0);
  const branchId = Number(getActiveBranchId() || 0);
  const { data: employeeCrudPermissions } = useEmployeePermissionsQuery(
    { orgId, branchId, employeeId },
    {
      enabled:
        !isAdmin &&
        Boolean(userInfo?.isEmployee || userInfo?.employeeId) &&
        orgId > 0 &&
        branchId > 0 &&
        employeeId > 0,
    }
  );
  const [permissions, setPermissions] = useState<string[]>(() => getActiveUserPermissions());

  useEffect(() => {
    const handleUpdate = () => {
      setPermissions(getActiveUserPermissions());
    };

    window.addEventListener("permissions-updated", handleUpdate);
    window.addEventListener("storage", handleUpdate);
    return () => {
      window.removeEventListener("permissions-updated", handleUpdate);
      window.removeEventListener("storage", handleUpdate);
    };
  }, []);

  useEffect(() => {
    if (employeeCrudPermissions) {
      setActiveEmployeeCrudPermissions(employeeId, branchId, employeeCrudPermissions);
    }
  }, [employeeCrudPermissions, employeeId, branchId]);

  const can = useCallback(
    (action: CrudAction, module: string): boolean => {
      return hasPermission(action, module, permissions);
    },
    [permissions]
  );

  const canRead = useCallback((module: string): boolean => can("read", module), [can]);
  const canCreate = useCallback((module: string): boolean => can("create", module), [can]);
  const canUpdate = useCallback((module: string): boolean => can("update", module), [can]);
  const canDelete = useCallback((module: string): boolean => can("delete", module), [can]);

  return {
    isAdmin,
    permissions,
    can,
    canRead,
    canCreate,
    canUpdate,
    canDelete,
  };
}

export default usePermission;
