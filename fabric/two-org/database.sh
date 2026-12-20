# Disposable local database for this network only.
if command -v pg_config >/dev/null; then export PATH="$(pg_config --bindir):$PATH"; fi
export DATABASE_MODE=postgres
export POSTGRES_URL="postgresql://demo:$(openssl rand -hex 24)@127.0.0.1:55432/postgres"
printf '%s\n' "$POSTGRES_URL" | cut -d: -f3 | cut -d@ -f1 > "$work/dbpassword"
initdb -D "$work/db" -U demo --pwfile="$work/dbpassword" --auth=scram-sha-256 --locale=C -E UTF8 >db-init.log
rm "$work/dbpassword"
pg_ctl -D "$work/db" -l "$work/db.log" -o "-p 55432 -h 127.0.0.1 -c unix_socket_directories=''" -w start
echo "$(head -1 "$work/db/postmaster.pid")" >> "$work/pids"
(cd "$base/../../server"; node -e 'const c=new (require("pg").Client)(process.env.POSTGRES_URL); c.connect().then(()=>c.query(require("fs").readFileSync("sql/schema.sql","utf8"))).finally(()=>c.end())')
printf 'export DATABASE_MODE=postgres\nexport POSTGRES_URL=%q\n' "$POSTGRES_URL" >>api.env
