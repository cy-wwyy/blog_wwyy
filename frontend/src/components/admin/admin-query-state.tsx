"use client";

import type { ReactNode } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@/components/ui/empty";

export function AdminQueryState({
  query,
  loading,
  errorTitle,
  isEmpty,
  empty,
  children,
  errorWrapper,
}: {
  query: { isPending: boolean; isError: boolean; error: unknown };
  loading: ReactNode;
  errorTitle: string;
  isEmpty: boolean;
  empty: ReactNode;
  children: ReactNode;
  errorWrapper?: (alert: ReactNode) => ReactNode;
}) {
  if (query.isPending) return <>{loading}</>;
  if (query.isError) {
    const alert = (
      <Alert variant="destructive">
        <AlertTitle>{errorTitle}</AlertTitle>
        <AlertDescription>{(query.error as Error).message}</AlertDescription>
      </Alert>
    );
    return <>{errorWrapper ? errorWrapper(alert) : alert}</>;
  }
  if (isEmpty) return <>{empty}</>;
  return <>{children}</>;
}

export function AdminEmptyState({
  icon,
  title,
  description,
  children,
  className = "border-0 py-12",
}: {
  icon: ReactNode;
  title: string;
  description: string;
  children?: ReactNode;
  className?: string;
}) {
  return (
    <Empty className={className}>
      <EmptyHeader>
        <EmptyMedia variant="icon">{icon}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{description}</EmptyDescription>
      </EmptyHeader>
      {children ? <EmptyContent>{children}</EmptyContent> : null}
    </Empty>
  );
}
