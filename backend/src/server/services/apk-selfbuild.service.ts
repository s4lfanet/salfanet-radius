import 'server-only';
import { spawn, execFileSync } from 'child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'fs';
import { totalmem } from 'os';
import { join } from 'path';
import { NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import { decryptSecret, encryptSecret } from '@/server/services/ai/crypto';
import {
  APK_RELEASES, githubRepo, isValidRepo, readSelfBuildConfig, writeSelfBuildConfig, type ApkTarget,
} from '@/server/services/apk-release.service';

/**
 * "Build sendiri": every installation can build the native Flutter apps itself,
 * with the API URL fixed to this server's own address.
 *  - on this server (Flutter + Android SDK installed under BASE), or
 *  - in the owner's own GitHub fork, through the unchanged "Build Native APKs"
 *    workflow, which already takes the API URL as its server_url input.
 * The API URL is never taken from the client: lockedApiUrl() is the only source.
 */

const BASE = process.env.SALFANET_SELFBUILD_DIR || '/var/data/salfanet/selfbuild';
const SRC = join(BASE, 'src');
const OUT = join(BASE, 'out');
const LOG = join(BASE, 'job.log');
const JOB = join(BASE, 'job.json');
const EXIT = join(BASE, 'job.exit');
const SCRIPT = join(BASE, 'build.sh');
const FLUTTER_VERSION = '3.47.9';
const DEFAULT_REPO = 's4lfanet/salfanet-radius';
const ABIS = ['arm64-v8a', 'armeabi-v7a', 'x86_64'] as const;

export const SELFBUILD_ROLES = Object.keys(APK_RELEASES) as ApkTarget[];

export async function superAdminGuard(): Promise<NextResponse | null> {
  const auth = await requirePermission('settings.edit');
  if (!auth.authorized) return auth.response;
  if (auth.session.user.role !== 'SUPER_ADMIN') {
    return NextResponse.json({ success: false, error: 'Hanya Super Admin yang bisa build APK sendiri.' }, { status: 403 });
  }
  return null;
}

/** This installation's own address: the one URL every self-built app is locked to. */
export async function lockedApiUrl(): Promise<string> {
  let url = (process.env.NEXTAUTH_URL || process.env.APP_URL || '').replace(/\/$/, '');
  try {
    const company = await prisma.company.findFirst({ select: { baseUrl: true } });
    if (company?.baseUrl) url = company.baseUrl.replace(/\/$/, '');
  } catch {
    // keep the environment value
  }
  return /^https?:\/\/[^\s'"`$\\]+$/.test(url) ? url : '';
}

// ── tools on this server ───────────────────────────────────────────────────

function firstExisting(paths: (string | undefined)[]): string | undefined {
  return paths.find((p): p is string => !!p && existsSync(p));
}

function flutterBin(): string | undefined {
  return firstExisting([join(BASE, 'flutter/bin/flutter'), process.env.FLUTTER_ROOT && join(process.env.FLUTTER_ROOT, 'bin/flutter'), '/opt/flutter/bin/flutter']);
}

function androidSdk(): string | undefined {
  return firstExisting([join(BASE, 'android-sdk'), process.env.ANDROID_HOME, '/opt/android']);
}

function javaMajor(): number | null {
  try {
    const out = execFileSync('java', ['-version'], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 5000 });
    return parseInt(/version "(\d+)/.exec(out)?.[1] ?? '', 10) || null;
  } catch (e) {
    const err = (e as { stderr?: Buffer | string }).stderr?.toString() ?? '';
    return parseInt(/version "(\d+)/.exec(err)?.[1] ?? '', 10) || null;
  }
}

function freeDiskGb(): number | null {
  try {
    mkdirSync(BASE, { recursive: true });
    const out = execFileSync('df', ['-Pk', BASE], { encoding: 'utf-8', timeout: 5000 }).trim().split('\n').pop() ?? '';
    const kb = parseInt(out.split(/\s+/)[3] ?? '', 10);
    return Number.isFinite(kb) ? Math.round((kb / 1024 / 1024) * 10) / 10 : null;
  } catch {
    return null;
  }
}

function hasCommand(cmd: string): boolean {
  try {
    execFileSync('which', [cmd], { stdio: 'ignore', timeout: 3000 });
    return true;
  } catch {
    return false;
  }
}

export interface Preflight {
  ready: boolean;
  flutter: boolean;
  androidSdk: boolean;
  java17: boolean;
  git: boolean;
  freeDiskGb: number | null;
  ramGb: number;
  warnings: string[];
}

export function preflight(): Preflight {
  const flutter = !!flutterBin();
  const sdk = !!androidSdk();
  const java = javaMajor();
  const git = hasCommand('git');
  const disk = freeDiskGb();
  const ram = Math.round((totalmem() / 1024 ** 3) * 10) / 10;
  const warnings: string[] = [];
  if (disk !== null && disk < 10) warnings.push(`Ruang disk kosong ${disk} GB; build butuh sekitar 10 GB.`);
  if (ram < 3.5) warnings.push(`RAM ${ram} GB; build bisa gagal atau mengganggu layanan lain (FreeRADIUS, billing). Tambahkan swap atau build via GitHub.`);
  return { ready: flutter && sdk && java !== null && java >= 17 && git, flutter, androidSdk: sdk, java17: java !== null && java >= 17, git, freeDiskGb: disk, ramGb: ram, warnings };
}

// ── job (one at a time) ────────────────────────────────────────────────────

export type JobKind = 'prepare' | 'build';
export interface JobState {
  kind: JobKind;
  role?: ApkTarget;
  url?: string;
  startedAt: string;
  status: 'running' | 'done' | 'failed';
  finishedAt?: string;
}

function readJob(): JobState | null {
  try {
    const job = JSON.parse(readFileSync(JOB, 'utf-8')) as JobState & { pid?: number };
    if (job.status !== 'running') return job;
    if (existsSync(EXIT)) {
      const code = parseInt(readFileSync(EXIT, 'utf-8').trim(), 10);
      const finished: JobState = { ...job, status: code === 0 ? 'done' : 'failed', finishedAt: statSync(EXIT).mtime.toISOString() };
      writeFileSync(JOB, JSON.stringify(finished));
      return finished;
    }
    try {
      process.kill(job.pid ?? 0, 0);
    } catch {
      // The process is gone without an exit code (server restart, kill): treat as failed.
      const failed: JobState = { ...job, status: 'failed', finishedAt: new Date().toISOString() };
      writeFileSync(JOB, JSON.stringify(failed));
      return failed;
    }
    return job;
  } catch {
    return null;
  }
}

function logTail(lines = 25): string {
  try {
    return readFileSync(LOG, 'utf-8').split(/\r?\n/).filter((l) => l.trim()).slice(-lines).join('\n').slice(-3000);
  } catch {
    return '';
  }
}

export interface BuiltApk {
  role: ApkTarget;
  version?: string;
  builtAt: string;
  files: { abi: string; size: number }[];
  apiUrl?: string;
}

function builtApks(): BuiltApk[] {
  const list: BuiltApk[] = [];
  for (const role of SELFBUILD_ROLES) {
    const dir = join(OUT, role);
    if (!existsSync(dir)) continue;
    const files = ABIS.filter((abi) => existsSync(join(dir, `${abi}.apk`))).map((abi) => ({ abi, size: statSync(join(dir, `${abi}.apk`)).size }));
    if (!files.length) continue;
    let meta: { version?: string; apiUrl?: string } = {};
    try {
      meta = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf-8'));
    } catch {
      // no metadata is fine
    }
    list.push({ role, version: meta.version, apiUrl: meta.apiUrl, builtAt: statSync(join(dir, `${files[0].abi}.apk`)).mtime.toISOString(), files });
  }
  return list;
}

export function builtApkPath(role: string, abi: string): string | null {
  if (!(SELFBUILD_ROLES as string[]).includes(role) || !(ABIS as readonly string[]).includes(abi)) return null;
  const path = join(OUT, role, `${abi}.apk`);
  return existsSync(path) ? path : null;
}

// "@{" stands for shell "${" so the template literal does not interpolate it.
const BUILD_SCRIPT = String.raw`#!/usr/bin/env bash
# Written by Salfanet Radius (Download APK > Build sendiri). Do not edit: it is rewritten on every run.
set -u
BASE="$SELFBUILD_BASE"
SRC="$BASE/src"
log() { echo "[$(date +%H:%M:%S)] $*"; }

if [ "$JOB_KIND" = prepare ]; then
  log "Menyiapkan alat build di $BASE"
  mkdir -p "$BASE"
  if ! command -v java >/dev/null 2>&1 || ! java -version 2>&1 | grep -q 'version "\(17\|2[0-9]\)'; then
    if [ "$(id -u)" = 0 ] && command -v apt-get >/dev/null 2>&1; then
      log "Memasang JDK 17"; apt-get update -qq && apt-get install -y -qq openjdk-17-jdk-headless unzip git curl xz-utils zip || exit 1
    else
      log "JDK 17 belum ada dan tidak bisa dipasang otomatis (butuh root + apt). Pasang manual: openjdk-17-jdk-headless"; exit 1
    fi
  fi
  if [ ! -x "$BASE/flutter/bin/flutter" ]; then
    log "Mengunduh Flutter $FLUTTER_VERSION"
    git clone --depth 1 -b "$FLUTTER_VERSION" https://github.com/flutter/flutter.git "$BASE/flutter" || exit 1
  fi
  if [ ! -x "$BASE/android-sdk/cmdline-tools/latest/bin/sdkmanager" ]; then
    log "Mengunduh Android command-line tools"
    mkdir -p "$BASE/android-sdk/cmdline-tools" && cd "$BASE" || exit 1
    curl -fsSL -o cmdtools.zip https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip || exit 1
    unzip -q -o cmdtools.zip -d "$BASE/android-sdk/cmdline-tools" && mv "$BASE/android-sdk/cmdline-tools/cmdline-tools" "$BASE/android-sdk/cmdline-tools/latest" && rm -f cmdtools.zip || exit 1
  fi
  export ANDROID_HOME="$BASE/android-sdk"
  yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses >/dev/null 2>&1
  "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" "platform-tools" || exit 1
  "$BASE/flutter/bin/flutter" config --android-sdk "$ANDROID_HOME" --no-analytics >/dev/null 2>&1
  log "Alat build siap"
  exit 0
fi

FLUTTER="$BASE/flutter/bin/flutter"; [ -x "$FLUTTER" ] || FLUTTER="$(command -v flutter || echo /opt/flutter/bin/flutter)"
export ANDROID_HOME="@{ANDROID_HOME_OVERRIDE:-$BASE/android-sdk}"
export GRADLE_USER_HOME="$BASE/gradle-home"
export PUB_CACHE="$BASE/pub-cache"
APP="mobile/@{ROLE}_app"

GIT_AUTH=()
if [ -n "@{GIT_TOKEN:-}" ]; then
  GIT_AUTH=(-c "http.extraHeader=Authorization: Basic $(printf 'x-access-token:%s' "$GIT_TOKEN" | base64 -w0)")
fi
log "Mengambil kode sumber dari github.com/$REPO"
if [ -d "$SRC/.git" ]; then
  git "@{GIT_AUTH[@]}" -C "$SRC" fetch --depth 1 origin "$REF" && git -C "$SRC" reset --hard FETCH_HEAD || exit 1
else
  rm -rf "$SRC"; git "@{GIT_AUTH[@]}" clone --depth 1 -b "$REF" "https://github.com/$REPO.git" "$SRC" || exit 1
fi
cd "$SRC/$APP" || { log "Folder $APP tidak ada di repo"; exit 1; }

if [ ! -f "$BASE/release.keystore" ]; then
  log "Membuat keystore baru (simpan cadangannya: $BASE/release.keystore dan keystore.env)"
  PASS="$(head -c 24 /dev/urandom | base64 | tr -dc 'A-Za-z0-9' | head -c 24)"
  keytool -genkeypair -v -keystore "$BASE/release.keystore" -storepass "$PASS" -keypass "$PASS" -alias salfanet -keyalg RSA -keysize 2048 -validity 36500 -dname "CN=Salfanet Self Build" >/dev/null 2>&1 || exit 1
  printf 'storePassword=%s\nkeyPassword=%s\nkeyAlias=salfanet\n' "$PASS" "$PASS" > "$BASE/keystore.env"
  chmod 600 "$BASE/keystore.env" "$BASE/release.keystore"
fi
# shellcheck disable=SC1091
. "$BASE/keystore.env"
printf 'storeFile=%s\nstorePassword=%s\nkeyAlias=%s\nkeyPassword=%s\n' "$BASE/release.keystore" "$storePassword" "$keyAlias" "$keyPassword" > android/key.properties

log "flutter pub get"; "$FLUTTER" pub get || exit 1
log "flutter build apk (API $API_URL)"
"$FLUTTER" build apk --release --split-per-abi --android-skip-build-dependency-validation --dart-define=API_BASE_URL="$API_URL" || exit 1

OUTDIR="$BASE/out/$ROLE"; rm -rf "$OUTDIR"; mkdir -p "$OUTDIR"
for abi in arm64-v8a armeabi-v7a x86_64; do
  f="build/app/outputs/flutter-apk/app-$abi-release.apk"; [ -f "$f" ] && cp "$f" "$OUTDIR/$abi.apk"
done
VERSION="$(grep -m1 '^version:' pubspec.yaml | sed 's/^version: *//' | tr -d '[:space:]')"
printf '{"version":"%s","apiUrl":"%s"}' "$VERSION" "$API_URL" > "$OUTDIR/meta.json"
rm -f android/key.properties
log "Selesai: $ROLE $VERSION"
`.replace(/@\{/g, '${');

function startJob(kind: JobKind, env: Record<string, string>, extra: Partial<JobState>): JobState {
  mkdirSync(BASE, { recursive: true });
  writeFileSync(SCRIPT, BUILD_SCRIPT, { mode: 0o700 });
  chmodSync(SCRIPT, 0o700);
  rmSync(EXIT, { force: true });
  writeFileSync(LOG, '');
  const job: JobState = { kind, startedAt: new Date().toISOString(), status: 'running', ...extra };
  const child = spawn('bash', ['-c', `nice -n 15 bash "${SCRIPT}" >> "${LOG}" 2>&1; echo $? > "${EXIT}"`], {
    detached: true,
    stdio: 'ignore',
    env: { NODE_ENV: 'production', PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin', HOME: process.env.HOME ?? '/root', SELFBUILD_BASE: BASE, FLUTTER_VERSION, JOB_KIND: kind, ...env },
  });
  child.unref();
  writeFileSync(JOB, JSON.stringify({ ...job, pid: child.pid }));
  return job;
}

/** Start installing Flutter and the Android SDK under BASE. */
export function startPrepare(): { ok: true; job: JobState } | { ok: false; error: string } {
  const running = readJob();
  if (running?.status === 'running') return { ok: false, error: 'Masih ada proses yang berjalan.' };
  return { ok: true, job: startJob('prepare', {}, {}) };
}

/** Start building one app on this server; the API URL is always this server's own. */
export async function startServerBuild(role: string): Promise<{ ok: true; job: JobState } | { ok: false; error: string }> {
  if (!(SELFBUILD_ROLES as string[]).includes(role)) return { ok: false, error: 'Aplikasi tidak dikenal.' };
  const running = readJob();
  if (running?.status === 'running') return { ok: false, error: 'Masih ada proses yang berjalan. Tunggu sampai selesai.' };
  const url = await lockedApiUrl();
  if (!url) return { ok: false, error: 'URL server belum terdeteksi. Isi Base URL di Pengaturan Perusahaan atau NEXTAUTH_URL.' };
  if (!preflight().ready) return { ok: false, error: 'Alat build belum lengkap. Jalankan "Siapkan alat build" dulu.' };
  const config = readSelfBuildConfig();
  const repo = config.repo || githubRepo() || DEFAULT_REPO;
  const token = config.tokenEnc ? decryptSecret(config.tokenEnc) : '';
  return {
    ok: true,
    job: startJob('build', {
      ROLE: role, API_URL: url, REPO: repo, REF: 'master', GIT_TOKEN: token,
      ...(process.env.ANDROID_HOME && !existsSync(join(BASE, 'android-sdk')) ? { ANDROID_HOME_OVERRIDE: process.env.ANDROID_HOME } : {}),
    }, { role: role as ApkTarget, url }),
  };
}

export async function selfBuildState() {
  const config = readSelfBuildConfig();
  return {
    lockedUrl: await lockedApiUrl(),
    defaultRepo: DEFAULT_REPO,
    repo: config.repo ?? '',
    hasToken: !!config.tokenEnc,
    flutterVersion: FLUTTER_VERSION,
    server: { preflight: preflight(), job: readJob(), log: logTail(), built: builtApks() },
  };
}

export function saveConfig(input: { repo?: string; token?: string; clear?: boolean }): string | null {
  if (input.clear) {
    writeSelfBuildConfig({});
    return null;
  }
  const current = readSelfBuildConfig();
  const repo = (input.repo ?? current.repo ?? '').trim();
  if (repo && !isValidRepo(repo)) return 'Repo harus berformat pemilik/nama, misalnya budi/salfanet-radius.';
  const token = input.token?.trim();
  if (token && !/^[A-Za-z0-9_]{20,255}$/.test(token)) return 'Token GitHub tidak valid.';
  writeSelfBuildConfig({ repo: repo || undefined, tokenEnc: token ? encryptSecret(token) : current.tokenEnc });
  return null;
}

// ── GitHub fork ────────────────────────────────────────────────────────────

const WORKFLOW_FILE = 'build-apk.yml';

async function gh(path: string, init?: RequestInit): Promise<Response> {
  const token = decryptSecret(readSelfBuildConfig().tokenEnc);
  return fetch(`https://api.github.com${path}`, {
    ...init,
    cache: 'no-store',
    signal: AbortSignal.timeout(10_000),
    headers: {
      Accept: 'application/vnd.github+json',
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'salfanet-radius',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
    },
  });
}

export interface ForkRun {
  id: number;
  status: string;
  conclusion: string | null;
  url: string;
  createdAt: string;
  updatedAt: string;
}

function forkRepoOrError(): { repo: string } | { error: string } {
  const { repo, tokenEnc } = readSelfBuildConfig();
  if (!repo) return { error: 'Isi repo fork GitHub dulu.' };
  if (!tokenEnc) return { error: 'Isi token GitHub dulu (izin Actions + Contents: write).' };
  return { repo };
}

export async function forkStatus(): Promise<{ ok: true; run: ForkRun | null; defaultBranch: string } | { ok: false; error: string }> {
  const target = forkRepoOrError();
  if ('error' in target) return { ok: false, error: target.error };
  try {
    const repoRes = await gh(`/repos/${target.repo}`);
    if (repoRes.status === 404 || repoRes.status === 401) return { ok: false, error: 'Repo tidak ditemukan atau token tidak punya akses.' };
    if (!repoRes.ok) return { ok: false, error: `GitHub menjawab ${repoRes.status}.` };
    const defaultBranch = ((await repoRes.json()) as { default_branch?: string }).default_branch || 'master';
    const runsRes = await gh(`/repos/${target.repo}/actions/workflows/${WORKFLOW_FILE}/runs?event=workflow_dispatch&per_page=1`);
    if (runsRes.status === 404) return { ok: false, error: `Workflow ${WORKFLOW_FILE} belum ada di fork. Sinkronkan fork dengan repo asli dan aktifkan tab Actions.` };
    if (!runsRes.ok) return { ok: false, error: `GitHub menjawab ${runsRes.status}.` };
    const runs = ((await runsRes.json()) as { workflow_runs?: { id: number; status: string; conclusion: string | null; html_url: string; created_at: string; updated_at: string }[] }).workflow_runs ?? [];
    const r = runs[0];
    return { ok: true, defaultBranch, run: r ? { id: r.id, status: r.status, conclusion: r.conclusion, url: r.html_url, createdAt: r.created_at, updatedAt: r.updated_at } : null };
  } catch {
    return { ok: false, error: 'GitHub tidak bisa dihubungi dari server ini.' };
  }
}

/** Run the fork's unchanged "Build Native APKs" workflow, with this server's URL as server_url. */
export async function forkDispatch(): Promise<{ ok: true } | { ok: false; error: string }> {
  const target = forkRepoOrError();
  if ('error' in target) return { ok: false, error: target.error };
  const url = await lockedApiUrl();
  if (!url) return { ok: false, error: 'URL server belum terdeteksi. Isi Base URL di Pengaturan Perusahaan atau NEXTAUTH_URL.' };
  const status = await forkStatus();
  if (!status.ok) return status;
  if (status.run && status.run.status !== 'completed') return { ok: false, error: 'Build di GitHub fork masih berjalan.' };
  try {
    const res = await gh(`/repos/${target.repo}/actions/workflows/${WORKFLOW_FILE}/dispatches`, {
      method: 'POST',
      body: JSON.stringify({ ref: status.defaultBranch, inputs: { server_url: url, release: 'true' } }),
    });
    if (res.status === 204) return { ok: true };
    if (res.status === 403 || res.status === 401) return { ok: false, error: 'Token ditolak. Beri izin Actions: write dan Contents: write.' };
    if (res.status === 404) return { ok: false, error: 'Workflow tidak ditemukan. Aktifkan tab Actions di fork dan pastikan fork berisi workflow terbaru.' };
    if (res.status === 422) return { ok: false, error: 'GitHub menolak permintaan (workflow di fork belum mendukung server_url). Sinkronkan fork dengan repo asli.' };
    return { ok: false, error: `GitHub menjawab ${res.status}.` };
  } catch {
    return { ok: false, error: 'GitHub tidak bisa dihubungi dari server ini.' };
  }
}
