import { useState, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  BarChart3,
  Bookmark,
  BookOpenCheck,
  Boxes,
  Folders,
  LayoutDashboard,
  LibraryBig,
  ClipboardList,
  ChevronDown,
  Share2,
  Network,
  Sigma,
  MoveHorizontal,
  ArrowLeftRight,
  ArrowDownAZ,
  GitFork,
  Link2,
  Layers,
  SearchCode,
  Layers3,
  ListOrdered,
  GitBranch,
  TrendingUp,
  TreePine,
  Binary,
  CaseSensitive,
  Grid3x3,
  Calculator,
  LayoutList,
  Type,
  Hash,
  AppWindow,
  RotateCcw,
  StickyNote,
  CircleHelp,
  X,
  type LucideIcon,
} from "lucide-react";
import { TOPICS } from "@/data/problems";
import { StudioLogo } from "@/components/StudioLogo";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarFooter,
  SidebarTrigger,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";
import { Button } from "@/components/ui/button";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { cn } from "@/lib/utils";

const workspaceLinks = [
  { to: "/", label: "Dashboard", icon: LayoutDashboard },
  { to: "/practice", label: "Topic Tracks", icon: BookOpenCheck },
  { to: "/problems", label: "Problem Library", icon: LibraryBig },
  { to: "/sheets", label: "My Sheets", icon: Folders },
  { to: "/help", label: "Help & Contact", icon: CircleHelp },
] as const;

const studyToolLinks = [
  { to: "/study", label: "Study Sessions", icon: ClipboardList },
  { to: "/revision", label: "Revision", icon: RotateCcw },
  { to: "/bookmarks", label: "Bookmarks", icon: Bookmark },
  { to: "/notes", label: "Notes Library", icon: StickyNote },
  { to: "/progress", label: "Progress", icon: BarChart3 },
] as const;

const iconMap: Record<string, LucideIcon> = {
  Share2,
  Network,
  Sigma,
  MoveHorizontal,
  ArrowLeftRight,
  ArrowDownAZ,
  GitFork,
  Link2,
  Layers,
  SearchCode,
  Layers3,
  ListOrdered,
  GitBranch,
  TrendingUp,
  TreePine,
  Binary,
  CaseSensitive,
  Grid3x3,
  Calculator,
  LayoutList,
  Type,
  Hash,
  AppWindow,
};

