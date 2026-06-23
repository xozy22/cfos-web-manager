// React-Query-Hooks: verbinden API-Client + Schema-Registry mit der UI.

import {
  useQuery,
  useQueries,
  useMutation,
  useQueryClient,
  type UseQueryOptions,
} from '@tanstack/react-query';
import { connectionApi, schemaApi, cmdb, type CmdbListResponse, type ConnectionInput } from './client';
import { SchemaRegistry } from '../schema/registry';
import type { DatasourceRef } from '../schema/registry';
import { memberToArray } from '../schema/values';

// ---- Verbindung ---------------------------------------------------------
export function useConnection() {
  return useQuery({
    queryKey: ['session'],
    queryFn: connectionApi.status,
    staleTime: 5_000,
  });
}

export function useConnect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { host: string; apiKey: string; verifyTls: boolean; save?: boolean; name?: string }) =>
      connectionApi.connect(v.host, v.apiKey, v.verifyTls, v.save, v.name),
    onSuccess: () => {
      qc.clear();
      qc.invalidateQueries({ queryKey: ['session'] });
    },
  });
}

export function useDisconnect() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: connectionApi.disconnect,
    onSuccess: () => {
      qc.clear();
    },
  });
}

// ---- Gespeicherte Verbindungsprofile -----------------------------------
export function useConnections() {
  return useQuery({
    queryKey: ['connections'],
    queryFn: connectionApi.listProfiles,
    staleTime: 10_000,
  });
}

export function useSaveConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (input: ConnectionInput) => connectionApi.createProfile(input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['connections'] }),
  });
}

export function useUpdateConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { id: string; input: Partial<ConnectionInput> }) =>
      connectionApi.updateProfile(v.id, v.input),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['connections'] }),
  });
}

export function useDeleteConnection() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => connectionApi.deleteProfile(id),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['connections'] }),
  });
}

/** Mit gespeichertem Profil verbinden bzw. zwischen Systemen wechseln. */
export function useConnectProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => connectionApi.connectProfile(id),
    onSuccess: () => {
      // Daten des vorherigen Systems verwerfen, dann Status neu laden
      qc.clear();
      qc.invalidateQueries({ queryKey: ['session'] });
      qc.invalidateQueries({ queryKey: ['connections'] });
    },
  });
}

// ---- Schema -------------------------------------------------------------
export function useSchema(enabled = true) {
  return useQuery({
    queryKey: ['schema'],
    queryFn: async () => new SchemaRegistry(await schemaApi.get()),
    enabled,
    staleTime: Infinity,
    gcTime: Infinity,
  });
}

// ---- CMDB-Listen & -Eintraege ------------------------------------------
export function useCmdbList<T = Record<string, unknown>>(
  cmdbPath: string,
  options?: Partial<UseQueryOptions<CmdbListResponse<T>>>,
) {
  return useQuery({
    queryKey: ['cmdb', cmdbPath],
    queryFn: () => cmdb.list<T>(cmdbPath),
    ...options,
  });
}

export function useCmdbItem<T = Record<string, unknown>>(cmdbPath: string, mkey: string | null) {
  return useQuery({
    queryKey: ['cmdb', cmdbPath, mkey],
    queryFn: () => cmdb.get<T>(cmdbPath, mkey as string),
    enabled: mkey !== null,
  });
}

export function useCmdbCreate(cmdbPath: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: Record<string, unknown>) => cmdb.create(cmdbPath, body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cmdb', cmdbPath] }),
  });
}

export function useCmdbUpdate(cmdbPath: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { mkey: string | null; body: Record<string, unknown> }) =>
      cmdb.update(cmdbPath, v.mkey, v.body),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cmdb', cmdbPath] }),
  });
}

export function useCmdbDelete(cmdbPath: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (mkey: string) => cmdb.remove(cmdbPath, mkey),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['cmdb', cmdbPath] }),
  });
}

// ---- Datasource (Referenz-Dropdowns) -----------------------------------
export interface DsOption {
  value: string;
  source: string; // objectKey der Herkunft
}

