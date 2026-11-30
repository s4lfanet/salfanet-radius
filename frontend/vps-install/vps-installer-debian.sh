#!/bin/bash
# ============================================================================
# SALFANET RADIUS - Installer Debian 12 / 13
# ============================================================================
# Ubuntu memakai vps-installer.sh.
#
# Alur (environment, IP, domain, ringkasan) diambil dari vps-installer.sh.
# Yang berbeda untuk Debian ada di folder debian/:
#   debian/install-system.sh   - daftar paket
#   debian/install-mariadb.sh  - MariaDB (Debian tidak punya mysql-server)
#   debian/install-security.sh - fail2ban lewat journal systemd
#
# Usage:
#   bash vps-installer-debian.sh [--env vps|lxc|vm|bare] [--ip IP_ADDRESS]
# ============================================================================

for arg in "$@"; do
    if [ "$arg" = "--help" ] || [ "$arg" = "-h" ]; then
        echo "Usage: bash vps-installer-debian.sh [--env vps|lxc|vm|bare] [--ip IP_ADDRESS]"
        exit 0
    fi
done

# `su` tanpa "-" di Debian tidak membawa sbin (useradd, sysctl, modprobe)
export PATH="/usr/local/sbin:/usr/sbin:/sbin:${PATH}"

# root MariaDB masuk lewat unix_socket, tidak diberi password
export DB_ROOT_PASSWORD="tanpa-password"

# Dipakai menggantikan SCRIPT_DIR: setiap file langkah menimpa SCRIPT_DIR
BASE_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

source "$BASE_DIR/vps-installer.sh"

detect_os() {
    local ID="" VERSION_ID=""
    [ -f /etc/os-release ] && . /etc/os-release

    if [ "$ID" != "debian" ]; then
        print_error "Installer ini khusus Debian. Untuk Ubuntu: bash frontend/vps-install/vps-installer.sh"
        exit 1
    fi

    case "$VERSION_ID" in
        12|13)
            print_success "Detected: Debian ${VERSION_ID}"
            ;;
        *)
            print_error "Debian ${VERSION_ID:-testing/sid} belum didukung. Gunakan Debian 12 atau 13."
            exit 1
            ;;
    esac
}

run_step() {
    local LABEL="$1" FILE="$2" FUNC="$3"

    print_info "Running ${LABEL}..."
    source "$BASE_DIR/$FILE"
    "$FUNC" || {
        print_error "${LABEL} failed! Log: ${INSTALL_LOG}"
        exit 1
    }
}

run_installation() {
    print_step "Starting SALFANET RADIUS Installation (Debian)"

    run_step "Step 1: System Setup"        debian/install-system.sh  install_system
    run_step "Step 2: Node.js"             install-nodejs.sh         install_nodejs
    run_step "Step 3: MariaDB"             debian/install-mariadb.sh install_mariadb
    run_step "Step 4: Application Setup"   install-app.sh            install_app

    print_info "Running Step 4b: Redis..."
    source "$BASE_DIR/install-redis.sh"
    install_redis || {
        print_warning "Redis installation failed — application will use in-memory fallback"
        export REDIS_INSTALLED="false"
    }

    run_step "Step 5: FreeRADIUS"          install-freeradius.sh     install_freeradius
    run_step "Step 6: Nginx"               install-nginx.sh          install_nginx
    run_step "Step 7: PM2 & Build"         install-pm2.sh            install_pm2_and_build

    print_info "Running Step 8: Security Setup..."
    source "$BASE_DIR/debian/install-security.sh"
    install_security_debian || {
        print_warning "Security setup partial — lanjutkan manual: bash frontend/vps-install/debian/install-security.sh"
    }

    print_info "Running Step 9: Auth Self-Heal..."
    if [ -f "$BASE_DIR/fix-auth-after-update.sh" ]; then
        APP_DIR="$APP_DIR" bash "$BASE_DIR/fix-auth-after-update.sh" || {
            print_warning "Auth self-heal warning (continuing...)"
        }
    fi

    export APK_BUILT="false"
    export VPN_CLIENT_INSTALLED="false"

    print_success "All installation steps completed successfully!"
}

main "$@"
