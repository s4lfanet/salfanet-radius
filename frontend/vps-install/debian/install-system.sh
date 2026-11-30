#!/bin/bash
# ============================================================================
# SALFANET RADIUS - Step 1 untuk Debian
# ============================================================================
# PPP/TUN, timezone, dan NTP sama dengan Ubuntu; hanya paketnya yang berbeda.
# ============================================================================

source "$(dirname "${BASH_SOURCE[0]}")/../install-system.sh"

install_system_packages() {
    print_step "Step 1: Updating system and installing dependencies (Debian)"

    print_info "Updating package lists..."
    apt-get update || {
        print_error "Failed to update package lists"
        return 1
    }

    print_info "Upgrading existing packages..."
    apt-get upgrade -y || {
        print_warning "Some packages failed to upgrade (continuing...)"
    }

    # Tanpa software-properties-common dan ntpdate (tidak ada di Debian 13).
    # cron, rsync, python3 dkk. belum tentu ada di image Debian minimal.
    # bind9-dnsutils menyediakan `dig` untuk cek DNS sebelum SSL.
    print_info "Installing base dependencies..."
    apt-get install -y \
        ca-certificates \
        curl \
        wget \
        gnupg \
        git \
        build-essential \
        openssl \
        python3 \
        cron \
        rsync \
        lsof \
        procps \
        psmisc \
        iproute2 \
        iptables \
        kmod \
        bind9-dnsutils \
        ufw \
        nginx \
        certbot \
        python3-certbot-nginx \
        sudo \
        vim \
        htop \
        chrony \
        sshpass \
        expect \
        snmp \
        xl2tpd \
        strongswan \
        strongswan-pki \
        libcharon-extra-plugins \
        libstrongswan-standard-plugins || {
        print_error "Failed to install dependencies"
        return 1
    }

    print_success "System packages installed"
}

# Versi Ubuntu selalu return 0, sehingga paket yang gagal baru terasa belakangan
install_system() {
    install_system_packages || return 1
    setup_ppp_tun
    configure_timezone
    configure_ntp
    verify_ntp_sync

    print_success "System setup completed"
    return 0
}

if [ "${BASH_SOURCE[0]}" -ef "$0" ]; then
    check_root
    check_directory

    install_system
fi
