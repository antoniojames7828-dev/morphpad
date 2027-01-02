#!/usr/bin/env bash
# Makes MorphPad's permanent signing key, once. The key and its password end up
# together in one line of text, for a GitHub secret named MORPHPAD_SIGNING_KEY.
# Never put that file or its text in the repository, an issue or a chat.
set -euo pipefail
out="${1:-morphpad-signing-key.txt}"
if [ -e "$out" ]; then
  echo "$out already exists. It is not replaced: a new key cannot update the app that an old key signed."
  exit 1
fi
umask 077
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
password=$(openssl rand -hex 24)
export MORPHPAD_NEW_PASSWORD="$password"
openssl req -x509 -newkey rsa:4096 -sha256 -days 18250 -nodes -subj '/CN=MorphPad' \
  -keyout "$work/key.pem" -out "$work/certificate.pem" 2> /dev/null
openssl pkcs12 -export -name morphpad -inkey "$work/key.pem" -in "$work/certificate.pem" \
  -out "$work/morphpad.p12" -passout env:MORPHPAD_NEW_PASSWORD
printf '%s:%s\n' "$password" "$(base64 < "$work/morphpad.p12" | tr -d '\n')" > "$out"
echo "Done. The key is in $out. Keep a copy somewhere private."
