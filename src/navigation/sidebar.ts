import {
	FaThLarge,
	FaShoppingCart,
	FaShoppingBag,
	FaBoxes,
	FaUsers,
	FaBookOpen,
	FaReceipt,
	FaPercent,
	FaBuilding,
	FaChartPie,
	FaChartBar,
	FaCheckCircle,
	FaShieldAlt,
	FaCog,
	FaLandmark,
	FaPaperPlane,
} from "react-icons/fa";
import type { IconType } from "react-icons";

export interface NavigationSubItem {
	id: number;
	name: string;
	title?: string;
	apiNameEn?: string;
	apiNameBn?: string;
	iconUrl?: string;
	path: string;
	permissionKey?: string;
	isLock?: boolean;
}

export interface NavigationMenuItem {
	id: number;
	name: string;
	title?: string;
	apiNameEn?: string;
	apiNameBn?: string;
	iconUrl?: string;
	icon: IconType;
	path: string;
	permissionKey?: string;
	subItems: NavigationSubItem[];
	isLock?: boolean;
}

export interface NavigationSection {
	sectionName: string;
	items: NavigationMenuItem[];
}

export const menu: NavigationSection[] = [
	{
		sectionName: "Main",
		items: [
			{
				id: 1,
				name: "Dashboard",
				title: "Dashboard",
				icon: FaThLarge,
				path: "/admin",
				permissionKey: "dashboard.view",
				subItems: [],
			},
		],
	},
	{
		sectionName: "Categories",
		items: [
			{
				id: 200,
				name: "Product Category",
				title: "Product Category",
				icon: FaBoxes,
				path: "/admin/product-category",
				permissionKey: "category.products.view",
				subItems: [],
			},

			{
				id: 205,
				name: "Expense & Income",
				title: "Expense & Income",
				icon: FaReceipt,
				path: "/admin/financial-categories",
				permissionKey: "category.expenses.view",
				subItems: [],
			},
		],
	},
	{
		sectionName: "Trade",
		items: [
			{
				id: 2,
				name: "Sales",
				title: "Sales",
				icon: FaShoppingCart,
				path: "/admin/sales",
				permissionKey: "sales.view",
				subItems: [
					{ id: 22, name: "Sales List", path: "/admin/sales", permissionKey: "sales.list.view" },
					{ id: 28, name: "Create Sale", path: "/admin/create-sale", permissionKey: "sales.create.view" },
					{ id: 290, name: "Quotations", path: "/admin/quotations", permissionKey: "sales.list.view" },
					{ id: 29, name: "Sales Returns", path: "/admin/sales-return", permissionKey: "sales.return.view" },
					{ id: 30, name: "Create Return", path: "/admin/create-sales-return", permissionKey: "sales.create_return.view" },
					{ id: 295, name: "Customer Collection", path: "/admin/customer-collection", permissionKey: "sales.collection.view" },
				],
			},


			{
				id: 3,
				name: "Purchase",
				title: "Purchase",
				icon: FaShoppingBag,
				path: "/admin/purchases",
				permissionKey: "purchase.view",
				subItems: [
					{ id: 26, name: "Purchase List", path: "/admin/purchases", permissionKey: "purchase.list.view" },
					{ id: 27, name: "Create Purchase", path: "/admin/create-purchase", permissionKey: "purchase.create.view" },
					{ id: 291, name: "Work Orders", path: "/admin/work-orders", permissionKey: "purchase.list.view" },
					{ id: 31, name: "Purchase Returns", path: "/admin/purchase-return", permissionKey: "purchase.return.view" },
					{ id: 32, name: "Create Return", path: "/admin/create-purchase-return", permissionKey: "purchase.create_return.view" },
					{ id: 395, name: "Supplier Payment", path: "/admin/supplier-payment", permissionKey: "purchase.payment.view" },
				],
			},
		],
	},
	{
		sectionName: "Inventory",
		items: [
			{
				id: 4,
				name: "Product",
				title: "Product",
				icon: FaBoxes,
				path: "/admin/products",
				permissionKey: "inventory.view",
				subItems: [
					{ id: 302, name: "Create Product", path: "/admin/create-product", permissionKey: "products.create.view" },
					{ id: 37, name: "Stock Adjustment", path: "/admin/inventory/adjustment", permissionKey: "inventory.adjustment.view" },
				],
			},
		],
	},
	{
		sectionName: "People",
		items: [
			{
				id: 7,
				name: "Employee",
				title: "Employee",
				icon: FaUsers,
				path: "/admin/employees",
				permissionKey: "employees.view",
				subItems: [
					{ id: 71, name: "Employee List", path: "/admin/employees", permissionKey: "employees.list.view" },
					{ id: 72, name: "Employee Entry", path: "/admin/employee-entry", permissionKey: "employees.create" },
				],
			},
			{
				id: 6,
				name: "Parties",
				title: "Parties",
				icon: FaUsers,
				path: "/admin/parties",
				permissionKey: "parties.view",
				subItems: [
					{ id: 50, name: "All Parties", path: "/admin/parties", permissionKey: "parties.list.view" },
					{ id: 51, name: "Customers", path: "/admin/parties?type=CUSTOMER", permissionKey: "customers.list.view" },
					{ id: 52, name: "Suppliers", path: "/admin/parties?type=SUPPLIER", permissionKey: "suppliers.list.view" },
				],
			},
			{
				id: 125,
				name: "Send SMS",
				title: "Send SMS",
				icon: FaPaperPlane,
				path: "/admin/sms",
				permissionKey: "settings.sms.view",
				subItems: [],
			},
		],
	},
	{
		sectionName: "Finance",
		items: [
			{
				id: 720,
				name: "Dena Pawna",
				title: "Dena Pawna (Ledger)",
				icon: FaBookOpen,
				path: "/admin/khatabook",
				permissionKey: "accounts.view",
				subItems: [],
			},
			{
				id: 700,
				name: "Banking",
				title: "Banking",
				icon: FaLandmark,
				path: "/admin/banks",
				permissionKey: "accounts.cash_bank.view",
				subItems: [
					{ id: 701, name: "Bank", path: "/admin/banks", permissionKey: "accounts.cash_bank.view" },
					{ id: 703, name: "MFS", path: "/admin/mfs", permissionKey: "accounts.cash_bank.view" },
				],
			},
			{
				id: 9,
				name: "Accounts",
				title: "Accounts",
				icon: FaBookOpen,
				path: "/admin/income",
				permissionKey: "accounts.view",
				subItems: [
					{ id: 710, name: "Income", path: "/admin/income", permissionKey: "income.view" },
					{ id: 711, name: "Expense", path: "/admin/expense", permissionKey: "expenses.view" },
					{ id: 712, name: "Fund Transfer", path: "/admin/fund-transfer", permissionKey: "accounts.fund_transfer.view" },
					{ id: 714, name: "Opening Cash Balance", path: "/admin/opening-cash-balance", permissionKey: "accounts.view" },
					{ id: 715, name: "Daily Cash Closing", path: "/admin/cash-closing", permissionKey: "accounts.view" },
					{ id: 66, name: "Chart of Accounts", path: "/accounts/chart-of-accounts", permissionKey: "accounts.coa.view" },
					{ id: 67, name: "Journal Voucher", path: "/accounts/journal-voucher", permissionKey: "accounts.journal_voucher.view" },
					{ id: 68, name: "Payment Voucher", path: "/accounts/payment-voucher", permissionKey: "accounts.payment_voucher.view" },
					{ id: 69, name: "Receipt Voucher", path: "/accounts/receipt-voucher", permissionKey: "accounts.receipt_voucher.view" },
					{ id: 70, name: "Contra Voucher", path: "/accounts/contra-voucher", permissionKey: "accounts.contra_voucher.view" },
					{ id: 71, name: "General Ledger", path: "/accounts/general-ledger", permissionKey: "accounts.general_ledger.view" },
					{ id: 73, name: "Bank Reconciliation", path: "/accounts/bank-reconciliation", permissionKey: "accounts.bank_recon.view" },
				],
			},
			{
				id: 11,
				name: "Tax / VAT",
				title: "Tax / VAT",
				icon: FaPercent,
				path: "/tax/configuration",
				permissionKey: "tax.view",
				subItems: [
					{ id: 78, name: "VAT Configuration", path: "/tax/configuration", permissionKey: "tax.configuration.view" },
					{ id: 79, name: "VAT Sales", path: "/tax/vat-sales", permissionKey: "tax.vat_sales.view" },
					{ id: 80, name: "VAT Purchase", path: "/tax/vat-purchase", permissionKey: "tax.vat_purchase.view" },
					{ id: 81, name: "TDS", path: "/tax/tds", permissionKey: "tax.tds.view" },
					{ id: 82, name: "VAT Reports", path: "/tax/reports", permissionKey: "tax.reports.view" },
				],
			},
			{
				id: 12,
				name: "Assets",
				title: "Assets",
				icon: FaBuilding,
				path: "/assets/register",
				permissionKey: "assets.view",
				subItems: [
					{ id: 83, name: "Asset Register", path: "/assets/register", permissionKey: "assets.register.view" },
					{ id: 84, name: "Asset Purchase", path: "/assets/purchase", permissionKey: "assets.purchase.view" },
					{ id: 85, name: "Asset Transfer", path: "/assets/transfer", permissionKey: "assets.transfer.view" },
					{ id: 86, name: "Depreciation", path: "/assets/depreciation", permissionKey: "assets.depreciation.view" },
					{ id: 87, name: "Asset Disposal", path: "/assets/disposal", permissionKey: "assets.disposal.view" },
				],
			},
			{
				id: 13,
				name: "Budget",
				title: "Budget",
				icon: FaChartPie,
				path: "/budget/setup",
				permissionKey: "budget.view",
				subItems: [
					{ id: 88, name: "Budget Setup", path: "/budget/setup", permissionKey: "budget.setup.view" },
					{ id: 89, name: "Cost Centers", path: "/budget/cost-centers", permissionKey: "budget.cost_centers.view" },
					{ id: 90, name: "Profit Centers", path: "/budget/profit-centers", permissionKey: "budget.profit_centers.view" },
					{ id: 91, name: "Budget vs Actual", path: "/budget/vs-actual", permissionKey: "budget.vs_actual.view" },
				],
			},
		],
	},
	{
		sectionName: "Reports & Approvals",
		items: [
			{
				id: 15,
				name: "Reports",
				title: "Reports",
				icon: FaChartBar,
				path: "/admin/reports/sales",
				permissionKey: "reports.view",
				subItems: [
					{ id: 96, name: "Sales Reports", path: "/admin/reports/sales", permissionKey: "reports.sales.view" },
					{ id: 97, name: "Purchase Register", path: "/admin/reports/purchase", permissionKey: "reports.purchase.view" },
					{ id: 129, name: "Sales Return Report", path: "/admin/reports/sales-return", permissionKey: "reports.sales_return.view" },
					{ id: 132, name: "Purchase Return Report", path: "/admin/reports/purchase-return", permissionKey: "reports.purchase_return.view" },
					{ id: 130, name: "Customer Collection Report", path: "/admin/reports/customer-collection", permissionKey: "reports.customer_collection.view" },
					{ id: 133, name: "Supplier Payment Report", path: "/admin/reports/supplier-payment", permissionKey: "reports.supplier_payment.view" },
					{ id: 128, name: "Cash Closing Report", path: "/admin/reports/cash-closing", permissionKey: "reports.cash_closing.view" },
					{ id: 131, name: "Dena Pawna Report", path: "/admin/reports/khatabook", permissionKey: "reports.view" },
					{ id: 134, name: "Cash Book", path: "/admin/reports/cash-book", permissionKey: "reports.view" },
					{ id: 135, name: "Bank Book", path: "/admin/reports/bank-book", permissionKey: "reports.view" },
					{ id: 136, name: "MFS Book", path: "/admin/reports/mfs-book", permissionKey: "reports.view" },
					{ id: 98, name: "Inventory Reports", path: "/admin/reports/inventory", permissionKey: "reports.inventory.view" },
					{ id: 99, name: "Customer Reports", path: "/reports/customer", permissionKey: "reports.customer.view" },
					{ id: 100, name: "Supplier Reports", path: "/reports/supplier", permissionKey: "reports.supplier.view" },
					{ id: 101, name: "Accounting Reports", path: "/reports/accounting", permissionKey: "reports.accounting.view" },
					{ id: 102, name: "Tax Reports", path: "/reports/tax", permissionKey: "reports.tax.view" },
					{ id: 103, name: "Financial Statements", path: "/reports/financial-statements", permissionKey: "reports.financial.view" },
				],
			},
			{
				id: 16,
				name: "Approvals",
				title: "Approvals",
				icon: FaCheckCircle,
				path: "/approvals/pending",
				permissionKey: "approvals.view",
				subItems: [
					{ id: 104, name: "Pending Approvals", path: "/approvals/pending", permissionKey: "approvals.pending.view" },
					{ id: 105, name: "Sales", path: "/approvals/sales", permissionKey: "approvals.sales.view" },
					{ id: 106, name: "Purchase", path: "/approvals/purchase", permissionKey: "approvals.purchase.view" },
					{ id: 107, name: "Payments", path: "/approvals/payments", permissionKey: "approvals.payments.view" },
					{ id: 108, name: "Expenses", path: "/approvals/expenses", permissionKey: "approvals.expenses.view" },
					{ id: 109, name: "Inventory", path: "/approvals/inventory", permissionKey: "approvals.inventory.view" },
				],
			},
		],
	},
	{
		sectionName: "System",
		items: [
			{
				id: 17,
				name: "Administration",
				title: "Administration",
				icon: FaShieldAlt,
				path: "/admin/users",
				permissionKey: "admin.view",
				subItems: [
					{ id: 111, name: "Financial Year", path: "/admin/financial-year", permissionKey: "admin.financial_year.view" },
					{ id: 112, name: "Numbering", path: "/admin/numbering", permissionKey: "admin.numbering.view" },
					{ id: 113, name: "Users", path: "/admin/users", permissionKey: "admin.users.view" },
					{ id: 114, name: "Roles & Permissions", path: "/admin/roles", permissionKey: "admin.roles.view" },
					{ id: 115, name: "Workflow", path: "/admin/workflow", permissionKey: "admin.workflow.view" },
					{ id: 116, name: "Notifications", path: "/admin/notifications", permissionKey: "admin.notifications.view" },
					{ id: 117, name: "Audit Log", path: "/admin/audit-log", permissionKey: "admin.audit_log.view" },
				],
			},
			{
				id: 18,
				name: "Settings",
				title: "Settings",
				icon: FaCog,
				path: "/admin/company",
				permissionKey: "settings.view",
				subItems: [
					{ id: 110, name: "Business Profile", path: "/admin/company", permissionKey: "settings.business_profile.view" },
					{ id: 1105, name: "Invoice Setup", path: "/admin/settings/invoice-profile", permissionKey: "settings.view" },
					{ id: 1106, name: "Order Serial Settings", path: "/admin/settings/order-serial", permissionKey: "settings.view" },
					{ id: 109, name: "Branch Management", path: "/admin/branches", permissionKey: "settings.view" },
					{ id: 125, name: "Role Management", path: "/admin/settings/roles", permissionKey: "settings.view" },
					{ id: 124, name: "Appearance", path: "/admin/settings/appearance", permissionKey: "settings.view" },
					{ id: 127, name: "Website CMS", title: "Website CMS", path: "/admin/home-page-cms", permissionKey: "settings.view" },
					{ id: 126, name: "Subscription Packages", title: "Subscription Packages", path: "/admin/packages", permissionKey: "settings.view" },
					{ id: 1265, name: "Referral Profile", title: "Referral Profile", path: "/admin/settings/referral", permissionKey: "settings.view" },
					{ id: 118, name: "System Settings", title: "System Settings", path: "/settings/system", permissionKey: "settings.system.view" },
					{ id: 119, name: "Payment Methods", path: "/settings/payment-methods", permissionKey: "settings.payment_methods.view" },
					{ id: 120, name: "Tax / VAT", path: "/settings/tax", permissionKey: "settings.tax.view" },
					{ id: 121, name: "SMS Bundles", path: "/admin/settings/sms", permissionKey: "settings.sms.view" },
					{ id: 122, name: "Email", path: "/settings/email", permissionKey: "settings.email.view" },
					{ id: 123, name: "Integrations", path: "/settings/integrations", permissionKey: "settings.integrations.view" },
				],
			},
		],
	},
];