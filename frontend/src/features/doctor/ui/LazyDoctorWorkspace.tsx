"use client";

import dynamic from "next/dynamic";
import LazySkeleton from "@/src/shared/ui/LazySkeleton";

export const LazyDoctorWorkspace = dynamic(
  () => import("./DoctorWorkspace").then((mod) => mod.DoctorWorkspace),
  {
    ssr: false,
    loading: () => <LazySkeleton rows={4} />,
  },
);

export default LazyDoctorWorkspace;
