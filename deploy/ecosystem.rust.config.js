/**
 * PM2 definition of the optional Rust backend (docs/rust-migration/26).
 *
 * Kept OUT of ecosystem.config.js on purpose: the installed root copy of that file is not refreshed by the web update,
 * and every install and deploy.sh starts every app in it, which would start a process that has no binary on installs
 * where the Rust backend is off. This file is only used by deploy/update-lib.sh, and only when RUST_BACKEND_ENABLED is
 * true:
 *
 *   APP_DIR=/var/www/salfanet-radius pm2 start deploy/ecosystem.rust.config.js --only salfanet-rust
 *
 * Listens on 127.0.0.1 (default port 3002, RUST_BACKEND_PORT). Nginx does not point at it: no traffic is moved here.
 */
const APP_DIR = process.env.APP_DIR || '/var/www/salfanet-radius';

module.exports = {
  apps: [
    {
      name: 'salfanet-rust',
      script: 'deploy/rust-run.sh',
      interpreter: 'bash',
      cwd: APP_DIR,
      instances: 1,
      exec_mode: 'fork',
      watch: false,
      max_memory_restart: '300M',
      env: {
        APP_DIR,
        TZ: 'Asia/Jakarta',
      },
      error_file: './logs/rust-error.log',
      out_file: './logs/rust-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss Z',
      merge_logs: true,
      autorestart: true,
      max_restarts: 10,
      min_uptime: '10s',
      restart_delay: 3000,
    },
  ],
};
