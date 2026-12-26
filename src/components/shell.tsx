import type { ReactNode } from "react";
import { Footer } from "@/components/footer";
import { Drawer, Header, SearchPill } from "@/components/header";
import { Search } from "@/components/search";
import { Sidebar } from "@/components/sidebar";
import type { EntryGroup } from "@/lib/navigation";

/**
 * What every page sits in: the header, the search dialog, the footer, and with `groups` a sidebar that is a drawer on
 * phones and tablets. The page is a column beside the sidebar; it can bring one of its own, such as <Toc>, after it.
 */
export function Shell({ groups, active = "", guess, children }: { groups?: EntryGroup[]; active?: string; guess?: boolean; children: ReactNode }) {
  return (
    <>
      <a href="#ui-content" className="skip">
        Skip to the page
      </a>
      <Header menu={Boolean(groups)} />
      {groups ? (
        <div className="columns-shell">
          <Sidebar groups={groups} active={active} />
          {children}
        </div>
      ) : (
        children
      )}
      <Footer />
      <SearchPill />
      <Search guess={guess} />
      {groups ? <Drawer /> : null}
      <p id="ui-said" role="status" className="sr-only" />
    </>
  );
}
