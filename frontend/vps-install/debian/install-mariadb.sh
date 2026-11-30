#!/bin/bash
# ============================================================================
# SALFANET RADIUS - Step 3 untuk Debian: MariaDB
# ============================================================================
# Aman dijalankan ulang: tidak pernah menghapus paket, folder data, atau
# database. Database yang sudah ada dibackup lalu dipakai terus.
# ============================================================================

source "$(dirname "${BASH_SOURCE[0]}")/../common.sh"

MARIADB_TUNING_FILE="/etc/mysql/mariadb.conf.d/99-salfanet.cnf"

mariadb_diagnostics() {
    systemctl status mariadb --no-pager -l 2>/dev/null | tail -40 || true
    journalctl -u mariadb -n 60 --no-pager 2>/dev/null || true
}

wait_mariadb_ready() {
    local i
    for ((i=1; i<=30; i++)); do
        mysqladmin ping --silent >/dev/null 2>&1 && return 0
        sleep 2
    done
    return 1
}

# Percobaan dengan installer Ubuntu menjalankan `rm -rf /etc/mysql`. dpkg tidak
# mengembalikan file konfigurasi yang dihapus manual tanpa --force-confmiss.
repair_mariadb_config() {
    local PKGS="" pkg

    [ -f /etc/mysql/mariadb.cnf ] && return 0
    for pkg in mysql-common mariadb-common; do
        dpkg -s "$pkg" >/dev/null 2>&1 && PKGS="$PKGS $pkg"
    done
    [ -z "$PKGS" ] && return 0

    print_warning "Konfigurasi /etc/mysql tidak lengkap, memasang ulang:$PKGS"
    apt-get install --reinstall -y -o Dpkg::Options::=--force-confmiss $PKGS
}

install_mariadb_server() {
    print_info "Installing MariaDB..."

    repair_mariadb_config || return 1

    apt-get install -y -o Dpkg::Options::=--force-confmiss default-mysql-server default-mysql-client || {
        print_error "Failed to install MariaDB"
        return 1
    }

    systemctl enable mariadb >/dev/null 2>&1 || true
    systemctl start mariadb || true

    if ! wait_mariadb_ready; then
        print_error "MariaDB tidak jalan"
        mariadb_diagnostics
        return 1
    fi

    if ! mysql -u root -e "SELECT 1;" >/dev/null 2>&1; then
        print_error "Tidak bisa masuk sebagai root MariaDB. Jalankan installer sebagai root; cek: sudo mysql"
        return 1
    fi
}

create_mariadb_database() {
    print_info "Creating database and user..."

    local DB_EXISTS
    DB_EXISTS=$(mysql -N -B -u root -e "SELECT COUNT(*) FROM INFORMATION_SCHEMA.SCHEMATA WHERE SCHEMA_NAME='${DB_NAME}';") || return 1

    if [ "$DB_EXISTS" = "1" ]; then
        local BACKUP_FILE="/root/salfanet_radius_backup_$(date +%Y%m%d_%H%M%S).sql"
        print_warning "Database ${DB_NAME} sudah ada, datanya dipertahankan"
        # Step 4 menjalankan `prisma db push`, jadi tanpa backup jangan lanjut
        if ! mysqldump -u root --single-transaction --routines "${DB_NAME}" > "${BACKUP_FILE}"; then
            print_error "Backup database gagal, instalasi dihentikan"
            return 1
        fi
        print_success "Backup: ${BACKUP_FILE}"
    fi

    mysql -u root <<EOF || return 1
CREATE DATABASE IF NOT EXISTS ${DB_NAME} CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

CREATE USER IF NOT EXISTS '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASSWORD}';
CREATE USER IF NOT EXISTS '${DB_USER}'@'127.0.0.1' IDENTIFIED BY '${DB_PASSWORD}';
CREATE USER IF NOT EXISTS '${DB_USER}'@'::1' IDENTIFIED BY '${DB_PASSWORD}';

ALTER USER '${DB_USER}'@'localhost' IDENTIFIED BY '${DB_PASSWORD}';
ALTER USER '${DB_USER}'@'127.0.0.1' IDENTIFIED BY '${DB_PASSWORD}';
ALTER USER '${DB_USER}'@'::1' IDENTIFIED BY '${DB_PASSWORD}';

GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'localhost';
GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'127.0.0.1';
GRANT ALL PRIVILEGES ON ${DB_NAME}.* TO '${DB_USER}'@'::1';
FLUSH PRIVILEGES;
EOF

    print_success "Database and user configured"
}

