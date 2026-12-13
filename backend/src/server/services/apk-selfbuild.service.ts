import 'server-only';
import { spawn, execFileSync } from 'child_process';
import { chmodSync, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'fs';
import { totalmem } from 'os';
import { UPLOAD_DIR } from '@/lib/upload-dir';
import { join } from 'path';
import { NextResponse } from 'next/server';
import { prisma } from '@/server/db/client';
import { requirePermission } from '@/server/middleware/api-auth';
import {
  APK_RELEASES, type ApkTarget,
} from '@/server/services/apk-release.service';

/**
 * "Build sendiri": every installation builds the native Flutter apps on its own
 * server, with the API URL fixed to that server's address. Missing tools (JDK,
 * Flutter, Android SDK) are installed under BASE automatically before the build.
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
  const bin = existsSync(join(BASE, 'jdk/bin/java')) ? join(BASE, 'jdk/bin/java') : 'java';
  try {
    const out = execFileSync(bin, ['-version'], { encoding: 'utf-8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 5000 });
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
  swapGb: number;
  /** Notices about disk or memory; each says how much to add. */
  warnings: string[];
  /** True when a build cannot succeed with the resources the server has now. */
  blocked: boolean;
}

// A build needs about this much RAM plus swap, and disk once the toolchain is installed.
const NEED_MEM_GB = 6;
const NEED_DISK_GB = 10;
const NEED_DISK_FIRST_GB = 15;

function swapGb(): number {
  try {
    const m = /SwapTotal:\s+(\d+) kB/.exec(readFileSync('/proc/meminfo', 'utf-8'));
    return m ? Math.round((parseInt(m[1], 10) / 1024 / 1024) * 10) / 10 : 0;
  } catch {
    return 0;
  }
}

export function preflight(): Preflight {
  const flutter = !!flutterBin();
  const sdk = !!androidSdk();
  const java = javaMajor();
  const git = hasCommand('git');
  const disk = freeDiskGb();
  const ram = Math.round((totalmem() / 1024 ** 3) * 10) / 10;
  const swap = swapGb();
  const ready = flutter && sdk && java !== null && java >= 17 && git;
  const warnings: string[] = [];
  let blocked = false;

  const needDisk = ready ? NEED_DISK_GB : NEED_DISK_FIRST_GB;
  if (disk !== null && disk < needDisk) {
    const add = Math.ceil(needDisk - disk) + 5;
    warnings.push(`Disk kosong ${disk} GB, build ${ready ? '' : 'pertama '}butuh minimal ${needDisk} GB. Tambahkan disk sekitar ${add} GB atau bersihkan ruang di server.`);
    if (disk < 5) blocked = true;
  }
  const mem = Math.round((ram + swap) * 10) / 10;
  if (mem < NEED_MEM_GB) {
    const add = Math.ceil(NEED_MEM_GB - mem);
    warnings.push(`RAM ${ram} GB + swap ${swap} GB = ${mem} GB, build butuh sekitar ${NEED_MEM_GB} GB. Tambahkan swap atau RAM sekitar ${add} GB, kalau tidak build bisa dimatikan sistem dan mengganggu layanan lain (FreeRADIUS, billing).`);
    if (mem < 3) blocked = true;
  }
  const avail = availableRamGb();
  if (avail !== null && avail < 1.5) warnings.push(`RAM yang tersedia sekarang hanya ${avail} GB. Tunggu beban server turun sebelum build.`);

  return { ready, flutter, androidSdk: sdk, java17: java !== null && java >= 17, git, freeDiskGb: disk, ramGb: ram, swapGb: swap, warnings, blocked };
}

function availableRamGb(): number | null {
  try {
    const m = /MemAvailable:\s+(\d+) kB/.exec(readFileSync('/proc/meminfo', 'utf-8'));
    return m ? Math.round((parseInt(m[1], 10) / 1024 / 1024) * 10) / 10 : null;
  } catch {
    return null;
  }
}

