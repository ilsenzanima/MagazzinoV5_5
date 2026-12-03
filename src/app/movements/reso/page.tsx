import DashboardLayout from "@/components/layout/DashboardLayout";
import SupplierReturnForm from "@/components/movements/SupplierReturnForm";
import { BlockBrowserBack } from "@/components/BlockBrowserBack";

export default function SupplierReturnPage() {
    return (
        <DashboardLayout>
            <BlockBrowserBack />
            <SupplierReturnForm />
        </DashboardLayout>
    );
}
