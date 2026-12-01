import { redirect } from "next/navigation";

// Gli elenchi sono stati spostati nelle pagine a cui appartengono: si riparte da Inventario
export default function SettingsDataRedirect() {
  redirect("/inventory/elenchi");
}
