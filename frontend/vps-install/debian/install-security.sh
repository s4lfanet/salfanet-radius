#!/bin/bash
# ============================================================================
# SALFANET RADIUS - Step 8 untuk Debian
# ============================================================================
# Debian 12+ tidak memasang rsyslog, jadi /var/log/auth.log tidak ada dan
# fail2ban gagal start. Jail sshd diarahkan ke journal systemd.
# ============================================================================

source "$(dirname "${BASH_SOURCE[0]}")/../install-security.sh"

prepare_debian_fail2ban() {
    apt-get install -y fail2ban python3-systemd || {
        print_error "Failed to install fail2ban"
        return 1
    }

    # File di jail.d/*.local dibaca sesudah jail.local, jadi menimpanya
    local OVERRIDE="/etc/fail2ban/jail.d/salfanet-debian.local"
    mkdir -p /etc/fail2ban/jail.d
    if [ -f /var/log/auth.log ]; then
        rm -f "$OVERRIDE"
    else
        printf '[sshd]\nbackend = systemd\n' > "$OVERRIDE"
    fi
}

install_security_debian() {
    prepare_debian_fail2ban || return 1
    install_security
}

if [ "${BASH_SOURCE[0]}" -ef "$0" ]; then
    check_root
    install_security_debian
fi
