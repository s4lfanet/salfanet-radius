'use client';

import { useState, useEffect, useRef, useCallback, useId } from 'react';
import {
    Archive, RefreshCw, Play, CheckCircle, XCircle,
    Loader2, Terminal, HardDrive, Clock, Download, RotateCcw,
    Upload, Server,
} from 'lucide-react';
import { useToast } from '@/components/cyberpunk/CyberToast';
import { apiAdmin, ApiError } from '@/lib/api';
import { useApiQuery, useQueryClient, buildQueryKey } from '@/lib/api/hooks';

interface BackupFile {
    name: string;
    size: number;
    createdAt: string;
}

interface BackupDataResponse {
    log?: string;
    backups?: BackupFile[];
}

interface RestoreResponse {
    success: boolean;
    log?: string;
    error?: string;
    restored?: number;
    safetyBackup?: string;
}

/** The server's restore result, also when it answered with an error status. */
function restoreResultOf(e: unknown): RestoreResponse | null {
    if (e instanceof ApiError && e.body && typeof e.body === 'object' && 'log' in e.body) return e.body as RestoreResponse;
    return null;
}

interface UploadResponse {
    savedAs: string;
}

function formatBytes(bytes: number) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string) {
    return new Date(iso).toLocaleString('id-ID', {
        day: '2-digit', month: 'short', year: 'numeric',
        hour: '2-digit', minute: '2-digit',
    });
}

