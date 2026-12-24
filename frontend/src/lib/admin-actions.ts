import { toast } from "@/components/ui/toast";

/**
 * Runs an admin mutation and reports success/failure via toast. Returns a
 * discriminated result so callers can branch on success without duplicating
 * try/catch + toast boilerplate.
 */
export async function runAdminAction<T>(
  action: () => Promise<T>,
  options: {
    success?: string | ((result: T) => string);
    successDescription?: (result: T) => string | undefined;
    errorTitle?: string;
  }
): Promise<{ ok: true; result: T } | { ok: false }> {
  try {
    const result = await action();
    if (options.success) {
      toast.add({
        title:
          typeof options.success === "function"
            ? options.success(result)
            : options.success,
        description: options.successDescription?.(result),
        type: "success",
      });
    }
    return { ok: true, result };
  } catch (error) {
    toast.add({
      title: options.errorTitle ?? "操作失败",
      description: (error as Error).message,
      type: "error",
    });
    return { ok: false };
  }
}
