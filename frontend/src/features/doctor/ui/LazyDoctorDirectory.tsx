"use client";

import dynamic from "next/dynamic";
import LazySkeleton from "@/src/shared/ui/LazySkeleton";

export const LazyDoctorDirectory = dynamic(
  () => import("./DoctorDirectory").then((mod) => mod.DoctorDirectory),
  {
    ssr: false,
    loading: () => <LazySkeleton rows={4} />,
  },
);

export default LazyDoctorDirectory;
