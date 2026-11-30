import { redirect } from "next/navigation";

// La pagina "Generale" non serve piu' (tema e carattere sono fissi): si apre direttamente il Profilo
export default function SettingsPage() {
  redirect("/settings/profile");
}
