import type { ReactNode } from "react";

export default function AuthGroupLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  return <>{children}</>;
}
