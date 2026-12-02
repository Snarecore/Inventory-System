# Role-Based Menu & CRUD Permission Audit / Specification

## 1. Overview & How It Works (End-to-End Flow)
This document explains how **Employee Role-Based CRUD Access Control** will work between the Frontend and Backend, mapped directly to the active sidebar menus and submenus in `src/navigation/sidebar.ts`.

### Step-by-Step Flow:
1. **Admin Assigns Permissions (UI):**
   - Admin opens the **Employee / Role Permission** page.
   - The page renders the active **Menu & Submenu** list from `src/navigation/sidebar.ts`.
   - Next to each menu/submenu, there are 4 checkboxes: **Create**, **Read**, **Update**, **Delete**.
   - Admin checks the desired boxes and clicks **Save** → Frontend sends `PUT /api/employees/:employeeId/permissions`.
2. **Employee Logs In:**
   - Backend returns the employee's `permissions` map in `POST /api/login` (or `GET /api/auth/me`).
3. **Frontend Enforces UI Access:**
   - **Sidebar:** Only menus/submenus where `read: true` are shown. (If a parent menu has submenus, the parent is shown if at least one child has `read: true`).
   - **Action Buttons:** Inside each page, **Add/Create** button checks `create`, **Edit** button checks `update`, and **Delete** button checks `delete`.
4. **Backend Enforces Security:**
   - Every API endpoint checks the employee's permission via middleware and returns `403 Forbidden` if unauthorized.

---

## 2. Current Frontend Structure
- **Sidebar Config:** `src/navigation/sidebar.ts`
- **Active Routes:** `src/routes/index.tsx`
- Each menu item and submenu item has:
  - `id` (`menuId`) — Unique numeric ID
  - `name` — Display label in the sidebar
  - `path` — Frontend route path
  - `permissionKey` — Unique key used to map permissions (e.g., `dashboard.view`, `sales.list.view`, `products.view`)

---

## 3. Required Backend Implementation

### A. Database / Schema Design
For each Employee (or Role), store permissions mapped by `permissionKey` (and optionally `menuId`) with four boolean flags:
- `create` (boolean)
- `read` (boolean)
- `update` (boolean)
- `delete` (boolean)

### B. Required API Endpoints

#### 1. Get Employee Permissions
- **Endpoint:** `GET /api/employees/:employeeId/permissions`
- **Response (`200 OK`):**
```json
{
  "employeeId": 12,
  "roleName": "Sales Manager",
  "permissions": [
    {
      "menuId": 1,
      "key": "dashboard.view",
      "create": false,
      "read": true,
      "update": false,
      "delete": false
    },
    {
      "menuId": 22,
      "key": "sales.list.view",
      "create": true,
      "read": true,
      "update": true,
      "delete": false
    },
    {
      "menuId": 301,
      "key": "products.view",
      "create": true,
      "read": true,
      "update": false,
      "delete": false
    }
  ]
}
```

#### 2. Save / Update Employee Permissions
- **Endpoint:** `PUT /api/employees/:employeeId/permissions`
- **Request Body:**
```json
{
  "roleName": "Sales Manager",
  "permissions": [
    {
      "menuId": 1,
      "key": "dashboard.view",
      "create": false,
      "read": true,
      "update": false,
      "delete": false
    },
    {
      "menuId": 22,
      "key": "sales.list.view",
      "create": true,
      "read": true,
      "update": true,
      "delete": false
    }
  ]
}
```
- **Response (`200 OK`):**
```json
{
  "success": true,
  "message": "Permissions updated successfully"
}
```

#### 3. Login / Current User (`POST /api/login` or `GET /api/auth/me`)
Return `permissions` as a key-value map so the frontend can check access in $O(1)$ time (e.g., `permissions["sales.list.view"]?.read`):
```json
{
  "user": {
    "id": 12,
    "name": "Rahim",
    "role": "Sales Manager"
  },
  "permissions": {
    "dashboard.view": { "create": false, "read": true, "update": false, "delete": false },
    "sales.list.view": { "create": true, "read": true, "update": true, "delete": false },
    "products.view": { "create": true, "read": true, "update": false, "delete": false }
  }
}
```