/** Plain-language cause of a failed build, read from the log. */
export function failureHint(log: string): string | null {
  if (/No space left on device/i.test(log)) return 'Disk server penuh. Tambahkan ruang disk (minimal 10 GB kosong) lalu coba lagi.';
  if (/OutOfMemoryError|Cannot allocate memory|\bKilled\b|exit code 137|daemon disappeared|Gradle build daemon/i.test(log)) return 'Build dimatikan karena RAM habis. Tambahkan swap atau RAM (total minimal 6 GB) lalu coba lagi.';
  if (/storage\.googleapis\.com|Could not resolve|Connection (timed out|reset)|Unable to download/i.test(log)) return 'Unduhan alat build gagal. Cek koneksi server ke internet (storage.googleapis.com, github.com) lalu coba lagi.';
  return null;
}

// ── job (one at a time) ────────────────────────────────────────────────────

export type JobKind = 'build';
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

# Dijalankan sebagai root, tar mencoba memulihkan pemilik berkas (uid/gid dari arsip). Disk data yang di-mount dengan
# pemetaan uid (bind/NFS/container) menolaknya: "Cannot change ownership ... Invalid argument", lalu Flutter gagal
# mengekstrak gradle wrapper. Pembungkus ini membuat semua tar (termasuk yang dipanggil Flutter) memakai --no-same-owner.
REAL_TAR="$(PATH=/usr/local/bin:/usr/bin:/bin command -v tar || true)"
if [ -n "$REAL_TAR" ] && "$REAL_TAR" --help 2>&1 | grep -q -- '--no-same-owner'; then
  mkdir -p "$BASE/bin"
  { echo '#!/bin/sh'; echo 'exec '"$REAL_TAR"' --no-same-owner "$@"'; } > "$BASE/bin/tar"
  chmod 755 "$BASE/bin/tar"
  export PATH="$BASE/bin:$PATH"
fi

ensure_tools() {
  mkdir -p "$BASE"
  if ! command -v git >/dev/null 2>&1 || ! command -v unzip >/dev/null 2>&1 || ! command -v curl >/dev/null 2>&1; then
    if [ "$(id -u)" = 0 ] && command -v apt-get >/dev/null 2>&1; then
      log "Memasang git, curl, unzip"; apt-get update -qq && apt-get install -y -qq git curl unzip xz-utils zip || return 1
    else
      log "git/curl/unzip belum ada dan tidak bisa dipasang otomatis (butuh root + apt)"; return 1
    fi
  fi
  if [ -x "$BASE/jdk/bin/java" ]; then
    export JAVA_HOME="$BASE/jdk"; export PATH="$JAVA_HOME/bin:$PATH"
  elif ! command -v java >/dev/null 2>&1 || ! java -version 2>&1 | grep -q 'version "\(17\|2[0-9]\)'; then
    ARCH=x64; [ "$(uname -m)" = aarch64 ] && ARCH=aarch64
    log "Mengunduh JDK 17 (Temurin) ke $BASE/jdk"
    mkdir -p "$BASE/jdk" && curl -fsSL -o "$BASE/jdk.tar.gz" "https://api.adoptium.net/v3/binary/latest/17/ga/linux/$ARCH/jdk/hotspot/normal/eclipse" \
      && tar -xzf "$BASE/jdk.tar.gz" -C "$BASE/jdk" --strip-components=1 && rm -f "$BASE/jdk.tar.gz" || { rm -rf "$BASE/jdk" "$BASE/jdk.tar.gz"; return 1; }
    export JAVA_HOME="$BASE/jdk"; export PATH="$JAVA_HOME/bin:$PATH"
  fi
  if [ ! -x "$BASE/flutter/bin/flutter" ] && ! command -v flutter >/dev/null 2>&1 && [ ! -x /opt/flutter/bin/flutter ]; then
    log "Mengunduh Flutter $FLUTTER_VERSION"
    git clone --depth 1 -b "$FLUTTER_VERSION" https://github.com/flutter/flutter.git "$BASE/flutter" || return 1
  fi
  if [ -z "@{ANDROID_HOME_OVERRIDE:-}" ] && [ ! -x "$BASE/android-sdk/cmdline-tools/latest/bin/sdkmanager" ]; then
    log "Mengunduh Android command-line tools"
    mkdir -p "$BASE/android-sdk/cmdline-tools"
    curl -fsSL -o "$BASE/cmdtools.zip" https://dl.google.com/android/repository/commandlinetools-linux-11076708_latest.zip || return 1
    unzip -q -o "$BASE/cmdtools.zip" -d "$BASE/android-sdk/cmdline-tools" && mv "$BASE/android-sdk/cmdline-tools/cmdline-tools" "$BASE/android-sdk/cmdline-tools/latest" && rm -f "$BASE/cmdtools.zip" || return 1
    export ANDROID_HOME="$BASE/android-sdk"
    yes | "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" --licenses >/dev/null 2>&1
    "$ANDROID_HOME/cmdline-tools/latest/bin/sdkmanager" "platform-tools" || return 1
  fi
}

