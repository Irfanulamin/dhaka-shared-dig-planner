import { Navbar } from "@/components/site/navbar";

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return <div className="overflow-x-clip"><Navbar />{children}</div>;
}
