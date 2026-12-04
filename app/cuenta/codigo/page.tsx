import type { Metadata } from "next";
import { MailCode } from "./mail-code";
import account from "../cuenta.module.css";
import styles from "./codigo.module.css";

export const metadata: Metadata = {
  title: "Código de tu cuenta adulta",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default function AccountCodePage() {
  return (
    <div className={`${account.accountPage} ${account.accountPageSingle}`}>
      <div className={account.accountLayout}>
        <section className={`${account.card} ${styles.card}`}>
          <MailCode />
        </section>
      </div>
    </div>
  );
}
