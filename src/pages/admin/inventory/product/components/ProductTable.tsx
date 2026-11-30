import { useState, useMemo } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { FiEye, FiEdit, FiTrash2 } from "react-icons/fi";
import { Link } from "react-router-dom";
import {
    TableContainer,
    TableToolbar,
    TableScroll,
    Table,
    TableHead,
    TableTh,
    TableBody,
    TablePaginationFooter,
    TableSkeleton,
    EmptyState,
    Modal,
    DeleteModal,
    Search,
    DropdownFilter,
    ColumnVisibilityDropdown,
    type ColumnItem,
} from "@/components/common";
import { showErrorToast } from "@/utils/toast-utils";
import { useAPI } from "@/hooks/useApi";
import apiConfig from "@/config/api.json";
import { productListQueryKey, productQueryKey } from "@/config/query-key";
import { buildAccessUser, withBranchScope } from "@/utils/access-user";
import type { ProductItem } from "@/types";
import { getProductStockDisplay } from "@/utils/product-unit";
import { usePermission } from "@/hooks/usePermission";

interface ProductTableProps {
    products: ProductItem[];
    totalCount: number;
    isLoading?: boolean;
    isFetching?: boolean;
    pageCount: number;
    currentPageNumber: number;
    setCurrentPageNumber: React.Dispatch<React.SetStateAction<number>>;
    dataLimit: number;
    setDataLimit: React.Dispatch<React.SetStateAction<number>>;
    handlePagination: (paginationData: { selected: number }) => void;
    searchQuery: string;
    setSearchQuery: (query: string) => void;
    categoryFilter: string;
    setCategoryFilter: (category: string) => void;
    statusFilter: string;
    setStatusFilter: (status: string) => void;
    categoryOptions: { label: string; value: string }[];
    onRefresh: () => void;
}

const tableHeaders: { key: string; label: string; align: "left" | "center" | "right" }[] = [
    { key: "sl", label: "SL", align: "center" },
    { key: "name", label: "Product Name", align: "left" },
    { key: "category", label: "Category", align: "left" },
    { key: "stock", label: "Stock & Unit", align: "center" },
    { key: "buyPrice", label: "Buy Price", align: "right" },
    { key: "sellPrice", label: "Sell Price", align: "right" },
    { key: "status", label: "Status", align: "center" },
    { key: "action", label: "Actions", align: "center" },
];

const availableColumns: ColumnItem[] = tableHeaders.map((h) => ({ key: h.key, label: h.label }));