### C. Backend Security (Middleware)
- Enforce permission checks on every protected backend route using middleware (do not rely solely on frontend hiding).
- Return `403 Forbidden` if the authenticated employee lacks the required `create`, `read`, `update`, or `delete` permission for that resource.

---

## 4. Active Menu & Submenu JSON Data (Ready for Backend)

Below is the **exact JSON payload** of all active menus and submenus (only pages that exist in `src/routes/index.tsx`). Your backend developer can use this directly to seed permissions or validate incoming `PUT /api/employees/:employeeId/permissions` requests.

```json
[
  { "menuId": 1, "section": "Main", "name": "Dashboard", "key": "dashboard.view", "path": "/admin", "create": false, "read": true, "update": false, "delete": false },

  { "menuId": 200, "section": "Categories", "name": "Product Category", "key": "category.product.view", "path": "/admin/product-category", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 205, "section": "Categories", "name": "Expense & Income", "key": "category.expenses.view", "path": "/admin/financial-categories", "create": false, "read": false, "update": false, "delete": false },

  { "menuId": 2, "section": "Trade", "name": "Sales", "key": "sales.view", "path": "/admin/sales", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 22, "section": "Trade", "name": "Sales List", "key": "sales.list.view", "path": "/admin/sales", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 28, "section": "Trade", "name": "Create Sale", "key": "sales.create.view", "path": "/admin/create-sale", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 29, "section": "Trade", "name": "Sales Returns", "key": "sales.return.view", "path": "/admin/sales-return", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 30, "section": "Trade", "name": "Create Return", "key": "sales.create_return.view", "path": "/admin/create-sales-return", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 295, "section": "Trade", "name": "Customer Collection", "key": "sales.collection.view", "path": "/admin/customer-collection", "create": false, "read": false, "update": false, "delete": false },

  { "menuId": 3, "section": "Trade", "name": "Purchase", "key": "purchase.view", "path": "/admin/purchases", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 26, "section": "Trade", "name": "Purchase List", "key": "purchase.list.view", "path": "/admin/purchases", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 27, "section": "Trade", "name": "Create Purchase", "key": "purchase.create.view", "path": "/admin/create-purchase", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 31, "section": "Trade", "name": "Purchase Returns", "key": "purchase.return.view", "path": "/admin/purchase-return", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 32, "section": "Trade", "name": "Create Return", "key": "purchase.create_return.view", "path": "/admin/create-purchase-return", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 395, "section": "Trade", "name": "Supplier Payment", "key": "purchase.payment.view", "path": "/admin/supplier-payment", "create": false, "read": false, "update": false, "delete": false },

  { "menuId": 4, "section": "Inventory", "name": "Inventory", "key": "inventory.view", "path": "/admin/products", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 301, "section": "Inventory", "name": "Product", "key": "products.view", "path": "/admin/products", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 302, "section": "Inventory", "name": "Create Product", "key": "products.create.view", "path": "/admin/create-product", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 37, "section": "Inventory", "name": "Stock Adjustment", "key": "inventory.adjustment.view", "path": "/admin/inventory/adjustment", "create": false, "read": false, "update": false, "delete": false },

  { "menuId": 7, "section": "People", "name": "Employee", "key": "employees.view", "path": "/admin/employees", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 71, "section": "People", "name": "Employee List", "key": "employees.list.view", "path": "/admin/employees", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 72, "section": "People", "name": "Employee Entry", "key": "employees.create", "path": "/admin/employee-entry", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 6, "section": "People", "name": "Parties", "key": "parties.view", "path": "/admin/parties", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 50, "section": "People", "name": "All Parties", "key": "parties.list.view", "path": "/admin/parties", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 51, "section": "People", "name": "Customers", "key": "customers.list.view", "path": "/admin/parties?type=CUSTOMER", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 52, "section": "People", "name": "Suppliers", "key": "suppliers.list.view", "path": "/admin/parties?type=SUPPLIER", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 125, "section": "People", "name": "Send SMS", "key": "settings.sms.view", "path": "/admin/sms", "create": false, "read": false, "update": false, "delete": false },

  { "menuId": 720, "section": "Finance", "name": "Dena Pawna", "key": "accounts.view", "path": "/admin/khatabook", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 700, "section": "Finance", "name": "Banking", "key": "accounts.cash_bank.view", "path": "/admin/banks", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 701, "section": "Finance", "name": "Bank", "key": "accounts.cash_bank.view", "path": "/admin/banks", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 703, "section": "Finance", "name": "MFS", "key": "accounts.cash_bank.view", "path": "/admin/mfs", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 9, "section": "Finance", "name": "Accounts", "key": "accounts.view", "path": "/admin/income", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 710, "section": "Finance", "name": "Income", "key": "income.view", "path": "/admin/income", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 711, "section": "Finance", "name": "Expense", "key": "expenses.view", "path": "/admin/expense", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 712, "section": "Finance", "name": "Fund Transfer", "key": "accounts.fund_transfer.view", "path": "/admin/fund-transfer", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 714, "section": "Finance", "name": "Opening Cash Balance", "key": "accounts.view", "path": "/admin/opening-cash-balance", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 715, "section": "Finance", "name": "Daily Cash Closing", "key": "accounts.view", "path": "/admin/cash-closing", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 66, "section": "Finance", "name": "Chart of Accounts", "key": "accounts.coa.view", "path": "/accounts/chart-of-accounts", "create": false, "read": false, "update": false, "delete": false },

  { "menuId": 15, "section": "Reports & Approvals", "name": "Reports", "key": "reports.view", "path": "/admin/reports/sales", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 96, "section": "Reports & Approvals", "name": "Sales Reports", "key": "reports.sales.view", "path": "/admin/reports/sales", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 97, "section": "Reports & Approvals", "name": "Purchase Register", "key": "reports.purchase.view", "path": "/admin/reports/purchase", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 129, "section": "Reports & Approvals", "name": "Sales Return Report", "key": "reports.sales_return.view", "path": "/admin/reports/sales-return", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 132, "section": "Reports & Approvals", "name": "Purchase Return Report", "key": "reports.purchase_return.view", "path": "/admin/reports/purchase-return", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 130, "section": "Reports & Approvals", "name": "Customer Collection Report", "key": "reports.customer_collection.view", "path": "/admin/reports/customer-collection", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 133, "section": "Reports & Approvals", "name": "Supplier Payment Report", "key": "reports.supplier_payment.view", "path": "/admin/reports/supplier-payment", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 128, "section": "Reports & Approvals", "name": "Cash Closing Report", "key": "reports.cash_closing.view", "path": "/admin/reports/cash-closing", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 131, "section": "Reports & Approvals", "name": "Dena Pawna Report", "key": "reports.view", "path": "/admin/reports/khatabook", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 134, "section": "Reports & Approvals", "name": "Cash Book", "key": "reports.view", "path": "/admin/reports/cash-book", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 135, "section": "Reports & Approvals", "name": "Bank Book", "key": "reports.view", "path": "/admin/reports/bank-book", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 136, "section": "Reports & Approvals", "name": "MFS Book", "key": "reports.view", "path": "/admin/reports/mfs-book", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 98, "section": "Reports & Approvals", "name": "Inventory Reports", "key": "reports.inventory.view", "path": "/admin/reports/inventory", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 99, "section": "Reports & Approvals", "name": "Customer Reports", "key": "reports.customer.view", "path": "/reports/customer", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 100, "section": "Reports & Approvals", "name": "Supplier Reports", "key": "reports.supplier.view", "path": "/reports/supplier", "create": false, "read": false, "update": false, "delete": false },

  { "menuId": 17, "section": "System", "name": "Administration", "key": "admin.view", "path": "/admin/users", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 113, "section": "System", "name": "Users", "key": "admin.users.view", "path": "/admin/users", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 114, "section": "System", "name": "Roles & Permissions", "key": "admin.roles.view", "path": "/admin/roles", "create": false, "read": false, "update": false, "delete": false },

  { "menuId": 18, "section": "System", "name": "Settings", "key": "settings.view", "path": "/admin/company", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 110, "section": "System", "name": "Business Profile", "key": "settings.business_profile.view", "path": "/admin/company", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 1105, "section": "System", "name": "Invoice Setup", "key": "settings.view", "path": "/admin/settings/invoice-profile", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 1106, "section": "System", "name": "Order Serial Settings", "key": "settings.view", "path": "/admin/settings/order-serial", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 109, "section": "System", "name": "Branch Management", "key": "settings.view", "path": "/admin/branches", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 125, "section": "System", "name": "Role Management", "key": "settings.view", "path": "/admin/settings/roles", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 124, "section": "System", "name": "Appearance", "key": "settings.view", "path": "/admin/settings/appearance", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 127, "section": "System", "name": "Website CMS", "key": "settings.view", "path": "/admin/home-page-cms", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 126, "section": "System", "name": "Subscription Packages", "key": "settings.view", "path": "/admin/packages", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 1265, "section": "System", "name": "Referral Profile", "key": "settings.view", "path": "/admin/settings/referral", "create": false, "read": false, "update": false, "delete": false },
  { "menuId": 121, "section": "System", "name": "SMS Bundles", "key": "settings.sms.view", "path": "/admin/settings/sms", "create": false, "read": false, "update": false, "delete": false }
]
```