log "Memeriksa alat build"
ensure_tools || { log "Penyiapan alat build gagal"; exit 1; }

FLUTTER="$BASE/flutter/bin/flutter"; [ -x "$FLUTTER" ] || FLUTTER="$(command -v flutter || echo /opt/flutter/bin/flutter)"
export ANDROID_HOME="@{ANDROID_HOME_OVERRIDE:-$BASE/android-sdk}"
"$FLUTTER" config --android-sdk "$ANDROID_HOME" --no-analytics >/dev/null 2>&1
export GRADLE_USER_HOME="$BASE/gradle-home"
export PUB_CACHE="$BASE/pub-cache"
APP="mobile/@{ROLE}_app"

log "Mengambil kode sumber dari github.com/$REPO"
if [ -d "$SRC/.git" ]; then
  git -C "$SRC" fetch --depth 1 origin "$REF" && git -C "$SRC" reset --hard FETCH_HEAD || exit 1
else
  rm -rf "$SRC"; git clone --depth 1 -b "$REF" "https://github.com/$REPO.git" "$SRC" || exit 1
fi
cd "$SRC/$APP" || { log "Folder $APP tidak ada di repo"; exit 1; }

if [ -n "$APP_LABEL" ]; then
  log "Nama aplikasi: $APP_LABEL"
  # Only the app's launcher name; the admin app's second label ("Kasir QRIS Salfanet") does not match.
  sed -i "s|android:label=\"Salfanet [A-Za-z]*\"|android:label=\"$APP_LABEL\"|" android/app/src/main/AndroidManifest.xml
  grep -q "android:label=\"$APP_LABEL\"" android/app/src/main/AndroidManifest.xml || { log "Nama aplikasi gagal diterapkan"; exit 1; }
fi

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

# Flutter downloads its Android artifacts (gradle wrapper, ...) on first use. A cut-off download leaves a
# broken .tgz that makes "tar -xzf" fail on every later build, so retry and clear the bad files in between.
CACHE="$(dirname "$FLUTTER")/cache"
fetch_ok=0
for attempt in 1 2 3; do
  log "Mengunduh artefak Android Flutter (percobaan $attempt/3)"
  if "$FLUTTER" precache --android --no-ios --no-web --no-linux --no-macos --no-windows --no-fuchsia; then fetch_ok=1; break; fi
  log "Unduhan artefak gagal, membersihkan file yang rusak"
  rm -rf "$CACHE/downloads" "$CACHE/artifacts/gradle_wrapper" "$CACHE"/*.stamp
  sleep 5
done
[ "$fetch_ok" = 1 ] || { log "Artefak Android Flutter tidak bisa diunduh. Cek koneksi server ke storage.googleapis.com dan sisa disk (df -h)."; exit 1; }

log "flutter pub get"; "$FLUTTER" pub get || exit 1
if [ -n "$ICON_DIR" ]; then
  log "Ikon aplikasi dari logo perusahaan"
  cp "$ICON_DIR/icon.png" "$ICON_DIR/icon_foreground.png" assets/icon/ && "$FLUTTER" pub run flutter_launcher_icons || { log "Pembuatan ikon gagal"; exit 1; }
fi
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
    env: { NODE_ENV: 'production', PATH: process.env.PATH ?? '/usr/local/bin:/usr/bin:/bin', HOME: process.env.HOME ?? '/root', SELFBUILD_BASE: BASE, FLUTTER_VERSION, ...env },
  });
  child.unref();
  writeFileSync(JOB, JSON.stringify({ ...job, pid: child.pid }));
  return job;
}

/** Start building one app on this server; the API URL is always this server's own. */
export async function startServerBuild(role: string, appName?: string, useLogo = false): Promise<{ ok: true; job: JobState } | { ok: false; error: string }> {
  if (!(SELFBUILD_ROLES as string[]).includes(role)) return { ok: false, error: 'Aplikasi tidak dikenal.' };
  const running = readJob();
  if (running?.status === 'running') return { ok: false, error: 'Masih ada proses yang berjalan. Tunggu sampai selesai.' };
  const pre = preflight();
  if (pre.blocked) return { ok: false, error: pre.warnings.join(' ') };
  // Launcher name: letters, digits, spaces and . _ - only, so it is safe in the manifest and the shell.
  const label = (appName ?? '').trim();
  if (label && !/^[\p{L}\p{N} ._-]{1,30}$/u.test(label)) return { ok: false, error: 'Nama aplikasi hanya boleh huruf, angka, spasi, titik, strip, dan garis bawah (maks 30 karakter).' };
  let iconDir = '';
  if (useLogo) {
    const made = await prepareCompanyIcon();
    if (!made.ok) return { ok: false, error: made.error };
    iconDir = made.dir;
  }
  const url = await lockedApiUrl();
  if (!url) return { ok: false, error: 'URL server belum terdeteksi. Isi Base URL di Pengaturan Perusahaan atau NEXTAUTH_URL.' };
  return {
    ok: true,
    job: startJob('build', {
      ROLE: role, API_URL: url, REPO: DEFAULT_REPO, REF: 'master', APP_LABEL: label, ICON_DIR: iconDir,
      ...(process.env.ANDROID_HOME && !existsSync(join(BASE, 'android-sdk')) ? { ANDROID_HOME_OVERRIDE: process.env.ANDROID_HOME } : {}),
    }, { role: role as ApkTarget, url }),
  };
}

