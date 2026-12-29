import { cookies } from "next/headers";
import { authEnabled, currentUser } from "@/auth";
import AppSidebar from "@/components/AppSidebar";
import Navbar from "@/components/Navbar";
import { SidebarProvider } from "@/components/ui/sidebar";

/** Every page except the landing page: sidebar on the left, navbar on top. */
export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const defaultOpen = (await cookies()).get("sidebar_state")?.value === "true";
  const user = await currentUser();

  return (
    <SidebarProvider defaultOpen={defaultOpen}>
      <AppSidebar />
      <div className="w-full min-w-0">
        <Navbar
          user={user ? { name: user.name, email: user.email, image: user.image } : null}
          signInEnabled={authEnabled}
        />
        <div className="px-4">{children}</div>
      </div>
    </SidebarProvider>
  );
}
