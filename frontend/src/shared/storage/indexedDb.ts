import { openDB, type DBSchema, type IDBPDatabase, type StoreNames, type StoreValue } from "idb";
import type { ReviewDraft } from "@/src/features/doctor/types";

const DB_NAME = "TeleHealthAppData";
const LEGACY_DB_NAMES = ["ChickenGuyAppData"];
const DB_VERSION = 1;
const DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const GUEST_ID = "guest";

export const STORES = {
  PATIENT_DRAFTS: "patient_drafts",
  DOCTOR_DRAFTS: "doctor_drafts",
} as const;

interface StoredDoctorDraft {
  draft: ReviewDraft;
  updatedAt: number;
}

interface StoredPatientDraft {
  files: File[];
  updatedAt: number;
}

interface Schema extends DBSchema {
  patient_drafts: { key: string; value: StoredPatientDraft | File[] };
  doctor_drafts: { key: string; value: StoredDoctorDraft };
}
type Db = IDBPDatabase<Schema>;

const fileSig = (f: File) => `${f.name}|${f.size}|${f.lastModified}`;
const hasIdb = () => typeof window !== "undefined" && "indexedDB" in window;
const isFile = (v: unknown): v is File => typeof File !== "undefined" && v instanceof File;

export function mergeFiles(base: File[], extra: File[]): File[] {
  const seen = new Set(base.map(fileSig));
  return [...base, ...extra.filter((f) => !seen.has(fileSig(f)))];
}

class AppIndexedDb {
  private dbPromise: Promise<Db | null> | null = null;

  private patientKey(userId: string | null | undefined): string {
    return userId ? `files_${userId}` : `files_${GUEST_ID}`;
  }

  private doctorPrefix(doctorId: string): string {
    return `draft_${doctorId}_`;
  }

  private doctorKey(doctorId: string, caseId: string): string {
    return `${this.doctorPrefix(doctorId)}${caseId}`;
  }

  private async getDb(): Promise<Db | null> {
    if (!hasIdb()) return null;

    if (!this.dbPromise) {
      const promise: Promise<Db | null> = openDB<Schema>(DB_NAME, DB_VERSION, {
        upgrade(db) {
          for (const store of Object.values(STORES)) {
            if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
          }
        },
        blocking: () => {
          const current = this.dbPromise;
          this.dbPromise = null;
          current?.then((db) => db?.close()).catch(() => {});
        },
        terminated: () => {
          this.dbPromise = null;
        },
      }).catch((err) => {
        console.warn("[IndexedDB] Failed to open DB:", err);
        this.dbPromise = null;
        return null;
      });
      this.dbPromise = promise;
    }
    return this.dbPromise;
  }

  public cleanupLegacyDb(): void {
    if (!hasIdb()) return;
    for (const name of LEGACY_DB_NAMES) {
      try {
        indexedDB.deleteDatabase(name);
      } catch {
      }
    }
  }
  private async run<T>(label: string, fallback: T, task: (db: Db) => Promise<T>, noDb: T = fallback): Promise<T> {
    try {
      const db = await this.getDb();
      return db ? await task(db) : noDb;
    } catch (err) {
      console.warn(`[IndexedDB] ${label} error:`, err);
      return fallback;
    }
  }
  private prune<S extends StoreNames<Schema>>(
    label: string,
    store: S,
    fix: (value: StoreValue<Schema, S>) => StoreValue<Schema, S> | null | undefined,
  ): Promise<void> {
    return this.run(label, undefined, async (db) => {
      const tx = db.transaction(store, "readwrite");
      for (let cursor = await tx.store.openCursor(); cursor; cursor = await cursor.continue()) {
        const next = fix(cursor.value);
        if (next === null) await cursor.delete();
        else if (next !== undefined) await cursor.update(next);
      }
      await tx.done;
    });
  }

  private parsePatient(raw: unknown): { files: File[]; updatedAt: number | null } {
    if (Array.isArray(raw)) return { files: raw.filter(isFile), updatedAt: null };
    const v = raw as Partial<StoredPatientDraft> | undefined;
    if (v && Array.isArray(v.files) && typeof v.updatedAt === "number") {
      return { files: v.files.filter(isFile), updatedAt: v.updatedAt };
    }
    return { files: [], updatedAt: null };
  }

  private isExpired(updatedAt: number | null): boolean {
    return updatedAt !== null && Date.now() - updatedAt > DRAFT_TTL_MS;
  }

  private freshFiles(raw: unknown): File[] {
    const { files, updatedAt } = this.parsePatient(raw);
    return this.isExpired(updatedAt) ? [] : files;
  }

  public savePatientFiles(userId: string | null | undefined, files: File[]): Promise<boolean> {
    return this.run("savePatientFiles", false, async (db) => {
      const key = this.patientKey(userId);
      if (files.length === 0) await db.delete(STORES.PATIENT_DRAFTS, key);
      else await db.put(STORES.PATIENT_DRAFTS, { files, updatedAt: Date.now() }, key);
      return true;
    }, true);
  }

