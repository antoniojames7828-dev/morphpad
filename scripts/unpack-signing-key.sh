#!/usr/bin/env bash
# For GitHub Actions: turns the secret MORPHPAD_SIGNING_KEY back into a key file
# outside the repository, and tells the next steps where it is.
set -euo pipefail
: "${SIGNING_KEY:?}" "${RUNNER_TEMP:?}" "${GITHUB_ENV:?}"
umask 077
text=$(printf '%s' "$SIGNING_KEY" | tr -d '[:space:]')
password=${text%%:*}
[ -n "$password" ] && [ "$password" != "$text" ] || { echo 'MORPHPAD_SIGNING_KEY is not complete. Copy the whole line again.'; exit 1; }
# Keeps the password out of the log even if a later tool prints it.
echo "::add-mask::$password"
file="$RUNNER_TEMP/morphpad.p12"
printf '%s' "${text#*:}" | base64 -d > "$file" || { echo 'MORPHPAD_SIGNING_KEY is not complete. Copy the whole line again.'; exit 1; }
MORPHPAD_CHECK="$password" keytool -list -keystore "$file" -storetype PKCS12 -storepass:env MORPHPAD_CHECK -alias morphpad > /dev/null \
  || { echo 'The signing key could not be opened. Copy the whole line again.'; exit 1; }
{
  echo "MORPHPAD_KEYSTORE=$file"
  echo "MORPHPAD_KEYSTORE_PASSWORD=$password"
} >> "$GITHUB_ENV"
