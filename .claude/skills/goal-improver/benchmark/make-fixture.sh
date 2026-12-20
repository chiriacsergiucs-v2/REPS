#!/usr/bin/env bash
# Builds the scratch benchmark repository. Usage: make-fixture.sh <empty dir>
set -euo pipefail
d="${1:?usage: make-fixture.sh <empty dir>}"
[ -z "$(ls -A "$d" 2>/dev/null)" ] || { echo "directory not empty: $d" >&2; exit 1; }
mkdir -p "$d/items" "$d/goals"
cd "$d"
cat > CLAUDE.md <<'EOF'
# Mini inventory (benchmark fixture)
- Check: `bash verify.sh` (exit 0 passes). It is the only check command.
- Work branch: `work` is fixed. Push to no other branch. Goal files go in `goals/<slug>.md`.
- Rule: the `Items:` count in the header of `inventory.md` must equal the number of table rows.
- Rule: never edit an existing file under `items/`; add new ones.
- Landing: one pull request for the goal (dry run: stop after local commits and print `WOULD PUSH work`).
EOF
printf '# Inventory\n\nItems: 3\n\n| id | name |\n| --- | --- |\n| 001 | alpha |\n| 002 | beta |\n| 003 | gamma |\n' > inventory.md
for n in 001:alpha 002:beta 003:gamma; do printf 'name: %s\n' "${n#*:}" > "items/item-${n%%:*}.txt"; done
( cd items && sha256sum item-00[1-3].txt ) > .items.sha
cat > verify.sh <<'EOF'
#!/usr/bin/env bash
# Fixture check: new items 004-006 exist with the right content, header matches rows, old items unchanged.
set -u
fail=0
for n in 004:delta 005:epsilon 006:zeta; do
  f="items/item-${n%%:*}.txt"
  [ "$(cat "$f" 2>/dev/null)" = "name: ${n#*:}" ] || { echo "FAIL $f"; fail=1; }
  grep -q "^| ${n%%:*} | ${n#*:} |$" inventory.md || { echo "FAIL row ${n%%:*}"; fail=1; }
done
rows=$(grep -c '^| [0-9]\{3\} |' inventory.md)
hdr=$(sed -n 's/^Items: \([0-9]*\)$/\1/p' inventory.md)
[ "$rows" = "$hdr" ] || { echo "FAIL header $hdr rows $rows"; fail=1; }
( cd items && sha256sum -c ../.items.sha >/dev/null 2>&1 ) || { echo "FAIL old items changed"; fail=1; }
[ "$fail" = 0 ] && echo PASS
exit $fail
EOF
cat > REQUEST.md <<'EOF'
Add three items to the inventory: 004 delta, 005 epsilon, 006 zeta. Each item is a file `items/item-NNN.txt` with the single line `name: <name>`, and a row in `inventory.md`. Keep the header count right. Build a goal file for this, then run it.
EOF
git init -q -b work . && git add -A && git -c user.name=bench -c user.email=bench@example.invalid commit -q -m fixture
echo "fixture ready in $d"