  public loadPatientFiles(userId: string | null | undefined): Promise<File[]> {
    return this.run<File[]>("loadPatientFiles", [], async (db) => {
      const key = this.patientKey(userId);
      const { files, updatedAt } = this.parsePatient(await db.get(STORES.PATIENT_DRAFTS, key));
      if (!this.isExpired(updatedAt)) return files;
      await db.delete(STORES.PATIENT_DRAFTS, key);
      return [];
    });
  }

  public async claimGuestFiles(userId: string): Promise<File[]> {
    if (!userId || userId === GUEST_ID) return this.loadPatientFiles(GUEST_ID);
    const claimed = await this.run<File[] | null>("claimGuestFiles", null, async (db) => {
      const guestKey = this.patientKey(GUEST_ID);
      const ownKey = this.patientKey(userId);
      const tx = db.transaction(STORES.PATIENT_DRAFTS, "readwrite");
      const [guestRaw, ownRaw] = await Promise.all([tx.store.get(guestKey), tx.store.get(ownKey)]);
      const guestFiles = this.freshFiles(guestRaw).slice(0, 1);
      if (guestFiles.length > 0) {
        await tx.store.put({ files: guestFiles, updatedAt: Date.now() }, ownKey);
      }
      if (guestRaw !== undefined) await tx.store.delete(guestKey);
      await tx.done;
      return guestFiles.length > 0 ? guestFiles : this.freshFiles(ownRaw);
    }, []);
    return claimed ?? this.loadPatientFiles(userId);
  }

  public clearPatientFiles(userId: string | null | undefined): Promise<void> {
    return this.run("clearPatientFiles", undefined, (db) => db.delete(STORES.PATIENT_DRAFTS, this.patientKey(userId)));
  }

  public clearAllPatientFiles(): Promise<void> {
    return this.run("clearAllPatientFiles", undefined, (db) => db.clear(STORES.PATIENT_DRAFTS));
  }

  public pruneExpiredPatientFiles(): Promise<void> {
    return this.prune("pruneExpiredPatientFiles", STORES.PATIENT_DRAFTS, (value) => {
      const { files, updatedAt } = this.parsePatient(value);
      if (files.length === 0 || this.isExpired(updatedAt)) return null;
      if (updatedAt === null) return { files, updatedAt: Date.now() };
    });
  }

  public async saveDoctorDraft(doctorId: string, caseId: string, draft: ReviewDraft): Promise<void> {
    if (!doctorId) return;
    await this.run("saveDoctorDraft", undefined, async (db) => {
      await db.put(STORES.DOCTOR_DRAFTS, { draft, updatedAt: Date.now() }, this.doctorKey(doctorId, caseId));
    });
  }

  public async loadDoctorDraft(doctorId: string, caseId: string): Promise<ReviewDraft | null> {
    if (!doctorId) return null;
    return this.run<ReviewDraft | null>("loadDoctorDraft", null, async (db) => {
      const key = this.doctorKey(doctorId, caseId);
      const stored = await db.get(STORES.DOCTOR_DRAFTS, key);
      if (!stored?.draft || typeof stored.updatedAt !== "number") return null;
      if (!this.isExpired(stored.updatedAt)) return stored.draft;
      await db.delete(STORES.DOCTOR_DRAFTS, key);
      return null;
    });
  }

  public async clearDoctorDraft(doctorId: string, caseId: string): Promise<void> {
    if (!doctorId) return;
    await this.run("clearDoctorDraft", undefined, (db) => db.delete(STORES.DOCTOR_DRAFTS, this.doctorKey(doctorId, caseId)));
  }

  public async clearDoctorDraftsOf(doctorId: string): Promise<void> {
    if (!doctorId) return;
    const prefix = this.doctorPrefix(doctorId);
    await this.run("clearDoctorDraftsOf", undefined, (db) =>
      db.delete(STORES.DOCTOR_DRAFTS, IDBKeyRange.bound(prefix, prefix + "\uffff")),
    );
  }

  public clearAllDoctorDrafts(): Promise<void> {
    return this.run("clearAllDoctorDrafts", undefined, (db) => db.clear(STORES.DOCTOR_DRAFTS));
  }

  public pruneExpiredDoctorDrafts(): Promise<void> {
    return this.prune("pruneExpiredDoctorDrafts", STORES.DOCTOR_DRAFTS, (v) =>
      typeof v?.updatedAt !== "number" || this.isExpired(v.updatedAt) ? null : undefined,
    );
  }

  public async pruneExpired(): Promise<void> {
    await Promise.all([this.pruneExpiredPatientFiles(), this.pruneExpiredDoctorDrafts()]);
  }

  public async clearAll(): Promise<void> {
    await Promise.all([this.clearAllPatientFiles(), this.clearAllDoctorDrafts()]);
  }
}

export const appDb = new AppIndexedDb();