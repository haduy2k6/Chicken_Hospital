"use client";

import { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import {
  Briefcase,
  Calendar,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Loader2,
  MapPin,
  SlidersHorizontal,
} from "lucide-react";
import { Link } from "@/src/i18n/routing";
import { APP_ROUTES } from "@/src/shared/config/routes.config";
import { usePublicDoctors } from "@/src/features/schedule/model/useSchedule.queries";
import type { PublicDoctor } from "@/src/features/schedule/api/schedule.service";

const PAGE_SIZE = 6;

type SortKey = "relevance" | "nameAsc" | "experienceDesc";
type ExperienceId = "lt5" | "5to10" | "10to20" | "gt20";

const SORT_KEYS: SortKey[] = ["relevance", "nameAsc", "experienceDesc"];

const EXPERIENCE_RANGES: { id: ExperienceId; test: (years: number) => boolean }[] = [
  { id: "lt5", test: (y) => y < 5 },
  { id: "5to10", test: (y) => y >= 5 && y < 10 },
  { id: "10to20", test: (y) => y >= 10 && y < 20 },
  { id: "gt20", test: (y) => y >= 20 },
];

interface Filters {
  hospitals: Set<string>;
  specialties: Set<string>;
  experience: Set<ExperienceId>;
}

const emptyFilters = (): Filters => ({
  hospitals: new Set(),
  specialties: new Set(),
  experience: new Set(),
});

function toggleInSet<T>(set: Set<T>, value: T): Set<T> {
  const next = new Set(set);
  if (next.has(value)) next.delete(value);
  else next.add(value);
  return next;
}

function buildPageList(current: number, total: number): (number | "ellipsis-start" | "ellipsis-end")[] {
  if (total <= 6) return Array.from({ length: total }, (_, i) => i + 1);
  if (current <= 3) return [1, 2, 3, 4, "ellipsis-end", total];
  if (current >= total - 2) return [1, "ellipsis-start", total - 3, total - 2, total - 1, total];
  return [1, "ellipsis-start", current - 1, current, current + 1, "ellipsis-end", total];
}


interface FilterOption {
  id: string;
  label: string;
  count: number;
}

function FilterGroup({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string;
  options: FilterOption[];
  selected: Set<string>;
  onToggle: (id: string) => void;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className="rounded-2xl border border-stone-200 bg-white">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-2 px-4 py-3.5 text-left text-sm font-semibold text-cyan-900 cursor-pointer"
      >
        <span className="flex items-center gap-2">
          {title}
          {selected.size > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-cyan-700 px-1.5 text-[11px] font-bold text-white">
              {selected.size}
            </span>
          )}
        </span>
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>

      {open && (
        <ul className="max-h-64 space-y-1 overflow-y-auto border-t border-stone-100 px-2 py-2">
          {options.map((o) => (
            <li key={o.id}>
              <label className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-xs text-stone-700 hover:bg-stone-50">
                <input
                  type="checkbox"
                  checked={selected.has(o.id)}
                  onChange={() => onToggle(o.id)}
                  className="h-4 w-4 shrink-0 rounded border-stone-300 accent-cyan-700"
                />
                <span className="flex-1 font-medium">{o.label}</span>
                <span className="text-stone-400">{o.count}</span>
              </label>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}


function DoctorListItem({ doc }: { doc: PublicDoctor }) {
  const t = useTranslations("DoctorDirectory");
  const lastName = doc.name.trim().split(/\s+/).filter(Boolean).at(-1) ?? "";
  const initial = lastName.charAt(0).toUpperCase() || "B";
  const specialtyText = doc.specialties.map((s) => s.name).join(", ");

  return (
    <article className="flex flex-col gap-5 rounded-3xl border border-stone-200 bg-white p-5 transition-colors hover:border-cyan-300 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
      <div
        aria-hidden="true"
        className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-cyan-800 text-4xl font-black text-white sm:h-32 sm:w-32"
      >
        {initial}
      </div>

      <div className="min-w-0 flex-1 space-y-3">
        <div className="space-y-1">
          {doc.degree && (
            <span className="block text-[11px] font-bold uppercase tracking-wider text-cyan-700">
              {doc.degree}
            </span>
          )}
          <h3 className="text-lg font-bold leading-snug text-stone-900 sm:text-xl">{doc.name}</h3>
          {specialtyText && <p className="text-sm font-medium text-cyan-800">{specialtyText}</p>}
        </div>

        {doc.bio && <p className="line-clamp-2 text-xs leading-relaxed text-stone-600">{doc.bio}</p>}

        <ul className="space-y-1.5 text-xs text-stone-700">
          {doc.hospital && (
            <li className="flex items-center gap-2">
              <MapPin className="h-4 w-4 shrink-0 text-cyan-800" />
              <span className="font-medium">{doc.hospital}</span>
            </li>
          )}
          <li className="flex items-center gap-2">
            <Briefcase className="h-4 w-4 shrink-0 text-cyan-800" />
            <span className="text-stone-500">{t("experience")}:</span>
            <span className="font-semibold text-stone-800">{t("years", { count: doc.experienceYears })}</span>
          </li>
        </ul>
      </div>

      <Link
        href={APP_ROUTES.APPOINTMENTS}
        className="inline-flex shrink-0 items-center justify-center gap-2 rounded-full bg-cyan-800 px-6 py-3 text-sm font-bold text-white transition-colors hover:bg-cyan-900 sm:self-center"
      >
        <Calendar className="h-4 w-4" />
        <span>{t("bookAppointment")}</span>
      </Link>
    </article>
  );
}

function Pagination({
  page,
  totalPages,
  onChange,
  label,
  prevLabel,
  nextLabel,
  pageLabel,
}: {
  page: number;
  totalPages: number;
  onChange: (p: number) => void;
  label: string;
  prevLabel: string;
  nextLabel: string;
  pageLabel: (p: number) => string;
}) {
  if (totalPages <= 1) return null;
  const items = buildPageList(page, totalPages);

  return (
    <nav className="flex items-center justify-center gap-1.5 pt-4" aria-label={label}>
      <button
        type="button"
        onClick={() => onChange(page - 1)}
        disabled={page === 1}
        aria-label={prevLabel}
        className="flex h-9 w-9 items-center justify-center rounded-full text-cyan-900 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-30 cursor-pointer"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      {items.map((it) =>
        typeof it === "number" ? (
          <button
            key={it}
            type="button"
            onClick={() => onChange(it)}
            aria-label={pageLabel(it)}
            aria-current={it === page ? "page" : undefined}
            className={`flex h-9 min-w-9 items-center justify-center rounded-full px-2 text-sm font-bold transition-colors cursor-pointer ${
              it === page ? "bg-cyan-100 text-cyan-900" : "text-cyan-900 hover:bg-stone-100"
            }`}
          >
            {it}
          </button>
        ) : (
          <span key={it} className="px-1 text-sm font-bold text-stone-400" aria-hidden="true">
            …
          </span>
        ),
      )}

      <button
        type="button"
        onClick={() => onChange(page + 1)}
        disabled={page === totalPages}
        aria-label={nextLabel}
        className="flex h-9 w-9 items-center justify-center rounded-full text-cyan-900 hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-30 cursor-pointer"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}

export function DoctorDirectory() {
  const t = useTranslations("DoctorDirectory");
  const { data: doctors = [], isLoading, error } = usePublicDoctors();

  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [sort, setSort] = useState<SortKey>("relevance");
  const [page, setPage] = useState(1);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const hospitalOptions = useMemo<FilterOption[]>(() => {
    const m = new Map<string, number>();
    for (const d of doctors) if (d.hospital) m.set(d.hospital, (m.get(d.hospital) ?? 0) + 1);
    return [...m.entries()]
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([id, count]) => ({ id, label: id, count }));
  }, [doctors]);

  const specialtyOptions = useMemo<FilterOption[]>(() => {
    const m = new Map<string, { name: string; count: number }>();
    for (const d of doctors) {
      for (const s of d.specialties) {
        const cur = m.get(s.code);
        m.set(s.code, { name: s.name, count: (cur?.count ?? 0) + 1 });
      }
    }
    return [...m.entries()]
      .sort((a, b) => a[1].name.localeCompare(b[1].name))
      .map(([id, v]) => ({ id, label: v.name, count: v.count }));
  }, [doctors]);

  const experienceOptions = useMemo<FilterOption[]>(
    () =>
      EXPERIENCE_RANGES.map((r) => ({
        id: r.id,
        label: t(`experienceRange.${r.id}`),
        count: doctors.filter((d) => r.test(d.experienceYears)).length,
      })),
    [doctors, t],
  );

  const filtered = useMemo(() => {
    const ranges = EXPERIENCE_RANGES.filter((r) => filters.experience.has(r.id));
    const list = doctors.filter((d) => {
      if (filters.hospitals.size > 0 && !(d.hospital && filters.hospitals.has(d.hospital))) return false;
      if (filters.specialties.size > 0 && !d.specialties.some((s) => filters.specialties.has(s.code))) return false;
      if (ranges.length > 0 && !ranges.some((r) => r.test(d.experienceYears))) return false;
      return true;
    });

    if (sort === "nameAsc") return [...list].sort((a, b) => a.name.localeCompare(b.name));
    if (sort === "experienceDesc") return [...list].sort((a, b) => b.experienceYears - a.experienceYears);
    return list; 
  }, [doctors, filters, sort]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const startIdx = (currentPage - 1) * PAGE_SIZE;
  const pageItems = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  const activeFilterCount = filters.hospitals.size + filters.specialties.size + filters.experience.size;

  const updateFilters = (next: Partial<Filters>) => {
    setFilters((f) => ({ ...f, ...next }));
    setPage(1);
  };

  const goToPage = (p: number) => {
    setPage(Math.min(Math.max(1, p), totalPages));
    if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const sidebar = (
    <div className="space-y-3">
      <FilterGroup
        title={t("filter.hospitals")}
        options={hospitalOptions}
        selected={filters.hospitals}
        onToggle={(id) => updateFilters({ hospitals: toggleInSet(filters.hospitals, id) })}
      />
      <FilterGroup
        title={t("filter.specialties")}
        options={specialtyOptions}
        selected={filters.specialties}
        onToggle={(id) => updateFilters({ specialties: toggleInSet(filters.specialties, id) })}
      />
      <FilterGroup
        title={t("filter.experience")}
        options={experienceOptions}
        selected={filters.experience as Set<string>}
        onToggle={(id) => updateFilters({ experience: toggleInSet(filters.experience, id as ExperienceId) })}
      />
      {activeFilterCount > 0 && (
        <button
          type="button"
          onClick={() => {
            setFilters(emptyFilters());
            setPage(1);
          }}
          className="w-full rounded-xl px-3 py-2 text-xs font-bold text-cyan-800 underline-offset-2 hover:underline cursor-pointer"
        >
          {t("filter.clearAll")}
        </button>
      )}
    </div>
  );

  return (
    <div className="grid w-full max-w-6xl grid-cols-1 gap-8 lg:grid-cols-[280px_1fr]">

      <aside className="space-y-4">
        <button
          type="button"
          onClick={() => setMobileFiltersOpen((v) => !v)}
          aria-expanded={mobileFiltersOpen}
          className="flex w-full items-center gap-2 text-left text-base font-bold text-cyan-900 lg:cursor-default cursor-pointer"
        >
          <SlidersHorizontal className="h-4 w-4" />
          {t("filter.title")}
          {activeFilterCount > 0 && (
            <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-cyan-700 px-1.5 text-[11px] font-bold text-white">
              {activeFilterCount}
            </span>
          )}
          <ChevronDown className={`ml-auto h-4 w-4 transition-transform lg:hidden ${mobileFiltersOpen ? "rotate-180" : ""}`} />
        </button>
        <div className={`${mobileFiltersOpen ? "block" : "hidden"} lg:block`}>{sidebar}</div>
      </aside>

      <section className="min-w-0 space-y-5" aria-live="polite">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-stone-700">
            {!isLoading && !error && total > 0
              ? t("showing", { from: startIdx + 1, to: startIdx + pageItems.length, total })
              : "\u00A0"}
          </p>

          <label className="flex items-center gap-2 text-sm text-stone-700">
            <span>{t("sort.label")}</span>
            <select
              value={sort}
              onChange={(e) => {
                setSort(e.target.value as SortKey);
                setPage(1);
              }}
              className="cursor-pointer rounded-lg border border-stone-200 bg-white px-2.5 py-1.5 text-sm font-bold text-cyan-900 focus:outline-none focus:ring-2 focus:ring-cyan-600"
            >
              {SORT_KEYS.map((k) => (
                <option key={k} value={k}>
                  {t(`sort.${k}`)}
                </option>
              ))}
            </select>
          </label>
        </div>

        {isLoading ? (
          <div className="py-12 text-center">
            <Loader2 className="mx-auto h-8 w-8 animate-spin text-cyan-600" />
          </div>
        ) : error ? (
          <div role="alert" className="rounded-3xl border border-red-200 bg-white py-12 text-center text-sm text-red-700">
            {t("error")}
          </div>
        ) : total === 0 ? (
          <div className="rounded-3xl border border-stone-200 bg-white py-12 text-center text-sm text-stone-500">
            {t("notFound")}
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {pageItems.map((doc) => (
                <DoctorListItem key={doc.id} doc={doc} />
              ))}
            </div>
            <Pagination
              page={currentPage}
              totalPages={totalPages}
              onChange={goToPage}
              label={t("pagination.label")}
              prevLabel={t("pagination.prev")}
              nextLabel={t("pagination.next")}
              pageLabel={(p) => t("pagination.page", { page: p })}
            />
          </>
        )}
      </section>
    </div>
  );
}

export default DoctorDirectory;