function SidebarSection({
  label,
  open,
  onOpenChange,
  children,
}: {
  label: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const { state, isMobile } = useSidebar();
  const expanded = open || (state === "collapsed" && !isMobile);

  return (
    <nav aria-label={label}>
      <Collapsible open={expanded} onOpenChange={onOpenChange}>
        <SidebarGroup className={expanded ? undefined : "py-0"}>
          <SidebarGroupLabel
            asChild
            className="h-9 w-full cursor-pointer justify-between text-left hover:bg-sidebar-accent hover:text-sidebar-accent-foreground group-data-[collapsible=icon]:hidden"
          >
            <CollapsibleTrigger className="group/section data-[state=closed]:h-8 md:data-[state=closed]:h-7">
              {label}
              <ChevronDown
                aria-hidden="true"
                className="group-aria-expanded/section:rotate-180 motion-safe:transition-transform"
              />
            </CollapsibleTrigger>
          </SidebarGroupLabel>
          <CollapsibleContent asChild>
            <SidebarGroupContent>{children}</SidebarGroupContent>
          </CollapsibleContent>
        </SidebarGroup>
      </Collapsible>
    </nav>
  );
}

export function AppSidebar() {
  const [workspaceOpen, setWorkspaceOpen] = useState(true);
  const [studyToolsOpen, setStudyToolsOpen] = useState(true);
  const pathname = useRouterState({ select: (r) => r.location.pathname });
  const { state, toggleSidebar, isMobile, setOpenMobile } = useSidebar();
  const collapsed = state === "collapsed" && !isMobile;
  const isTopicActive = (slug: string) => pathname === `/topics/${slug}`;
  const isRouteActive = (to: string) =>
    pathname === to || (to !== "/" && pathname.startsWith(`${to}/`));
  const closeMobileSidebar = () => {
    if (isMobile) setOpenMobile(false);
  };

  return (
    <Sidebar variant="floating" collapsible="icon">
      <SidebarHeader className="border-b border-sidebar-border/40 p-2 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-2">
        <div
          className={cn(
            "flex h-[clamp(2.5rem,calc(2rem+0.2vw+0.5vh),3.1rem)] w-full items-center justify-between transition-all",
            collapsed
              ? "h-8 w-8 justify-center p-0"
              : "px-2 group-data-[collapsible=icon]:h-8 group-data-[collapsible=icon]:w-8 group-data-[collapsible=icon]:p-0 group-data-[collapsible=icon]:justify-center",
          )}
        >
          {collapsed ? (
            <SidebarTrigger
              className="h-8 w-8 text-muted-foreground hover:text-foreground cursor-pointer"
              title="Expand sidebar"
            />
          ) : (
            <>
              <Link
                to="/"
                className="flex min-w-0 items-center gap-2 rounded-md focus-visible:outline-2 focus-visible:outline-ring"
                aria-label="DSA Studio dashboard"
              >
                <StudioLogo className="size-9 shrink-0 rounded-lg bg-background object-contain" />
                <span className="truncate text-sm font-semibold tracking-tight">DSA Studio</span>
              </Link>
              {isMobile ? (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={toggleSidebar}
                  className="h-[var(--ctrl-sm)] w-[var(--ctrl-sm)] text-muted-foreground hover:text-foreground cursor-pointer"
                  aria-label="Close sidebar"
                >
                  <X className="h-[var(--icon-sm)] w-[var(--icon-sm)]" />
                </Button>
              ) : (
                <SidebarTrigger
                  className="h-[var(--ctrl-sm)] w-[var(--ctrl-sm)] text-muted-foreground hover:text-foreground cursor-pointer"
                  title="Collapse sidebar"
                />
              )}
            </>
          )}
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarSection label="Workspace" open={workspaceOpen} onOpenChange={setWorkspaceOpen}>
          <SidebarMenu>
            {workspaceLinks.map(({ to, label, icon: Icon }) => (
              <SidebarMenuItem key={to}>
                <SidebarMenuButton asChild isActive={isRouteActive(to)} tooltip={label}>
                  <Link to={to} onClick={closeMobileSidebar}>
                    <Icon />
                    <span className="truncate">{label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarSection>

        <SidebarSection label="Study tools" open={studyToolsOpen} onOpenChange={setStudyToolsOpen}>
          <SidebarMenu>
            {studyToolLinks.map(({ to, label, icon: Icon }) => (
              <SidebarMenuItem key={to}>
                <SidebarMenuButton asChild isActive={isRouteActive(to)} tooltip={label}>
                  <Link to={to} onClick={closeMobileSidebar}>
                    <Icon />
                    <span className="truncate">{label}</span>
                  </Link>
                </SidebarMenuButton>
              </SidebarMenuItem>
            ))}
          </SidebarMenu>
        </SidebarSection>

        <nav aria-label="Topics">
          <SidebarGroup>
            <SidebarGroupLabel>Topics</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {TOPICS.map((t) => {
                  const Icon = iconMap[t.icon] ?? Layers;
                  return (
                    <SidebarMenuItem key={t.slug}>
                      <SidebarMenuButton asChild isActive={isTopicActive(t.slug)} tooltip={t.name}>
                        <Link
                          to="/topics/$slug"
                          params={{ slug: t.slug }}
                          onClick={closeMobileSidebar}
                        >
                          <Icon />
                          <span className="truncate">{t.name}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </nav>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border/40 p-2 group-data-[collapsible=icon]:items-center group-data-[collapsible=icon]:p-2">
        <nav aria-label="Visualization Lab">
          <SidebarGroup className="p-0">
            <SidebarGroupContent>
              <SidebarMenu>
                <SidebarMenuItem>
                  <SidebarMenuButton
                    asChild
                    isActive={isRouteActive("/visualizations")}
                    tooltip="Visualization Lab"
                  >
                    <Link to="/visualizations" onClick={closeMobileSidebar}>
                      <Boxes />
                      <span className="truncate">Visualization Lab</span>
                    </Link>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </nav>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}