tune_mariadb() {
    local TOTAL_RAM_MB=$(( $(grep MemTotal /proc/meminfo | awk '{print $2}') / 1024 ))

    local BUFFER_POOL_MB=$(( TOTAL_RAM_MB / 4 ))
    [ "$BUFFER_POOL_MB" -lt 128  ] && BUFFER_POOL_MB=128
    [ "$BUFFER_POOL_MB" -gt 2048 ] && BUFFER_POOL_MB=2048

    local MAX_CONN=$(( TOTAL_RAM_MB / 20 ))
    [ "$MAX_CONN" -lt 50  ] && MAX_CONN=50
    [ "$MAX_CONN" -gt 300 ] && MAX_CONN=300

    print_info "MariaDB tuning: RAM=${TOTAL_RAM_MB}MB, buffer_pool=${BUFFER_POOL_MB}M, max_conn=${MAX_CONN}"

    mkdir -p "$(dirname "$MARIADB_TUNING_FILE")" /var/log/mysql
    chown mysql:adm /var/log/mysql

    cat > "$MARIADB_TUNING_FILE" <<EOF
# SALFANET RADIUS - dibuat oleh installer (RAM ${TOTAL_RAM_MB}MB)
[mysqld]
# Timezone (${SYSTEM_TIMEZONE})
default-time-zone = '${MYSQL_TZ_OFFSET}'
log_bin_trust_function_creators = 1

character-set-server  = utf8mb4
collation-server      = utf8mb4_unicode_ci

max_allowed_packet    = 64M
skip-name-resolve     = ON
wait_timeout          = 28800
interactive_timeout   = 28800
max_connections       = ${MAX_CONN}
thread_cache_size     = 16

innodb_buffer_pool_size        = ${BUFFER_POOL_MB}M
innodb_log_buffer_size         = 16M
innodb_flush_log_at_trx_commit = 2

tmp_table_size      = 64M
max_heap_table_size = 64M
join_buffer_size    = 2M
sort_buffer_size    = 2M

slow_query_log      = 1
slow_query_log_file = /var/log/mysql/slow.log
long_query_time     = 2
EOF

    if ! systemctl restart mariadb || ! wait_mariadb_ready; then
        print_warning "MariaDB gagal start dengan konfigurasi tuning, tuning dibatalkan"
        mv "$MARIADB_TUNING_FILE" "${MARIADB_TUNING_FILE}.disabled"
        systemctl restart mariadb || true
        if ! wait_mariadb_ready; then
            mariadb_diagnostics
            return 1
        fi
        mysql -u root -e "SET GLOBAL time_zone = '${MYSQL_TZ_OFFSET}';" || true
    fi
}

test_mariadb_connection() {
    print_info "Testing database connection..."

    if ! mysql -u "${DB_USER}" -p"${DB_PASSWORD}" -e "USE ${DB_NAME}; SELECT 1;" >/dev/null; then
        print_error "Database socket connection test failed"
        return 1
    fi

    # Prisma tersambung lewat TCP
    if ! mysql -h 127.0.0.1 -u "${DB_USER}" -p"${DB_PASSWORD}" -e "USE ${DB_NAME}; SELECT 1;" >/dev/null; then
        print_error "Database TCP connection test failed (127.0.0.1)"
        return 1
    fi

    print_success "Database connection test successful"
}

install_mariadb() {
    print_step "Step 3: Installing MariaDB"

    install_mariadb_server  || return 1
    create_mariadb_database || return 1
    tune_mariadb            || return 1
    test_mariadb_connection || return 1

    print_success "MariaDB installation and configuration completed"
    print_info "Root MariaDB tidak memakai password, masuk dengan: sudo mysql"

    save_install_info "DB_NAME" "$DB_NAME"
    save_install_info "DB_USER" "$DB_USER"
    save_install_info "DB_PASSWORD" "$DB_PASSWORD"
    return 0
}

if [ "${BASH_SOURCE[0]}" -ef "$0" ]; then
    check_root
    check_directory

    install_mariadb
fi
