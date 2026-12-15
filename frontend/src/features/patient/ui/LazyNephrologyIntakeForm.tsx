"use client";

import dynamic from "next/dynamic";
import LazySkeleton from "@/src/shared/ui/LazySkeleton";

export const LazyNephrologyIntakeForm = dynamic(
  () => import("./NephrologyIntakeForm").then((mod) => mod.default),
  {
    ssr: false,
    loading: () => <LazySkeleton rows={3} />,
  },
);

export default LazyNephrologyIntakeForm;
