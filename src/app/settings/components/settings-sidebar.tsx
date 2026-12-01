"use client";

import { usePathname } from "next/navigation";
import { NotchTabs } from "@/components/ui/notch-tabs";
import { useRouter } from "next/navigation";
import {
  User,
  Bell,
  Info
} from "lucide-react";

const sidebarNavItems = [
  {
    title: "Profilo",
    href: "/settings/profile",
    icon: User,
  },
  {
    title: "Notifiche",
    href: "/settings/notifications",
    icon: Bell,
  },
  {
    title: "Versione",
    href: "/settings/version",
    icon: Info,
  },
];

interface SidebarNavProps extends React.HTMLAttributes<HTMLElement> { }

export function SidebarNav({ className, ...props }: SidebarNavProps) {
  const pathname = usePathname();
  const router = useRouter();

  const items = sidebarNavItems
    .map(item => ({ value: item.href, label: item.title, icon: <item.icon /> }));

  return (
    <div className={className}>
      <NotchTabs title="Impostazioni" items={items} value={pathname} onValueChange={(href) => router.push(href)} />
    </div>
  );
}