// results kann Array (Tabelle) oder Objekt (complex) sein – immer als Zeilen behandeln.
function asRows(results: unknown): Array<Record<string, unknown>> {
  if (Array.isArray(results)) return results as Array<Record<string, unknown>>;
  if (results && typeof results === 'object') return [results as Record<string, unknown>];
  return [];
}

/** Laedt eine oder mehrere Referenzlisten und fuehrt die Eintraege zusammen. */
export function useDatasources(refs: DatasourceRef[]) {
  const known = refs.filter((r) => r.known);
  const results = useQueries({
    queries: known.map((ref) => ({
      queryKey: ['cmdb', ref.cmdbPath],
      queryFn: () => cmdb.list(ref.cmdbPath),
      staleTime: 30_000,
    })),
  });

  const loading = results.some((r) => r.isLoading);
  const options: DsOption[] = [];
  const seen = new Set<string>();
  results.forEach((res, i) => {
    const ref = known[i];
    const rows = asRows(res.data?.results);
    for (const row of rows) {
      const val = String(row[ref.field] ?? '');
      if (val && !seen.has(val)) {
        seen.add(val);
        options.push({ value: val, source: ref.objectKey });
      }
    }
  });
  // Manche Felder erlauben auch Objekte ohne eigene Tabelle (z.B. "all")
  return { options, loading, hasUnknown: refs.some((r) => !r.known) };
}

// ---- "Wo verwendet?" – Referenzen auf ein Objekt finden ----------------
export interface ReferenceHit {
  objectKey: string; // referenzierender Objekttyp
  label: string;     // mkey des referenzierenden Eintrags
  field: string;     // ueber welches Feld
}

export function useReferences(registry: SchemaRegistry | undefined, targetKey: string, value: string | null) {
  const sources = registry && value ? registry.referenceSources(targetKey) : [];
  const results = useQueries({
    queries: sources.map((s) => ({
      queryKey: ['cmdb', s.cmdbPath],
      queryFn: () => cmdb.list(s.cmdbPath),
      enabled: !!value,
      staleTime: 30_000,
    })),
  });

  const loading = results.some((r) => r.isLoading);
  const hits: ReferenceHit[] = [];
  if (registry && value) {
    results.forEach((res, i) => {
      const s = sources[i];
      const rows = asRows(res.data?.results);
      const srcMkey = registry.mkeyOf(s.objectKey) ?? 'name';
      for (const row of rows) {
        const match = s.isMember
          ? memberToArray(row[s.field], s.memberField ?? 'name').includes(value)
          : String(row[s.field] ?? '') === value;
        if (match) hits.push({ objectKey: s.objectKey, label: String(row[srcMkey] ?? '?'), field: s.field });
      }
    });
  }
  return { hits, loading, checked: sources.length > 0 };
}

/** Verwendungszaehler fuer ALLE Eintraege eines Objekttyps auf einmal (eine Liste je Quelle). */
export function useReferenceCounts(registry: SchemaRegistry | undefined, targetKey: string, enabled: boolean) {
  const sources = registry && enabled ? registry.referenceSources(targetKey) : [];
  const results = useQueries({
    queries: sources.map((s) => ({
      queryKey: ['cmdb', s.cmdbPath],
      queryFn: () => cmdb.list(s.cmdbPath),
      enabled,
      staleTime: 30_000,
    })),
  });

  const loading = results.some((r) => r.isLoading);
  // Ziel-mkey-Wert -> Liste der referenzierenden Eintraege
  const map = new Map<string, ReferenceHit[]>();
  if (registry && enabled) {
    results.forEach((res, i) => {
      const s = sources[i];
      const rows = asRows(res.data?.results);
      const srcMkey = registry.mkeyOf(s.objectKey) ?? 'name';
      for (const row of rows) {
        const label = String(row[srcMkey] ?? '?');
        const values = s.isMember
          ? memberToArray(row[s.field], s.memberField ?? 'name')
          : [String(row[s.field] ?? '')].filter(Boolean);
        for (const v of values) {
          if (!map.has(v)) map.set(v, []);
          map.get(v)!.push({ objectKey: s.objectKey, label, field: s.field });
        }
      }
    });
  }
  return { map, loading, hasSources: sources.length > 0 };
}
