import { redirect } from "next/navigation";

// Il backup (solo admin) ora e' negli Strumenti admin
export default function SettingsBackupRedirect() {
  redirect("/strumenti?v=backup");
}
