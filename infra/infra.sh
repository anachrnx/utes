#!/bin/bash
# Spouští Pulumi s tokenem z Klíčenky. Tajné hodnoty nejdou do souborů v repu, do historie shellu ani do argumentů příkazů.
#   ./infra.sh token     uloží token Cloudflare (zeptá se, nebo ho přečte ze vstupu)
#   ./infra.sh check     ověří, že token platí a vidí mtesar.com
#   ./infra.sh preview   ukáže, co by se změnilo; stejně tak up, refresh, stack output…
#   ./infra.sh forget    smaže token z Klíčenky
set -euo pipefail
set +x
umask 077
cd "$(dirname "$0")"

ZONE=mtesar.com
STACK=prod
API=https://api.cloudflare.com/client/v4
KEYCHAIN=utes-infra

die() { echo "$*" >&2; exit 1; }
load() { security find-generic-password -s "$KEYCHAIN" -a "$1" -w 2>/dev/null; }
# příkaz jde na vstup, protože argumenty procesů vidí ostatní programy
save() { security -i <<<"add-generic-password -U -s $KEYCHAIN -a $1 -w $2" >/dev/null; }

cloudflare_ids() {
  local answer
  answer=$(curl -sS --max-time 20 -H @- "$API/zones?name=$ZONE" <<<"Authorization: Bearer $CLOUDFLARE_API_TOKEN")
  node -e '
    const a = JSON.parse(require("fs").readFileSync(0, "utf8"));
    if (!a.success) { console.error("Cloudflare odmítl token: " + a.errors.map((e) => e.message).join(", ")); process.exit(1); }
    if (a.result.length != 1) { console.error("token nevidí zónu " + process.argv[1]); process.exit(1); }
    console.log(a.result[0].account.id, a.result[0].id);
  ' "$ZONE" <<<"$answer"
}

case "${1:-}" in
  '') sed -n '2,7s/^# \{0,1\}//p' "$0"; exit ;;
  token)
    if [ -t 0 ]; then read -rsp 'Token Cloudflare: ' token; echo; else read -r token || [ -n "$token" ]; fi
    [[ "$token" =~ ^[A-Za-z0-9_-]{30,}$ ]] || die 'tohle nevypadá jako token'
    save cloudflare-token "$token"
    echo 'uloženo v Klíčence'
    exit
    ;;
  forget)
    security delete-generic-password -s "$KEYCHAIN" -a cloudflare-token >/dev/null
    echo 'smazáno z Klíčenky; token zruš i na Cloudflare'
    exit
    ;;
esac

CLOUDFLARE_API_TOKEN=$(load cloudflare-token) || die 'v Klíčence není token, ulož ho přes ./infra.sh token'
export CLOUDFLARE_API_TOKEN
ids=$(cloudflare_ids)
export CLOUDFLARE_ACCOUNT_ID=${ids% *} CLOUDFLARE_ZONE_ID=${ids#* }
if [ "$1" = check ]; then echo "token platí a vidí $ZONE"; exit; fi

command -v pulumi >/dev/null || die 'chybí Pulumi: brew install pulumi'
[ -d node_modules ] || npm ci --ignore-scripts

# Stav leží mimo repo. Heslem se šifrují tajné hodnoty v něm.
state="${UTES_INFRA_STATE:-$HOME/.local/share/utes-infra}"
mkdir -p "$state"
export PULUMI_BACKEND_URL="file://$state"
if ! PULUMI_CONFIG_PASSPHRASE=$(load passphrase); then
  [ ! -e "$state/.pulumi/stacks" ] || die "stav v $state existuje, ale v Klíčence k němu chybí heslo; viz README, Lost state"
  PULUMI_CONFIG_PASSPHRASE=$(openssl rand -hex 32)
  save passphrase "$PULUMI_CONFIG_PASSPHRASE"
fi
export PULUMI_CONFIG_PASSPHRASE
pulumi stack select --create "$STACK" >/dev/null
exec pulumi "$@"
