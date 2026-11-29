import React from "react";
import { useParams, useLocation } from "react-router-dom";
import QuotationForm from "./components/QuotationForm";
import { useQuotationListQuery } from "@/hooks/useQuotationQueries";
import type { QuotationItem } from "@/types/quotation.types";

export const CreateQuotation: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  const location = useLocation();
  const { data: quotationList = [], isLoading } = useQuotationListQuery();

  // Look for quotation to edit: either from location state or from quotationList
  const stateQuotation = (location.state as any)?.quotation as
    | QuotationItem
    | undefined;
  const initialQuotation =
    stateQuotation ||
    (id ? quotationList.find((q) => String(q.id) === String(id)) : null);

  if (id && isLoading && !initialQuotation) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-solid border-[var(--primary-color)] border-t-transparent" />
      </div>
    );
  }

  return <QuotationForm initialData={initialQuotation} />;
};

export default CreateQuotation;
