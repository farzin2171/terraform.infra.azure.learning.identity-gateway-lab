# Optional corporate CA for container builds

`ca-cert.crt` in this folder is mounted into every image build (see
`additional_contexts` in `../docker-compose.yml`). It is empty in git, which
means "no extra CA, trust the normal public roots".

Put your company's root CA here — PEM format, one or more certificates — only
if `docker compose build` fails with `NU1301` or certificate errors because
your network intercepts HTTPS. A CA certificate is public information, not a
secret. Still, this file is yours locally: do not commit your company's CA.

On this machine the file may already be filled in and hidden from git with
`git update-index --skip-worktree docker-ca/ca-cert.crt`.
