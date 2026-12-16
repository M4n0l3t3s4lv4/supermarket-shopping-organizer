import ListProvider from "@/components/ListProvider";

export default function AppLayout({ children }: LayoutProps<"/">) {
  return <ListProvider>{children}</ListProvider>;
}
