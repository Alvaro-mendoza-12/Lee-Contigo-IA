import { verifyAccountSmtp } from "./mail.mjs";

try {
  await verifyAccountSmtp();
  console.info(
    "SMTP autenticado por TLS. La conexión se verificó sin enviar mensajes.",
  );
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