export const ProductTable = ({
    products,
    totalCount,
    isLoading,
    isFetching,
    pageCount,
    currentPageNumber,
    setCurrentPageNumber,
    dataLimit,
    setDataLimit,
    handlePagination,
    searchQuery,
    setSearchQuery,
    categoryFilter,
    setCategoryFilter,
    statusFilter,
    setStatusFilter,
    categoryOptions,
    onRefresh,
}: ProductTableProps) => {
    const { t } = useTranslation();
    const { canCreate, canUpdate, canDelete } = usePermission();
    const [selectedProduct, setSelectedProduct] = useState<ProductItem | null>(null);
    const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
    const [productToDelete, setProductToDelete] = useState<ProductItem | null>(null);
    const [openDropdown, setOpenDropdown] = useState<string | null>(null);
    const [togglingId, setTogglingId] = useState<string | null>(null);

    const queryClient = useQueryClient();
    const { handleApiMutation, postMutation } = useAPI();
    const insertProductUrl = apiConfig.inventory.insertProductUrl;

    const statusOptions = [
        { label: "All Status", value: "" },
        { label: "Active", value: "active" },
        { label: "Inactive", value: "inactive" },
        { label: "Low Stock Alert", value: "low_stock" },
    ];

    const categoryDropdownOptions = useMemo(() => {
        return [{ label: "All Categories", value: "" }, ...categoryOptions];
    }, [categoryOptions]);



    const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
        try {
            const saved = localStorage.getItem("product_table_columns");
            if (saved) return JSON.parse(saved);
        } catch {
            // fallback
        }
        return {};
    });

    const isColVisible = (key: string) => visibleColumns[key] !== false;

    const handleToggleColumn = (key: string) => {
        setVisibleColumns((prev) => {
            const currentlyVisible = prev[key] !== false;
            const willBeVisible = !currentlyVisible;
            const countAfter = availableColumns.filter((c) =>
                c.key === key ? willBeVisible : prev[c.key] !== false
            ).length;
            if (countAfter === 0) return prev;

            const next = { ...prev, [key]: willBeVisible };
            try {
                localStorage.setItem("product_table_columns", JSON.stringify(next));
            } catch {}
            return next;
        });
    };

    const handleResetColumns = () => {
        const resetState: Record<string, boolean> = {};
        availableColumns.forEach((c) => {
            resetState[c.key] = true;
        });
        setVisibleColumns(resetState);
        try {
            localStorage.removeItem("product_table_columns");
        } catch {}
    };

    const activeVisibleColumnCount = useMemo(
        () => availableColumns.filter((c) => isColVisible(c.key)).length,
        [availableColumns, visibleColumns]
    );

    const openQuickView = (product: ProductItem) => {
        setSelectedProduct(product);
        setIsDetailsModalOpen(true);
    };

    const closeQuickView = () => {
        setIsDetailsModalOpen(false);
        setSelectedProduct(null);
    };

    const openDeleteModal = (product: ProductItem) => {
        setProductToDelete(product);
        setIsDeleteModalOpen(true);
    };

    const closeDeleteModal = () => {
        setIsDeleteModalOpen(false);
        setProductToDelete(null);
    };

    const handleDelete = async () => {
        if (!productToDelete) return;
        try {
            const deletePayload = withBranchScope({
                ...productToDelete,
                id: productToDelete.id || (productToDelete as any).product_id,
                product_id: productToDelete.id || (productToDelete as any).product_id,
                name: getName(productToDelete),
                pcode: getCode(productToDelete),
                category: getCategory(productToDelete),
                unit: getUnit(productToDelete),
                buy_price: getBuyPrice(productToDelete),
                sell_price: getSellPrice(productToDelete),
                is_deleted: "YES",
                isDeleted: "YES",
                isSync: "YES",
                status: "Inactive",
                operation: "delete",
                updated_at: new Date().toISOString()
            });

            const result = await handleApiMutation({
                mutation: postMutation as any,
                url: insertProductUrl,
                body: {
                    accessUser: buildAccessUser(),
                    product: deletePayload
                },
                invalidateQueryKey: [productListQueryKey, productQueryKey],
                showSuccessMessage: true,
                showErrorMessage: true
            });

            if (result?.success) {
                await queryClient.invalidateQueries({
                    queryKey: [productListQueryKey],
                });
                onRefresh();
                closeDeleteModal();
            }
        } catch (error) {
            console.error("Failed to delete product:", error);
            showErrorToast("Failed to delete product.");
        }
    };

    const handleToggleProductStatus = async (product: ProductItem) => {
        const prodId = product.id || (product as any).product_id || product.pcode;
        const targetId = String(prodId || "");
        if (!targetId || togglingId) return;

        setTogglingId(targetId);
        const nextStatus = isActive(product) ? "Inactive" : "Active";

        try {
            const updatedProductPayload = withBranchScope({
                ...product,
                id: product.id || (product as any).product_id,
                product_id: product.id || (product as any).product_id,
                name: getName(product),
                pcode: getCode(product),
                category: getCategory(product),
                unit: getUnit(product),
                buy_price: getBuyPrice(product),
                sell_price: getSellPrice(product),
                status: nextStatus,
                operation: "update",
                updated_at: new Date().toISOString()
            });

            // Optimistically update React Query cache in-memory: 0ms UI delay
            queryClient.setQueryData([productListQueryKey], (oldData: any) => {
                if (!oldData) return oldData;
                const updateItem = (item: any) => {
                    const itemId = String(item.id || item.product_id || item.pcode || "");
                    if (itemId === targetId || (product.pcode && item.pcode === product.pcode)) {
                        return {
                            ...item,
                            status: nextStatus,
                            updated_at: new Date().toISOString(),
                        };
                    }
                    return item;
                };

                if (Array.isArray(oldData.productsList)) {
                    return {
                        ...oldData,
                        productsList: oldData.productsList.map(updateItem),
                    };
                }
                if (Array.isArray(oldData.data)) {
                    return {
                        ...oldData,
                        data: oldData.data.map(updateItem),
                    };
                }
                if (Array.isArray(oldData)) {
                    return oldData.map(updateItem);
                }
                return oldData;
            });

            const result = await handleApiMutation({
                mutation: postMutation as any,
                url: insertProductUrl,
                body: {
                    accessUser: buildAccessUser(),
                    product: updatedProductPayload
                },
                invalidateQueryKey: [productListQueryKey, productQueryKey],
                showSuccessMessage: true,
                showErrorMessage: true
            });

            // Ensure full real-time server synchronization
            await queryClient.invalidateQueries({
                queryKey: [productListQueryKey],
            });
            onRefresh();
        } catch (error) {
            console.error("Failed to toggle status:", error);
            await queryClient.invalidateQueries({
                queryKey: [productListQueryKey],
            });
            onRefresh();
        } finally {
            setTogglingId(null);
        }
    };

    // Helper functions for safe field access
    const getName = (p: ProductItem) => p.name;
    const getCode = (p: ProductItem) => p.pcode;
    const getSku = (p: ProductItem) => p.sku || "-";
    const getBarcode = (p: ProductItem) => p.barcode || "";
    const getCategory = (p: ProductItem) => p.category || "General";
    const getUnit = (p: ProductItem) => p.unit || "PCS";
    const getQuantity = (p: ProductItem) => Number(p.quantity ?? 0);
    const getBuyPrice = (p: ProductItem) => Number(p.buyPrice ?? 0);
    const getSellPrice = (p: ProductItem) => Number(p.sellPrice ?? 0);
    const getLowThreshold = (p: ProductItem) => Number(p.lowStockThreshold ?? 5);
    const isActive = (p: ProductItem) => {
        const raw = String(p?.status ?? "").trim().toLowerCase();
        if (raw === "inactive" || raw === "false" || raw === "0") {
            return false;
        }
        return true;
    };

    return (
        <TableContainer>
            {/* Table Header: Search (Left) & Controls/Filters (Right) */}
            <TableToolbar>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 w-full">
                    {/* Left: Search Box */}
                    <div className="w-full sm:w-56">
                        <Search
                            searchQuery={searchQuery}
                            onSearchChange={(value) => {
                                setSearchQuery(value);
                                setCurrentPageNumber(1);
                            }}
                            placeholder={t("Search products...")}
                        />
                    </div>

                    {/* Right: Dropdown Filters & Column Visibility */}
                    <div className="flex flex-wrap items-center gap-2">
                        {/* Category Dropdown */}
                        <DropdownFilter
                            title="Category"
                            options={categoryDropdownOptions}
                            selectedOption={
                                categoryFilter
                                    ? categoryDropdownOptions.find((o) => o.value === categoryFilter) || null
                                    : null
                            }
                            isOpen={openDropdown === "category"}
                            onToggle={() => setOpenDropdown(openDropdown === "category" ? null : "category")}
                            onSelect={(selected) => {
                                setCategoryFilter(selected ? selected.value : "");
                                setCurrentPageNumber(1);
                                setOpenDropdown(null);
                            }}
                        />

                        {/* Status Dropdown */}
                        <DropdownFilter
                            title="Status / Stock"
                            options={statusOptions}
                            selectedOption={
                                statusFilter
                                    ? statusOptions.find((o) => o.value === statusFilter) || null
                                    : null
                            }
                            isOpen={openDropdown === "status"}
                            onToggle={() => setOpenDropdown(openDropdown === "status" ? null : "status")}
                            onSelect={(selected) => {
                                setStatusFilter(selected ? selected.value : "");
                                setCurrentPageNumber(1);
                                setOpenDropdown(null);
                            }}
                        />

                        {/* Column Visibility Menu */}
                        <ColumnVisibilityDropdown
                            columns={availableColumns}
                            visibleColumns={visibleColumns}
                            onToggle={handleToggleColumn}
                            onReset={handleResetColumns}
                        />
                    </div>
                </div>
            </TableToolbar>

            {/* Loading Skeleton */}
            {isLoading && products.length === 0 ? (
                <div className="p-4">
                    <TableSkeleton columnCount={activeVisibleColumnCount} />
                </div>
            ) : (
                <>
                    {/* Products Table */}
                    <TableScroll>
                        <Table minWidth={950}>
                            <TableHead>
                                {tableHeaders.filter((h) => isColVisible(h.key)).map(({ key, label, align }) => (
                                    <TableTh
                                        key={key}
                                        align={align}
                                        width={key === "sl" ? 48 : undefined}
                                        className={`${key === "sl" ? "w-12" : ""} whitespace-nowrap`}
                                    >
                                        {label}
                                    </TableTh>
                                ))}
                            </TableHead>

                            <TableBody>
                                {products.length > 0 ? (
                                    products.map((product, index) => {
                                        const qty = getQuantity(product);
                                        const lowThreshold = getLowThreshold(product);
                                        const isLowStock = qty <= lowThreshold;
                                        const active = isActive(product);
                                        const rowNumber = (currentPageNumber - 1) * dataLimit + (index + 1);
                                        const prodId = String(product.id || product.pcode || index);
                                        const stockInfo = getProductStockDisplay(product);

                                        return (
                                            <tr
                                                key={prodId}
                                                className="hover:bg-[var(--primary-color-light)]/40 transition-colors duration-150 group"
                                            >
                                                {/* SL */}
                                                {isColVisible("sl") && (
                                                    <td className="py-2.5 px-3 text-center text-xs font-normal text-[var(--ui-text)] w-12 whitespace-nowrap">
                                                        {rowNumber}
                                                    </td>
                                                )}

                                                {/* Product Name */}
                                                {isColVisible("name") && (
                                                    <td className="py-2.5 px-3 text-left font-normal text-xs text-[var(--ui-text)]">
                                                        <div className="min-w-0">
                                                            <span className="font-normal text-xs text-[var(--ui-text)] block truncate">
                                                                {getName(product)}
                                                            </span>
                                                            {product.packing_levels && (
                                                                <span className="text-[11px] text-[var(--ui-text-muted)] block truncate mt-0.5">
                                                                    {product.packing_levels}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                )}

                                                {/* Category */}
                                                {isColVisible("category") && (
                                                    <td className="py-2.5 px-3 text-left">
                                                        <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--ui-surface-sunken)] text-[var(--ui-text)] border border-[var(--ui-border-strong)]">
                                                            {getCategory(product)}
                                                        </span>
                                                    </td>
                                                )}

                                                {/* Stock & Unit */}
                                                {isColVisible("stock") && (
                                                    <td className="py-2.5 px-3 text-center">
                                                        <div
                                                            className="inline-flex items-center justify-center gap-1.5"
                                                            title={stockInfo.hasSecondaryUnit ? `Primary: ${stockInfo.primaryStockText}` : undefined}
                                                        >
                                                            <span className="font-normal text-xs text-[var(--ui-text)]">
                                                                {stockInfo.displayStock}
                                                            </span>
                                                            {isLowStock && (
                                                                <span className="inline-flex items-center text-[10px] font-semibold text-[var(--ui-warning-dark)] bg-[var(--ui-warning-border)] border border-[var(--ui-warning-border)] px-1.5 py-0.5 rounded-md">
                                                                    {t("Low Stock")}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </td>
                                                )}

                                                {/* Buy Price */}
                                                {isColVisible("buyPrice") && (
                                                    <td className="py-2.5 px-3 text-right font-normal text-xs text-[var(--ui-text)] whitespace-nowrap tabular-nums">
                                                        ৳{getBuyPrice(product).toLocaleString('en-IN')}
                                                    </td>
                                                )}

                                                {/* Sell Price */}
                                                {isColVisible("sellPrice") && (
                                                    <td className="py-2.5 px-3 text-right font-normal text-xs text-[var(--ui-text)] whitespace-nowrap tabular-nums">
                                                        ৳{getSellPrice(product).toLocaleString('en-IN')}
                                                    </td>
                                                )}

                                                {/* Status Badge */}
                                                {isColVisible("status") && (
                                                    <td className="py-2.5 px-3 text-center" onClick={(e) => e.stopPropagation()}>
                                                        <button
                                                            type="button"
                                                            disabled={togglingId === prodId || !canUpdate("product")}
                                                            onClick={() => canUpdate("product") && handleToggleProductStatus(product)}
                                                            title={
                                                                !canUpdate("product")
                                                                    ? t("Permission required to change status")
                                                                    : t("Click to toggle status")
                                                            }
                                                            className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold border transition-colors ${
                                                                !canUpdate("product")
                                                                    ? "bg-gray-100 text-gray-400 border-gray-200 cursor-not-allowed"
                                                                    : active
                                                                    ? "bg-[var(--ui-success-border)] text-[var(--ui-success-dark)] border-[var(--ui-success-border)] hover:bg-[var(--ui-success-border)] cursor-pointer"
                                                                    : "bg-[var(--ui-danger-border)] text-[var(--ui-danger-dark)] border-[var(--ui-danger-border)] hover:bg-[var(--ui-danger-border)] cursor-pointer"
                                                            } ${togglingId === prodId ? "opacity-50 cursor-wait" : ""}`}
                                                        >
                                                            {active ? t("Active") : t("Inactive")}
                                                        </button>
                                                    </td>
                                                )}

                                                {/* Actions: Eye, Edit, Delete */}
                                                {isColVisible("action") && (
                                                    <td className="py-2 px-3 text-center">
                                                        <div className="flex items-center justify-center gap-1.5">
                                                            {/* Eye / View Icon */}
                                                            <button
                                                                type="button"
                                                                onClick={() => openQuickView(product)}
                                                                title={t("Quick View Details")}
                                                                className="p-1 rounded-md hover:bg-[var(--primary-color-light)] text-[var(--primary-color)] transition-colors cursor-pointer"
                                                            >
                                                                <FiEye size={14} />
                                                            </button>

                                                            {/* Edit Icon */}
                                                            {canUpdate("product") && (
                                                                <Link
                                                                    to={`/admin/edit-product/${product.id || product.pcode || ""}`}
                                                                    state={{ editData: product }}
                                                                    title={t("Edit Product")}
                                                                    className="p-1 rounded-md hover:bg-[var(--ui-warning-light)] text-[var(--ui-warning)] transition-colors cursor-pointer"
                                                                >
                                                                    <FiEdit size={14} />
                                                                </Link>
                                                            )}

                                                            {/* Delete Icon */}
                                                            {canDelete("product") && (
                                                                <button
                                                                    type="button"
                                                                    onClick={() => openDeleteModal(product)}
                                                                    title={t("Delete Product")}
                                                                    className="p-1 rounded-md hover:bg-[var(--ui-danger-light)] text-[var(--ui-danger)] transition-colors cursor-pointer"
                                                                >
                                                                    <FiTrash2 size={14} />
                                                                </button>
                                                            )}
                                                        </div>
                                                    </td>
                                                )}
                                            </tr>
                                        );
                                    })
                                ) : (
                                    <tr>
                                        <td colSpan={tableHeaders.length} className="py-12 text-center">
                                            <EmptyState
                                                title={
                                                    searchQuery || categoryFilter || statusFilter
                                                        ? t("No products matching your search/filters")
                                                        : t("No products available in inventory")
                                                }
                                                description={
                                                    searchQuery || categoryFilter || statusFilter
                                                        ? t("Try clearing the search or filters to see all products.")
                                                        : t("Click 'Add Product' above to create your first product.")
                                                }
                                            />
                                        </td>
                                    </tr>
                                )}
                            </TableBody>
                        </Table>
                    </TableScroll>

                    {/* Pagination Footer */}
                    {!isLoading && products.length > 0 && (
                        <TablePaginationFooter
                            totalCount={totalCount}
                            pageCount={pageCount}
                            currentPageNumber={currentPageNumber}
                            dataLimit={dataLimit}
                            setDataLimit={setDataLimit}
                            setCurrentPageNumber={setCurrentPageNumber}
                            handlePagination={handlePagination}
                            entityLabel="products"
                        />
                    )}
                </>
            )}

            {/* Quick View Details Modal */}
            {selectedProduct && isDetailsModalOpen && (
                <Modal
                    isOpen={isDetailsModalOpen}
                    onClose={closeQuickView}
                    title={t("Product Quick View")}
                    maxWidth="w-full max-w-3xl"
                >
                    <div className="space-y-3 text-[var(--ui-text)]">
                        {/* Header info - single line */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[var(--ui-border)]">
                            <div className="flex flex-wrap items-center gap-2.5">
                                <h3 className="text-base font-semibold text-[var(--ui-text)]">
                                    {getName(selectedProduct)}
                                </h3>
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-[var(--ui-surface-sunken)] text-[var(--ui-text)] border border-[var(--ui-border-strong)]">
                                    {getCategory(selectedProduct)}
                                </span>
                                {getCode(selectedProduct) && (
                                    <span className="text-xs   text-[var(--ui-text)]">
                                        ({t("Code", "Code")}: {getCode(selectedProduct)})
                                    </span>
                                )}
                            </div>
                            <div>
                                <span
                                    className={`inline-flex items-center px-1.5 py-0.5 rounded-md text-[10px] font-semibold border ${
                                        isActive(selectedProduct)
                                            ? "bg-[var(--ui-success-border)] text-[var(--ui-success-dark)] border-[var(--ui-success-border)]"
                                            : "bg-[var(--ui-danger-border)] text-[var(--ui-danger-dark)] border-[var(--ui-danger-border)]"
                                    }`}
                                >
                                    {isActive(selectedProduct) ? t("Active") : t("Inactive")}
                                </span>
                            </div>
                        </div>

                        {/* Stock & Pricing */}
                        <div>
                            <h4 className="text-xs font-semibold tracking-wider text-[var(--ui-text)] mb-1.5">
                                {t("Stock & Pricing")}
                            </h4>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                <div className="px-3 py-2 bg-[var(--ui-surface-muted)] rounded-lg border border-[var(--ui-border)]">
                                    <span className="text-xs text-[var(--ui-text)] block mb-0.5">{t("Available Stock")}</span>
                                    <span className="text-sm font-semibold text-[var(--ui-text)]">
                                        {getProductStockDisplay(selectedProduct).displayStock}
                                    </span>
                                    {getProductStockDisplay(selectedProduct).hasSecondaryUnit && (
                                        <span className="text-[10px] text-[var(--ui-text-muted)] block mt-0.5">
                                            ({getProductStockDisplay(selectedProduct).primaryStockText})
                                        </span>
                                    )}
                                </div>
                                <div className="px-3 py-2 bg-[var(--ui-surface-muted)] rounded-lg border border-[var(--ui-border)]">
                                    <span className="text-xs text-[var(--ui-text)] block mb-0.5">{t("Low Stock Alert")}</span>
                                    <span className="text-sm font-medium text-[var(--ui-text)]">
                                        {getLowThreshold(selectedProduct)} {getUnit(selectedProduct)}
                                    </span>
                                </div>
                                <div className="px-3 py-2 bg-[var(--ui-surface-muted)] rounded-lg border border-[var(--ui-border)]">
                                    <span className="text-xs text-[var(--ui-text)] block mb-0.5">{t("Buy Price")}</span>
                                    <span className="text-sm font-semibold text-[var(--ui-text)]">
                                        ৳{getBuyPrice(selectedProduct).toLocaleString()}
                                    </span>
                                </div>
                                <div className="px-3 py-2 bg-[var(--ui-surface-muted)] rounded-lg border border-[var(--ui-border)]">
                                    <span className="text-xs text-[var(--ui-text)] block mb-0.5">{t("Sell Price")}</span>
                                    <span className="text-sm font-semibold text-[var(--ui-text)]">
                                        ৳{getSellPrice(selectedProduct).toLocaleString()}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Identification & Units */}
                        <div>
                            <h4 className="text-xs font-semibold tracking-wider text-[var(--ui-text)] mb-1.5">
                                {t("Identification & Unit Details")}
                            </h4>
                            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                                <div className="px-3 py-2 bg-[var(--ui-surface-muted)] rounded-lg border border-[var(--ui-border)]">
                                    <span className="text-xs text-[var(--ui-text)] block mb-0.5">{t("SKU", "SKU")}</span>
                                    <span className="text-xs   font-medium text-[var(--ui-text)]">
                                        {getSku(selectedProduct)}
                                    </span>
                                </div>
                                <div className="px-3 py-2 bg-[var(--ui-surface-muted)] rounded-lg border border-[var(--ui-border)]">
                                    <span className="text-xs text-[var(--ui-text)] block mb-0.5">{t("Barcode", "Barcode")}</span>
                                    <span className="text-xs   font-medium text-[var(--ui-text)]">
                                        {getBarcode(selectedProduct) || "-"}
                                    </span>
                                </div>
                                <div className="px-3 py-2 bg-[var(--ui-surface-muted)] rounded-lg border border-[var(--ui-border)]">
                                    <span className="text-xs text-[var(--ui-text)] block mb-0.5">{t("Primary Unit")}</span>
                                    <span className="text-xs font-medium text-[var(--ui-text)]">
                                        {getUnit(selectedProduct)}
                                    </span>
                                </div>
                                <div className="px-3 py-2 bg-[var(--ui-surface-muted)] rounded-lg border border-[var(--ui-border)]">
                                    <span className="text-xs text-[var(--ui-text)] block mb-0.5">{t("Secondary Unit")}</span>
                                    <span className="text-xs font-medium text-[var(--ui-text)]">
                                        {(selectedProduct as any).secondary_unit || (selectedProduct as any).secondaryUnit || "-"}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Additional Configurations */}
                        <div>
                            <h4 className="text-xs font-semibold tracking-wider text-[var(--ui-text)] mb-1.5">
                                {t("Additional Details")}
                            </h4>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                <div className="px-3 py-2 bg-[var(--ui-surface-muted)] rounded-lg border border-[var(--ui-border)]">
                                    <span className="text-xs text-[var(--ui-text)] block mb-0.5">{t("Decimal Quantity Sale")}</span>
                                    <span className="text-xs font-medium text-[var(--ui-text)]">
                                        {(selectedProduct as any).isDecimal === "Yes" || (selectedProduct as any).isDecimal === true || (selectedProduct as any).is_decimal === "Yes" || (selectedProduct as any).is_decimal === true ? t("Allowed (Fractional quantity supported)") : t("Not Allowed (Whole numbers only)")}
                                    </span>
                                </div>
                                <div className="px-3 py-2 bg-[var(--ui-surface-muted)] rounded-lg border border-[var(--ui-border)]">
                                    <span className="text-xs text-[var(--ui-text)] block mb-0.5">{t("Packing Levels")}</span>
                                    <span className="text-xs font-medium text-[var(--ui-text)]">
                                        {selectedProduct.packingLevels || (selectedProduct as any).packing_levels || "-"}
                                    </span>
                                </div>
                            </div>
                        </div>

                        {/* Description (if any) */}
                        {selectedProduct.description && (
                            <div>
                                <h4 className="text-xs font-semibold tracking-wider text-[var(--ui-text)] mb-1.5">
                                    {t("Description / Note")}
                                </h4>
                                <div className="px-3 py-2 bg-[var(--ui-surface-muted)] rounded-lg border border-[var(--ui-border)] text-xs font-medium text-[var(--ui-text)]">
                                    {selectedProduct.description}
                                </div>
                            </div>
                        )}

                        {/* Footer Actions */}
                        <div className="pt-2.5 border-t border-[var(--ui-border)] flex justify-end gap-2">
                            <button
                                type="button"
                                onClick={closeQuickView}
                                className="h-8 px-3 text-xs font-medium text-[var(--ui-text)] bg-[var(--ui-surface-sunken)] hover:bg-[var(--ui-border)] rounded-md transition-colors cursor-pointer"
                            >
                                {t("Close")}
                            </button>
                            {canUpdate("product") && (
                                <Link
                                    to={`/admin/edit-product/${selectedProduct.id || selectedProduct.pcode || ""}`}
                                    state={{ editData: selectedProduct }}
                                    className="h-8 px-3.5 text-xs font-medium text-white bg-[var(--primary-color)] hover:bg-[var(--primary-color-hover)] rounded-md transition-colors inline-flex items-center gap-1.5 cursor-pointer shadow-none"
                                >
                                    <FiEdit className="w-3.5 h-3.5" />
                                    <span>{t("Edit Product")}</span>
                                </Link>
                            )}
                        </div>
                    </div>
                </Modal>
            )}

            {/* Delete Confirmation Modal */}
            {productToDelete && isDeleteModalOpen && (
                <DeleteModal
                    isOpen={isDeleteModalOpen}
                    title={t("Delete Product")}
                    message={
                        getQuantity(productToDelete) > 0
                            ? `Are you sure you want to delete "${getName(productToDelete)}"? Currently it has ${getProductStockDisplay(productToDelete).displayStock} in stock. Deleting will inactivate and remove it from your inventory.`
                            : `Are you sure you want to delete "${getName(productToDelete)}"? This will inactivate and remove it from your inventory.`
                    }
                    onClose={closeDeleteModal}
                    onDelete={handleDelete}
                />
            )}
        </TableContainer>
    );
};

export default ProductTable;