| Section | Menu / Submenu | `menuId` | `permissionKey` | `path` |
| :--- | :--- | :--- | :--- | :--- |
| **Main** | Dashboard | `1` | `dashboard.view` | `/admin` |
| **Categories** | Product Category | `200` | *(none)* | `/admin/product-category` |
| **Categories** | Expense & Income | `205` | `category.expenses.view` | `/admin/financial-categories` |
| **Trade** | Sales (Parent) | `2` | `sales.view` | `/admin/sales` |
| **Trade** | ↳ Sales List | `22` | `sales.list.view` | `/admin/sales` |
| **Trade** | ↳ Create Sale | `28` | `sales.create.view` | `/admin/create-sale` |
| **Trade** | ↳ Sales Returns | `29` | `sales.return.view` | `/admin/sales-return` |
| **Trade** | ↳ Create Return | `30` | `sales.create_return.view` | `/admin/create-sales-return` |
| **Trade** | ↳ Customer Collection | `295` | `sales.collection.view` | `/admin/customer-collection` |
| **Trade** | Purchase (Parent) | `3` | `purchase.view` | `/admin/purchases` |
| **Trade** | ↳ Purchase List | `26` | `purchase.list.view` | `/admin/purchases` |
| **Trade** | ↳ Create Purchase | `27` | `purchase.create.view` | `/admin/create-purchase` |
| **Trade** | ↳ Purchase Returns | `31` | `purchase.return.view` | `/admin/purchase-return` |
| **Trade** | ↳ Create Return | `32` | `purchase.create_return.view` | `/admin/create-purchase-return` |
| **Trade** | ↳ Supplier Payment | `395` | `purchase.payment.view` | `/admin/supplier-payment` |
| **Inventory** | Inventory (Parent) | `4` | `inventory.view` | `/admin/products` |
| **Inventory** | ↳ Product | `301` | `products.view` | `/admin/products` |
| **Inventory** | ↳ Create Product | `302` | `products.create.view` | `/admin/create-product` |
| **Inventory** | ↳ Stock Adjustment | `37` | `inventory.adjustment.view` | `/admin/inventory/adjustment` |
| **People** | Employee (Parent) | `7` | `employees.view` | `/admin/employees` |
| **People** | ↳ Employee List | `71` | `employees.list.view` | `/admin/employees` |
| **People** | ↳ Employee Entry | `72` | `employees.create` | `/admin/employee-entry` |
| **People** | Parties (Parent) | `6` | `parties.view` | `/admin/parties` |
| **People** | ↳ All Parties | `50` | `parties.list.view` | `/admin/parties` |
| **People** | ↳ Customers | `51` | `customers.list.view` | `/admin/parties?type=CUSTOMER` |
| **People** | ↳ Suppliers | `52` | `suppliers.list.view` | `/admin/parties?type=SUPPLIER` |
| **People** | Send SMS | `125` | `settings.sms.view` | `/admin/sms` |
| **Finance** | Dena Pawna | `720` | `accounts.view` | `/admin/khatabook` |
| **Finance** | Banking (Parent) | `700` | `accounts.cash_bank.view` | `/admin/banks` |
| **Finance** | ↳ Bank | `701` | `accounts.cash_bank.view` | `/admin/banks` |
| **Finance** | ↳ MFS | `703` | `accounts.cash_bank.view` | `/admin/mfs` |
| **Finance** | Accounts (Parent) | `9` | `accounts.view` | `/admin/income` |
| **Finance** | ↳ Income | `710` | `income.view` | `/admin/income` |
| **Finance** | ↳ Expense | `711` | `expenses.view` | `/admin/expense` |
| **Finance** | ↳ Fund Transfer | `712` | `accounts.fund_transfer.view` | `/admin/fund-transfer` |
| **Finance** | ↳ Opening Cash Balance | `714` | `accounts.view` | `/admin/opening-cash-balance` |
| **Finance** | ↳ Daily Cash Closing | `715` | `accounts.view` | `/admin/cash-closing` |
| **Finance** | ↳ Chart of Accounts | `66` | `accounts.coa.view` | `/accounts/chart-of-accounts` |
| **Reports & Approvals** | Reports (Parent) | `15` | `reports.view` | `/admin/reports/sales` |
| **Reports & Approvals** | ↳ Sales Reports | `96` | `reports.sales.view` | `/admin/reports/sales` |
| **Reports & Approvals** | ↳ Purchase Register | `97` | `reports.purchase.view` | `/admin/reports/purchase` |
| **Reports & Approvals** | ↳ Sales Return Report | `129` | `reports.sales_return.view` | `/admin/reports/sales-return` |
| **Reports & Approvals** | ↳ Purchase Return Report | `132` | `reports.purchase_return.view` | `/admin/reports/purchase-return` |
| **Reports & Approvals** | ↳ Customer Collection Report | `130` | `reports.customer_collection.view` | `/admin/reports/customer-collection` |
| **Reports & Approvals** | ↳ Supplier Payment Report | `133` | `reports.supplier_payment.view` | `/admin/reports/supplier-payment` |
| **Reports & Approvals** | ↳ Cash Closing Report | `128` | `reports.cash_closing.view` | `/admin/reports/cash-closing` |
| **Reports & Approvals** | ↳ Dena Pawna Report | `131` | `reports.view` | `/admin/reports/khatabook` |
| **Reports & Approvals** | ↳ Cash Book | `134` | `reports.view` | `/admin/reports/cash-book` |
| **Reports & Approvals** | ↳ Bank Book | `135` | `reports.view` | `/admin/reports/bank-book` |
| **Reports & Approvals** | ↳ MFS Book | `136` | `reports.view` | `/admin/reports/mfs-book` |
| **Reports & Approvals** | ↳ Inventory Reports | `98` | `reports.inventory.view` | `/admin/reports/inventory` |
| **Reports & Approvals** | ↳ Customer Reports | `99` | `reports.customer.view` | `/reports/customer` |
| **Reports & Approvals** | ↳ Supplier Reports | `100` | `reports.supplier.view` | `/reports/supplier` |
| **System** | Administration (Parent) | `17` | `admin.view` | `/admin/users` |
| **System** | ↳ Users | `113` | `admin.users.view` | `/admin/users` |
| **System** | ↳ Roles & Permissions | `114` | `admin.roles.view` | `/admin/roles` |
| **System** | Settings (Parent) | `18` | `settings.view` | `/admin/company` |
| **System** | ↳ Business Profile | `110` | `settings.business_profile.view` | `/admin/company` |
| **System** | ↳ Invoice Setup | `1105` | `settings.view` | `/admin/settings/invoice-profile` |
| **System** | ↳ Order Serial Settings | `1106` | `settings.view` | `/admin/settings/order-serial` |
| **System** | ↳ Branch Management | `109` | `settings.view` | `/admin/branches` |
| **System** | ↳ Role Management | `125` | `settings.view` | `/admin/settings/roles` |
| **System** | ↳ Appearance | `124` | `settings.view` | `/admin/settings/appearance` |
| **System** | ↳ Website CMS | `127` | `settings.view` | `/admin/home-page-cms` |
| **System** | ↳ Subscription Packages | `126` | `settings.view` | `/admin/packages` |
| **System** | ↳ Referral Profile | `1265` | `settings.view` | `/admin/settings/referral` |
| **System** | ↳ SMS Bundles | `121` | `settings.sms.view` | `/admin/settings/sms` |
