"use client";

import dynamic from "next/dynamic";
import LazySkeleton from "@/src/shared/ui/LazySkeleton";

export const LazyUploadStep = dynamic(
  () => import("./UploadStep").then((mod) => mod.UploadStep),
  {
    ssr: false,
    loading: () => <LazySkeleton rows={2} />,
  },
);

export default LazyUploadStep;