/**
 * Launcher icons from the company logo set in Company Settings: a full icon on white and a
 * transparent foreground that stays inside the adaptive-icon safe zone. The build script copies
 * them over the app's assets/icon before flutter_launcher_icons runs.
 */
async function prepareCompanyIcon(): Promise<{ ok: true; dir: string } | { ok: false; error: string }> {
  const company = await prisma.company.findFirst({ select: { logo: true } });
  const logo = company?.logo?.trim();
  if (!logo) return { ok: false, error: 'Logo perusahaan belum diisi. Unggah logo di Pengaturan Perusahaan atau matikan pilihan logo.' };
  let input: Buffer | null = null;
  try {
    if (logo.startsWith('/api/uploads/')) {
      const rel = logo.slice('/api/uploads/'.length).split('?')[0];
      const full = join(UPLOAD_DIR, rel);
      if (full.startsWith(UPLOAD_DIR) && existsSync(full)) input = readFileSync(full);
    } else if (/^https?:\/\//.test(logo)) {
      const res = await fetch(logo, { signal: AbortSignal.timeout(10000) });
      if (res.ok) input = Buffer.from(await res.arrayBuffer());
    }
  } catch {
    input = null;
  }
  if (!input) return { ok: false, error: 'File logo perusahaan tidak bisa dibaca. Unggah ulang logo di Pengaturan Perusahaan.' };
  try {
    const sharp = (await import('sharp')).default;
    const dir = join(BASE, 'icon');
    mkdirSync(dir, { recursive: true });
    const fit = async (px: number) => sharp(input!).resize(px, px, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
    const SIZE = 1024;
    const full = await fit(Math.round(SIZE * 0.8));
    await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: { r: 255, g: 255, b: 255, alpha: 1 } } }).composite([{ input: full, gravity: 'center' }]).png().toFile(join(dir, 'icon.png'));
    const fg = await fit(Math.round(SIZE * 0.6));
    await sharp({ create: { width: SIZE, height: SIZE, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([{ input: fg, gravity: 'center' }]).png().toFile(join(dir, 'icon_foreground.png'));
    return { ok: true, dir };
  } catch {
    return { ok: false, error: 'Logo perusahaan tidak bisa diubah jadi ikon. Gunakan logo berformat PNG, JPG, atau WEBP.' };
  }
}

export async function selfBuildState() {
  const job = readJob();
  const log = logTail();
  let hint: string | null = null;
  if (job?.status === 'failed') {
    try {
      hint = failureHint(readFileSync(LOG, 'utf-8').slice(-20000));
    } catch {
      // no log to read
    }
  }
  return {
    lockedUrl: await lockedApiUrl(),
    flutterVersion: FLUTTER_VERSION,
    server: { preflight: preflight(), job, log, hint, built: builtApks() },
  };
}
