import React from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster, ToastBar, toast, resolveValue } from "react-hot-toast";
import { Check, AlertCircle, X, Loader2, Info } from "lucide-react";
import { queryClient } from "@/api/query-client";
import { AppearanceProvider } from "@/theme";
import { PdfPreviewModal } from "@/components/modal/PdfPreviewModal";

function ThemedToaster() {
  return (
    <Toaster
      position="top-right"
      reverseOrder={false}
      gutter={10}
      toastOptions={{
        duration: 3500,
        style: {
          background: "transparent",
          boxShadow: "none",
          padding: 0,
          margin: 0,
        },
        success: {
          duration: 3000,
        },
        error: {
          duration: 4000,
        },
      }}
    >
      {(t) => {
        const isSuccess = t.type === "success";
        const isError = t.type === "error";
        const isLoading = t.type === "loading";

        // Exact solid colors matching e-commerce admin style (#4caf50 for success)
        const bgClass = isSuccess
          ? "bg-[#4caf50]"
          : isError
          ? "bg-[#e53935]"
          : isLoading
          ? "bg-[#01306b]"
          : "bg-[#0284c7]";

        return (
          <ToastBar
            toast={t}
            style={{
              padding: 0,
              margin: 0,
              background: "transparent",
              boxShadow: "none",
            }}
          >
            {() => (
              <div
                className={`flex items-center gap-2.5 px-3.5 py-2 rounded-lg text-white shadow-md shadow-black/15 min-w-[240px] max-w-[420px] transition-all select-none ${bgClass}`}
                style={{ minHeight: "36px" }}
              >
                {/* Circular Icon Badge matching screenshot */}
                <div className="w-5 h-5 rounded-full bg-white/25 flex items-center justify-center shrink-0">
                  {isSuccess && <Check className="w-3.5 h-3.5 text-white stroke-[3.5]" />}
                  {isError && <AlertCircle className="w-3.5 h-3.5 text-white stroke-[3.5]" />}
                  {isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin text-white stroke-[3.5]" />}
                  {!isSuccess && !isError && !isLoading && (
                    <Info className="w-3.5 h-3.5 text-white stroke-[3.5]" />
                  )}
                </div>

                {/* Message Text */}
                <div className="flex-1 text-[13px] font-medium text-white leading-normal">
                  {resolveValue(t.message, t)}
                </div>

                {/* Dismiss Cross Button */}
                {!isLoading && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toast.dismiss(t.id);
                    }}
                    className="p-1 rounded text-white/80 hover:text-white hover:bg-black/15 transition-colors cursor-pointer shrink-0 -mr-1 ml-1.5 flex items-center justify-center"
                    aria-label="Close notification"
                  >
                    <X className="w-3.5 h-3.5 stroke-[2.5]" />
                  </button>
                )}
              </div>
            )}
          </ToastBar>
        );
      }}
    </Toaster>
  );
}

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <QueryClientProvider client={queryClient}>
      <AppearanceProvider>
        {children}
        <ThemedToaster />
        <PdfPreviewModal />
      </AppearanceProvider>
    </QueryClientProvider>
  );
}
