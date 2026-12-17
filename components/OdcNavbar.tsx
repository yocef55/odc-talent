"use client";

import type { UserRole } from "../lib/auth-role";

export interface OdcNavbarProps {
  forceActive?: string;
  role?: UserRole;
  userLabel?: string;
}

export function OdcNavbar(_props: OdcNavbarProps) {
  return null;
}

export default OdcNavbar;