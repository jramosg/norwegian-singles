#!/bin/sh
set -eu

TEMPLATE="${NGINX_CONF_TEMPLATE:-/etc/nginx/default.conf.template}"
TARGET="${NGINX_CONF_TARGET:-/etc/nginx/conf.d/default.conf}"
RESOLV_CONF="${RESOLV_CONF_PATH:-/etc/resolv.conf}"

if [ ! -f "$TEMPLATE" ]; then
    exit 0
fi

DEFAULT_CIDRS="127.0.0.1/32 ::1/128 10.0.0.0/8 172.16.0.0/12 192.168.0.0/16"
CIDRS="${TRUSTED_PROXY_CIDRS:-$DEFAULT_CIDRS}"
HEADER="${REAL_IP_HEADER:-X-Forwarded-For}"
RESOLVER_VALID="${NGINX_RESOLVER_VALID:-60s}"

REAL_IP_BLOCK=""
for cidr in $(printf '%s' "$CIDRS" | tr ',' ' '); do
    [ -n "$cidr" ] || continue
    REAL_IP_BLOCK="${REAL_IP_BLOCK}set_real_ip_from ${cidr};
"
done
REAL_IP_BLOCK="${REAL_IP_BLOCK}real_ip_header ${HEADER};
real_ip_recursive on;"

format_resolvers() {
    out=""
    for ns in $(printf '%s' "$1" | tr ',' ' '); do
        [ -n "$ns" ] || continue
        ns_clean="${ns%%%*}"
        case "$ns_clean" in
            \[*\]) formatted="$ns_clean" ;;
            *:*) formatted="[${ns_clean}]" ;;
            *) formatted="$ns_clean" ;;
        esac
        if [ -z "$out" ]; then
            out="$formatted"
        else
            out="${out} ${formatted}"
        fi
    done
    printf '%s' "$out"
}

if [ -n "${NGINX_RESOLVER:-}" ]; then
    RESOLVERS="$(format_resolvers "$NGINX_RESOLVER")"
elif [ -r "$RESOLV_CONF" ]; then
    RAW_NS="$(awk '/^[[:space:]]*nameserver[[:space:]]+/ { print $2 }' "$RESOLV_CONF" | tr '\n' ' ')"
    RESOLVERS="$(format_resolvers "$RAW_NS")"
else
    RESOLVERS=""
fi

if [ -z "$RESOLVERS" ]; then
    RESOLVERS="127.0.0.11"
fi

RESOLVER_LINE="        resolver ${RESOLVERS} valid=${RESOLVER_VALID};"

TMP_TARGET="$(mktemp)"
awk -v real_ip_block="$REAL_IP_BLOCK" -v resolver_line="$RESOLVER_LINE" '
    /# BEGIN REAL_IP_CONFIG/ {
        print
        print real_ip_block
        in_real_ip = 1
        next
    }
    /# END REAL_IP_CONFIG/ {
        in_real_ip = 0
        print
        next
    }
    in_real_ip { next }

    /# BEGIN RESOLVER_CONFIG/ {
        print
        print resolver_line
        in_resolver = 1
        next
    }
    /# END RESOLVER_CONFIG/ {
        in_resolver = 0
        print
        next
    }
    in_resolver { next }

    { print }
' "$TEMPLATE" > "$TMP_TARGET"

mv "$TMP_TARGET" "$TARGET"
