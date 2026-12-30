#!/bin/bash
# Runs Pulumi with a token from the Keychain. Secret values never go into files in the repo, the shell history or command arguments.
#   ./infra.sh token     saves the Cloudflare token (asks for it, or reads it from the input)
#   ./infra.sh check     checks that the token is valid and sees mtesar.com
#   ./infra.sh preview   shows what would change; the same for up, refresh, stack output…
#   ./infra.sh forget    deletes the token from the Keychain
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
# the command goes to the input, because other programs can see process arguments
save() { security -i <<<"add-generic-password -U -s $KEYCHAIN -a $1 -w $2" >/dev/null; }

cloudflare_ids() {
  local answer
  answer=$(curl -sS --max-time 20 -H @- "$API/zones?name=$ZONE" <<<"Authorization: Bearer $CLOUDFLARE_API_TOKEN")
  node -e '
    const a = JSON.parse(require("fs").readFileSync(0, "utf8"));
    if (!a.success) { console.error("Cloudflare refused the token: " + a.errors.map((e) => e.message).join(", ")); process.exit(1); }
    if (a.result.length != 1) { console.error("the token does not see the zone " + process.argv[1]); process.exit(1); }
    console.log(a.result[0].account.id, a.result[0].id);
  ' "$ZONE" <<<"$answer"
}

case "${1:-}" in
  '') sed -n '2,7s/^# \{0,1\}//p' "$0"; exit ;;
  token)
    if [ -t 0 ]; then read -rsp 'Cloudflare token: ' token; echo; else read -r token || [ -n "$token" ]; fi
    [[ "$token" =~ ^[A-Za-z0-9_-]{30,}$ ]] || die 'this does not look like a token'
    save cloudflare-token "$token"
    echo 'saved in the Keychain'
    exit
    ;;
  forget)
    security delete-generic-password -s "$KEYCHAIN" -a cloudflare-token >/dev/null
    echo 'deleted from the Keychain; revoke the token on Cloudflare too'
    exit
    ;;
esac

CLOUDFLARE_API_TOKEN=$(load cloudflare-token) || die 'there is no token in the Keychain, save it with ./infra.sh token'
export CLOUDFLARE_API_TOKEN
ids=$(cloudflare_ids)
export CLOUDFLARE_ACCOUNT_ID=${ids% *} CLOUDFLARE_ZONE_ID=${ids#* }
if [ "$1" = check ]; then echo "the token is valid and sees $ZONE"; exit; fi

command -v pulumi >/dev/null || die 'Pulumi is missing: brew install pulumi'
[ -d node_modules ] || npm ci --ignore-scripts

# The state is kept outside the repo. The passphrase encrypts the secret values in it.
state="${UTES_INFRA_STATE:-$HOME/.local/share/utes-infra}"
mkdir -p "$state"
export PULUMI_BACKEND_URL="file://$state"
if ! PULUMI_CONFIG_PASSPHRASE=$(load passphrase); then
  [ ! -e "$state/.pulumi/stacks" ] || die "the state in $state exists, but its passphrase is missing from the Keychain; see README, Lost state"
  PULUMI_CONFIG_PASSPHRASE=$(openssl rand -hex 32)
  save passphrase "$PULUMI_CONFIG_PASSPHRASE"
fi
export PULUMI_CONFIG_PASSPHRASE
pulumi stack select --create "$STACK" >/dev/null
exec pulumi "$@"
