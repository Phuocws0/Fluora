/** Local SMTP preview only. Public relay/auth configuration is deliberately outside this demo. */
export function mailSettings() {
  const host = process.env.MAILPIT_HOST ?? "";
  const port = Number(process.env.MAILPIT_SMTP_PORT ?? 1025);
  const configured = ["localhost", "127.0.0.1", "mailpit", "host.docker.internal"].includes(host) && Number.isInteger(port) && port > 0 && port <= 65535;
  return { configured, channel: configured ? "local_smtp_preview" : "off", host, port };
}
