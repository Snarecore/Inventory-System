import React, { useState } from "react";
import { useTranslation } from "react-i18next";
import PageHeader from "@/components/page-header/PageHeader";
import { RefreshButton, DeleteModal } from "@/components/common";
import ProductCategoryTable from "./components/ProductCategoryTable";
import ProductCategoryFormModal from "./components/ProductCategoryFormModal";
import {
  useProductCategoryListQuery,
  useUpdateProductCategoryStatusMutation,
  useDeleteProductCategoryMutation,
} from "@/hooks/useProductCategoryQueries";
import type { ProductCategoryItem } from "@/types";
import { FaPlus } from "react-icons/fa";
import { usePermission } from "@/hooks/usePermission";

export const ProductCategoryPage: React.FC = () => {
  const { t } = useTranslation();
  const { canCreate } = usePermission();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [categoryToEdit, setCategoryToEdit] = useState<ProductCategoryItem | null>(null);
  const [categoryToDelete, setCategoryToDelete] = useState<ProductCategoryItem | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [togglingId, setTogglingId] = useState<number | null>(null);

  // TanStack Query to fetch product categories
  const { data, isLoading, refetch } = useProductCategoryListQuery();
  const categories = data?.categoryList || [];

  // Mutations
  const statusMutation = useUpdateProductCategoryStatusMutation();
  const deleteMutation = useDeleteProductCategoryMutation({
    onSuccess: () => {
      setIsDeleteModalOpen(false);
      setCategoryToDelete(null);
    },
  });

  // Handlers
  const handleAddNew = () => {
    setCategoryToEdit(null);
    setIsModalOpen(true);
  };

  const handleEdit = (item: ProductCategoryItem) => {
    setCategoryToEdit(item);
    setIsModalOpen(true);
  };

  const handleDeleteClick = (item: ProductCategoryItem) => {
    setCategoryToDelete(item);
    setIsDeleteModalOpen(true);
  };

  const handleConfirmDelete = () => {
    if (!categoryToDelete) return;
    deleteMutation.mutate({ id: categoryToDelete.id });
  };

  const handleToggleStatus = (item: ProductCategoryItem) => {
    const currentStatus = (item.status || "").toLowerCase();
    const nextStatus = currentStatus === "active" ? "Inactive" : "Active";

    setTogglingId(item.id);
    statusMutation.mutate(
      {
        id: item.id,
        status: nextStatus,
      },
      {
        onSettled: () => {
          setTogglingId(null);
        },
      }
    );
  };

  const handleCloseModal = () => {
    setIsModalOpen(false);
    setCategoryToEdit(null);
  };

  return (
    <div className="flex flex-col gap-2.5 px-3 py-2 sm:px-4 sm:py-2.5 max-w-[1600px] mx-auto w-full">
      {/* Header */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <PageHeader
          headerTitle="Product Categories"
          headerDescription="Manage categories for your products, inventory and POS"
        />
        <div className="flex items-center gap-2">
          <RefreshButton onClick={() => refetch()} isLoading={isLoading} />
          {canCreate("category_product") && (
            <button
              type="button"
              onClick={handleAddNew}
              className="bg-[var(--primary-color)] hover:bg-[var(--primary-color-hover)] text-white text-xs font-medium cursor-pointer h-8 px-3 rounded-md flex justify-center items-center gap-1.5 transition-all ease-in duration-200 whitespace-nowrap shrink-0 shadow-none"
            >
              <FaPlus size={11} className="text-white" />
              <span>{t("Add Category")}</span>
            </button>
          )}
        </div>
      </div>

      {/* Product Categories Table */}
      <ProductCategoryTable
        categories={categories}
        isLoading={isLoading}
        onAddNew={handleAddNew}
        onEdit={handleEdit}
        onDelete={handleDeleteClick}
        onToggleStatus={handleToggleStatus}
        togglingId={togglingId}
      />

      {/* Add / Edit Category Drawer Modal */}
      <ProductCategoryFormModal
        isOpen={isModalOpen}
        onClose={handleCloseModal}
        categoryToEdit={categoryToEdit}
        existingCategories={categories}
      />

      {/* Delete Confirmation Modal */}
      <DeleteModal
        isOpen={isDeleteModalOpen}
        title={t("Delete Product Category?")}
        message={t('Are you sure you want to delete "{{name}}"? Products under this category may need to be reassigned.', {
          name: categoryToDelete?.name || '',
          defaultValue: `Are you sure you want to delete "${categoryToDelete?.name}"? Products under this category may need to be reassigned.`
        })}
        onClose={() => {
          setIsDeleteModalOpen(false);
          setCategoryToDelete(null);
        }}
        onDelete={handleConfirmDelete}
      />
    </div>
  );
};

export default ProductCategoryPage;
