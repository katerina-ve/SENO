import { requireUser } from "@/lib/auth/session";
import { getBrands, getActiveBrand } from "@/lib/brands/queries";
import { VetiverLogo } from "@/components/vetiver/logo";
import { SidebarNav } from "@/components/vetiver/sidebar-nav";
import { MobileNav } from "@/components/vetiver/mobile-nav";
import { BrandSwitcher } from "@/components/vetiver/brand-switcher";
import { UserMenu } from "@/components/vetiver/user-menu";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await requireUser();
  const [brands, activeBrand] = await Promise.all([
    getBrands(),
    getActiveBrand(),
  ]);

  return (
    <div className="flex min-h-svh w-full">
      {/* Боковая навигация (desktop) */}
      <aside className="sticky top-0 hidden h-svh w-60 shrink-0 flex-col border-r bg-sidebar lg:flex">
        <div className="border-b px-5 py-5">
          <VetiverLogo />
        </div>
        <div className="flex-1 overflow-y-auto p-3">
          <SidebarNav />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Верхняя панель */}
        <header className="sticky top-0 z-40 flex h-14 items-center gap-3 border-b bg-background/95 px-4 backdrop-blur sm:px-6">
          <MobileNav />
          <div className="lg:hidden">
            <VetiverLogo />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <BrandSwitcher
              brands={brands.map((b) => ({ slug: b.slug, name: b.name }))}
              activeSlug={activeBrand?.slug ?? null}
            />
            <UserMenu name={user.name} email={user.email} role={user.role} />
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">
          <div className="mx-auto w-full max-w-6xl space-y-6">{children}</div>
        </main>
      </div>
    </div>
  );
}
