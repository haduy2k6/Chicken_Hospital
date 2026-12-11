"use client";

import { useEffect, useRef, useState } from "react";
import { CloudBackup, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { usePatientStore } from "@/src/features/patient/model/patient.store";
import { useAuthStore } from "@/src/features/auth/model/auth.store";

const MAX_MB = 4;
const MAX_SIZE = MAX_MB * 1024 * 1024;

export function DropZone({ disabled }: { disabled?: boolean } = {}) {
  const t = useTranslations("Patient.dropzone");
  const tMessages = useTranslations("Patient.messages");
  const user = useAuthStore((s) => s.user);
  const userId = user?.userId || "guest";
  const files = usePatientStore((s) => s.files);
  const addFiles = usePatientStore((s) => s.addFiles);
  const removeFile = usePatientStore((s) => s.removeFile);
  const clearFiles = usePatientStore((s) => s.clearFiles);
  const loadFilesFromDb = usePatientStore((s) => s.loadFilesFromDb);
  const dragging = usePatientStore((s) => s.isDragging);
  const setDragging = usePatientStore((s) => s.setDragging);
  const [errors, setErrors] = useState<string[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadFilesFromDb(userId);
  }, [loadFilesFromDb, userId]);

  const handleFiles = (list: FileList) => {
    const valid: File[] = [];
    const rejected: string[] = [];

    Array.from(list).forEach((file) => {
      if (!file.type.startsWith("image/")) rejected.push(t("notImage", { name: file.name }));
      else if (file.size > MAX_SIZE) rejected.push(t("tooLarge", { name: file.name, max: MAX_MB }));
      else valid.push(file);
    });

    setErrors(rejected);
    if (valid.length) addFiles(valid, tMessages);
  };

  return (
    <div className="flex w-full flex-col gap-4">
      <div
        role={disabled ? "region" : "button"}
        tabIndex={disabled ? -1 : 0}
        aria-label={t("ariaLabel")}
        onClick={() => !disabled && inputRef.current?.click()}
        onKeyDown={(e) => {
          if (disabled) return;
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        onDragOver={(e) => {
          if (disabled) return;
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={(e) => {
          if (disabled) return;
          e.preventDefault();
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setDragging(false);
        }}
        onDrop={(e) => {
          if (disabled) return;
          e.preventDefault();
          setDragging(false);
          if (e.dataTransfer.files.length) handleFiles(e.dataTransfer.files);
        }}
        className={`flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-cyan-600 focus-visible:ring-offset-2 ${
          disabled
            ? "border-slate-200 bg-slate-50/50 opacity-60 cursor-not-allowed pointer-events-none"
            : dragging
              ? "cursor-pointer border-cyan-600 bg-cyan-100/50 scale-[0.99]"
              : "cursor-pointer border-slate-300 bg-slate-50/60 hover:border-cyan-600 hover:bg-cyan-50/30"
        }`}
      >
        <span
          className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-colors ${
            disabled ? "bg-slate-200 text-slate-400" : dragging ? "bg-cyan-700 text-white" : "bg-cyan-50 text-cyan-700 border border-cyan-200/80"
          }`}
        >
          <CloudBackup size={24} />
        </span>
        <span className="font-bold text-sm text-slate-900">
          {disabled ? t("disabled") : dragging ? t("titleDragging") : t("title")}
        </span>
        <span className="text-xs text-slate-500">{t("hint")}</span>
        <span className="text-[11px] text-slate-400 font-medium">{t("limit", { max: MAX_MB })}</span>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          multiple
          hidden
          disabled={disabled}
          onChange={(e) => {
            if (e.target.files?.length) handleFiles(e.target.files);
            e.target.value = "";
          }}
        />
      </div>

      {errors.length > 0 && (
        <ul
          role="alert"
          className="flex flex-col gap-1 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
        >
          {errors.map((msg) => (
            <li key={msg}>{msg}</li>
          ))}
        </ul>
      )}

      {files.length > 0 && (
        <div>
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-medium text-amber-950">{t("selected", { count: files.length })}</p>
            <button
              type="button"
              onClick={clearFiles}
              className="rounded text-sm text-red-800 underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-800"
            >
              {t("clearAll")}
            </button>
          </div>
          <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {files.map((file, i) => (
              <FileItem
                key={`${file.name}-${file.lastModified}-${i}`}
                file={file}
                onRemove={() => removeFile(i, tMessages)}
              />
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

function FileItem({ file, onRemove }: { file: File; onRemove: () => void }) {
  const t = useTranslations("Patient.dropzone");
  const [url, setUrl] = useState<string>();

  useEffect(() => {
    const objectUrl = URL.createObjectURL(file);
    const frame = requestAnimationFrame(() => setUrl(objectUrl));
    return () => {
      cancelAnimationFrame(frame);
      URL.revokeObjectURL(objectUrl);
    };
  }, [file]);

  return (
    <li className="relative overflow-hidden rounded-lg bg-amber-100 ring-1 ring-amber-900/10">
      {url && (
        <img src={url} alt={file.name} className="aspect-square w-full object-cover" />
      )}
      <button
        type="button"
        onClick={onRemove}
        aria-label={t("remove", { name: file.name })}
        className="absolute right-1.5 top-1.5 rounded-full bg-red-800/90 p-1 text-amber-50 shadow transition-colors hover:bg-red-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <X size={14} />
      </button>
    </li>
  );
}

export default DropZone;