export default function FreeRADIUSBackupPage() {
    const { addToast, confirm } = useToast();
    const queryClient = useQueryClient();
    const backupQueryKey = buildQueryKey('/api/admin/system/freeradius-backup');

    const [running, setRunning] = useState(false);
    const [log, setLog] = useState('');
    const [restoring, setRestoring] = useState<string | null>(null);
    const [restoreLog, setRestoreLog] = useState<{ file: string; log: string; ok: boolean } | null>(null);
    const [uploading, setUploading] = useState(false);
    const [uploadFile, setUploadFile] = useState<File | null>(null);
    const fileInputId = useId();
    const logRef = useRef<HTMLPreElement>(null);

    // ─── React Query: Backup data (log + backup list) ────────────────────────────
    const { data: backupData, refetch } = useApiQuery<BackupDataResponse>('/api/admin/system/freeradius-backup', {
        staleTime: 0, // always refetch for live log
    });

    const backups = backupData?.backups || [];

    // Sync log and scroll to bottom when data changes
    useEffect(() => {
        if (backupData?.log !== undefined) setLog(backupData.log);
        requestAnimationFrame(() => {
            if (logRef.current) logRef.current.scrollTop = logRef.current.scrollHeight;
        });
    }, [backupData]);

    const fetchData = useCallback(async () => {
        try {
            await refetch();
        } catch (e: unknown) { /* the list stays as it was */ console.warn('Failed to fetch backup data:', e); }
    }, [refetch]);

    const handleBackup = async () => {
        if (!await confirm({
            title: 'Buat Backup Config?',
            message: 'Config FreeRADIUS (/etc/freeradius/3.0/) akan disimpan sebagai arsip tar.gz di VPS. Backup tidak dikirim ke GitHub.',
            confirmText: 'Buat Backup',
            cancelText: 'Batal',
            variant: 'warning',
        })) return;

        setRunning(true);
        setLog('');
        try {
            const res = await apiAdmin<{ file?: string; log?: string }>('/api/admin/system/freeradius-backup', { method: 'POST' });
            if (res?.log) setLog(res.log);
            addToast({ type: 'success', title: 'Backup selesai', description: res?.file, duration: 3000 });
        } catch (e: unknown) {
            const body = e instanceof ApiError ? (e.body as { log?: string; error?: string } | undefined) : undefined;
            if (body?.log) setLog(body.log);
            addToast({ type: 'error', title: 'Backup gagal', description: body?.error || (e instanceof Error ? e.message : String(e)) });
        } finally {
            setRunning(false);
            fetchData();
        }
    };

    const handleDownload = (file: string) => {
        window.location.href = `/api/admin/system/freeradius-backup/download?file=${encodeURIComponent(file)}`;
    };

    const handleRestore = async (file: string) => {
        if (!await confirm({
            title: `Restore dari ${file}?`,
            message: 'Config FreeRADIUS saat ini disimpan dulu sebagai backup, lalu ditimpa oleh backup ini. Kalau hasilnya ditolak FreeRADIUS, config lama otomatis dikembalikan. Login database dan alamat API server ini tetap dipakai. FreeRADIUS di-restart sebentar, sesi PPPoE yang sedang online tidak terputus.',
            confirmText: 'Restore',
            cancelText: 'Batal',
            variant: 'danger',
        })) return;

        setRestoring(file);
        setRestoreLog(null);
        try {
            const data = await apiAdmin<RestoreResponse>('/api/admin/system/freeradius-backup/restore', {
                method: 'POST',
                body: JSON.stringify({ file }),
            });
            setRestoreLog({ file, log: data.log || data.error || '-', ok: data.success });
            if (data.success) {
                addToast({ type: 'success', title: 'Restore berhasil', description: `${data.restored} file dipulihkan`, duration: 4000 });
            } else {
                addToast({ type: 'error', title: 'Restore gagal', description: data.error || 'Lihat log di bawah' });
            }
        } catch (e: unknown) {
            const data = restoreResultOf(e);
            const msg = data?.error || (e instanceof Error ? e.message : String(e));
            setRestoreLog({ file, log: data?.log || msg, ok: false });
            addToast({ type: 'error', title: 'Restore gagal', description: msg });
        } finally {
            setRestoring(null);
            fetchData();
        }
    };

    const handleUploadRestore = async () => {
        if (!uploadFile) return;
        if (!await confirm({
            title: 'Upload & Restore dari VPS lain?',
            message: `File "${uploadFile.name}" diupload ke VPS ini lalu di-restore ke /etc/freeradius/3.0/. Config saat ini disimpan dulu dan dikembalikan otomatis kalau hasilnya ditolak FreeRADIUS. Login database dan alamat API server ini tetap dipakai, bukan milik VPS asal. FreeRADIUS di-restart sebentar.`,
            confirmText: 'Upload & Restore',
            cancelText: 'Batal',
            variant: 'danger',
        })) return;

        setUploading(true);
        setRestoreLog(null);
        try {
            // Step 1: upload
            const form = new FormData();
            form.append('file', uploadFile);
            const upData = await apiAdmin<UploadResponse>('/api/admin/system/freeradius-backup/upload', {
                method: 'POST',
                body: form,
            });
            const savedAs: string = upData.savedAs;
            addToast({ type: 'info', title: 'Upload selesai', description: `Disimpan sebagai ${savedAs}`, duration: 2000 });

            // Step 2: restore
            const restData = await apiAdmin<RestoreResponse>('/api/admin/system/freeradius-backup/restore', {
                method: 'POST',
                body: JSON.stringify({ file: savedAs }),
            });
            setRestoreLog({ file: savedAs, log: restData.log || restData.error || '-', ok: restData.success });
            if (restData.success) {
                addToast({ type: 'success', title: 'Restore berhasil', description: `${restData.restored} file dipulihkan`, duration: 4000 });
                setUploadFile(null);
                queryClient.invalidateQueries({ queryKey: backupQueryKey });
            } else {
                addToast({ type: 'error', title: 'Restore gagal', description: restData.error || 'Lihat log di bawah' });
            }
        } catch (e: unknown) {
            const data = restoreResultOf(e);
            const msg = data?.error || (e instanceof Error ? e.message : String(e));
            if (data?.log) setRestoreLog({ file: uploadFile.name, log: data.log, ok: false });
            addToast({ type: 'error', title: 'Gagal', description: msg });
        } finally {
            setUploading(false);
            fetchData();
        }
    };

    const isDone = log.includes('BACKUP_FILE:') || log.includes('not found') || log.includes('ERROR') || log.includes('✘');
    const isSuccess = log.includes('BACKUP_FILE:');

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                    <h1 className="text-[1.375rem] sm:text-2xl font-bold text-foreground flex items-center gap-3 tracking-tight">
                        <span aria-hidden className="ao-gradient-primary hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white shadow-[0_6px_16px_-6px_rgb(70_95_255/0.55)] sm:inline-flex"><Archive className="h-5 w-5" /></span>
                        Backup & Restore FreeRADIUS
                    </h1>
                    <p className="text-sm text-muted-foreground mt-1">
                        Arsip config FreeRADIUS di VPS ini, untuk dipulihkan atau dipindah ke VPS lain. Hanya Super Admin yang bisa membuat, mengunduh dan me-restore.
                    </p>
                </div>
                <button
                    onClick={handleBackup}
                    disabled={running}
                    className="flex items-center gap-2 px-4 py-2 ao-gradient-primary text-white rounded-xl hover:brightness-110 transition-colors disabled:opacity-50 disabled:cursor-not-allowed font-medium whitespace-nowrap truncate overflow-hidden"
                >
                    {running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                    {running ? 'Membuat backup...' : 'Buat Backup'}
                </button>
            </div>

            {/* Info Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-card rounded-xl border border-border p-4 flex items-center gap-3">
                    <div className="p-2 bg-blue-500/10 rounded-lg"><Terminal className="w-5 h-5 text-blue-500" /></div>
                    <div>
                        <p className="text-xs text-muted-foreground">Sumber</p>
                        <p className="text-xs font-mono font-medium text-foreground">/etc/freeradius/3.0/</p>
                    </div>
                </div>
                <div className="bg-card rounded-xl border border-border p-4 flex items-center gap-3">
                    <div className="p-2 bg-primary/10 rounded-lg"><HardDrive className="w-5 h-5 text-primary" /></div>
                    <div>
                        <p className="text-xs text-muted-foreground">Disimpan di</p>
                        <p className="text-xs font-mono font-medium text-foreground break-all">/var/data/salfanet/backups/freeradius/</p>
                    </div>
                </div>
                <div className="bg-card rounded-xl border border-border p-4 flex items-center gap-3">
                    <div className="p-2 bg-amber-500/10 rounded-lg"><Clock className="w-5 h-5 text-amber-500" /></div>
                    <div>
                        <p className="text-xs text-muted-foreground">Total backup</p>
                        <p className="text-sm font-bold text-foreground">{backups.length} file</p>
                    </div>
                </div>
            </div>

            {/* Backup List */}
            <div className="ao-card overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/20 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <Archive className="w-4 h-4 text-primary" />
                        Daftar Backup ({backups.length})
                    </h2>
                    <button onClick={fetchData} className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors" title="Perbarui Data">
                        <RefreshCw className="w-3.5 h-3.5" />
                    </button>
                </div>

                {backups.length === 0 ? (
                    <div className="p-4 sm:p-8 text-center text-muted-foreground text-sm">
                        Belum ada backup. Klik &quot;Buat Backup&quot; untuk memulai.
                    </div>
                ) : (
                    <div className="divide-y divide-border">
                        {backups.map(b => (
                            <div key={b.name} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 px-4 py-3 hover:bg-muted/30 transition-colors">
                                <div className="flex items-center gap-3 min-w-0">
                                    <Archive className="w-4 h-4 text-primary flex-shrink-0" />
                                    <div className="min-w-0">
                                        <p className="text-sm font-mono text-foreground truncate">{b.name}</p>
                                        <p className="text-xs text-muted-foreground">{formatDate(b.createdAt)} · {formatBytes(b.size)}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 flex-shrink-0 ml-7 sm:ml-0">
                                    <button
                                        onClick={() => handleDownload(b.name)}
                                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-500/10 text-blue-500 hover:bg-blue-500/20 rounded-lg transition-colors"
                                    >
                                        <Download className="w-3.5 h-3.5" />
                                        Download
                                    </button>
                                    <button
                                        onClick={() => handleRestore(b.name)}
                                        disabled={restoring === b.name}
                                        className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-amber-500/10 text-amber-500 hover:bg-amber-500/20 rounded-lg transition-colors disabled:opacity-50"
                                    >
                                        {restoring === b.name
                                            ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                            : <RotateCcw className="w-3.5 h-3.5" />
                                        }
                                        Restore
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Restore Result */}
            {restoreLog && (
                <div className={`bg-card rounded-xl border overflow-hidden ${restoreLog.ok ? 'border-green-500/30' : 'border-red-500/30'}`}>
                    <div className={`px-4 py-3 border-b flex items-center gap-2 ${restoreLog.ok ? 'border-green-500/30 bg-green-500/5' : 'border-red-500/30 bg-red-500/5'}`}>
                        {restoreLog.ok
                            ? <><CheckCircle className="w-4 h-4 text-green-500" /><span className="text-sm font-semibold text-green-600">Restore Berhasil</span></>
                            : <><XCircle className="w-4 h-4 text-red-500" /><span className="text-sm font-semibold text-red-600">Restore Gagal</span></>
                        }
                        <span className="text-xs text-muted-foreground ml-auto font-mono">{restoreLog.file}</span>
                    </div>
                    <pre className="p-4 text-xs font-mono text-foreground bg-background/50 max-h-[200px] overflow-y-auto whitespace-pre-wrap leading-relaxed custom-scrollbar">
                        {restoreLog.log}
                    </pre>
                </div>
            )}

            {/* Restore from other VPS - Upload section */}
            <div className="ao-card overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/20 flex items-center gap-2">
                    <Server className="w-4 h-4 text-primary" />
                    <h2 className="text-sm font-semibold text-foreground">Restore dari VPS lain</h2>
                </div>
                <div className="p-4 space-y-3">
                    <p className="text-xs text-muted-foreground">
                        Upload file backup <span className="font-mono bg-muted px-1 rounded">.tar.gz</span> yang didownload dari instalasi lain, lalu langsung restore ke VPS ini.
                    </p>
                    <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                        <label
                            htmlFor={fileInputId}
                            className="flex-1 flex items-center gap-2 px-3 py-2 border border-dashed border-border rounded-lg cursor-pointer hover:border-primary/50 hover:bg-muted/30 transition-colors"
                        >
                            <Upload className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                            <span className="text-sm text-muted-foreground truncate">
                                {uploadFile ? uploadFile.name : 'Pilih file backup (.tar.gz)…'}
                            </span>
                        </label>
                        <input
                            id={fileInputId}
                            type="file"
                            accept=".tar.gz,application/gzip,application/x-gzip"
                            className="hidden"
                            onChange={e => setUploadFile(e.target.files?.[0] ?? null)}
                            disabled={uploading}
                        />
                        <button
                            onClick={handleUploadRestore}
                            disabled={!uploadFile || uploading}
                            className="flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium bg-amber-500 hover:bg-amber-600 text-white disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex-shrink-0"
                        >
                            {uploading
                                ? <Loader2 className="w-4 h-4 animate-spin" />
                                : <RotateCcw className="w-4 h-4" />
                            }
                            {uploading ? 'Memproses…' : 'Upload & Restore'}
                        </button>
                    </div>
                    {uploadFile && (
                        <p className="text-xs text-muted-foreground">
                            Ukuran: {formatBytes(uploadFile.size)}
                            {uploadFile.size > 10 * 1024 * 1024 && (
                                <span className="ml-2 text-red-500 font-medium">⚠ Melebihi batas 10MB</span>
                            )}
                        </p>
                    )}
                </div>
            </div>

            {/* Backup Log */}
            <div className="ao-card overflow-hidden">
                <div className="px-4 py-3 border-b border-border bg-muted/20 flex items-center justify-between">
                    <h2 className="text-sm font-semibold text-foreground flex items-center gap-2">
                        <Terminal className="w-4 h-4 text-primary" />
                        Log Backup
                    </h2>
                    <div className="flex items-center gap-2">
                        {isDone && (
                            isSuccess
                                ? <span className="flex items-center gap-1 text-xs text-green-500 font-medium"><CheckCircle className="w-3.5 h-3.5" /> Selesai</span>
                                : log ? <span className="flex items-center gap-1 text-xs text-red-500 font-medium"><XCircle className="w-3.5 h-3.5" /> Gagal</span> : null
                        )}
                        <button onClick={fetchData} disabled={running} className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded-lg transition-colors disabled:opacity-50" title="Perbarui Data">
                            <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
                <pre
                    ref={logRef}
                    className="p-4 text-xs font-mono text-foreground bg-background/50 min-h-[120px] max-h-[300px] overflow-y-auto whitespace-pre-wrap leading-relaxed custom-scrollbar"
                >
                    {log || <span className="text-muted-foreground italic">Belum ada log. Klik &quot;Buat Backup&quot; untuk memulai.</span>}
                </pre>
            </div>
        </div>
    );
}
