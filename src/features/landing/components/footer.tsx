import Link from "next/link";
import { APP_CONFIG } from "@/constants/app";
import { Logo } from "@/components/branding/logo";
import { NAV_LINKS } from "@/features/landing/data/landing-data";

export function Footer() {
  return (
    <footer className="bg-brand-charcoal text-slate-300">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-sm">
            <Logo variant="dark" showTagline />
            <p className="mt-3 text-sm leading-relaxed text-slate-400">
              {APP_CONFIG.description}
            </p>
          </div>

          <div className="flex flex-wrap gap-10">
            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                Product
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                {NAV_LINKS.map((item) => (
                  <li key={item.href}>
                    <a
                      href={item.href}
                      className="text-slate-400 transition-colors hover:text-white"
                    >
                      {item.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                Application
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link
                    href={APP_CONFIG.routes.login}
                    className="text-slate-400 transition-colors hover:text-white"
                  >
                    Sign in
                  </Link>
                </li>
                <li>
                  <Link
                    href={APP_CONFIG.routes.register}
                    className="text-slate-400 transition-colors hover:text-white"
                  >
                    Get started
                  </Link>
                </li>
                <li>
                  <Link
                    href={APP_CONFIG.routes.health}
                    className="text-slate-400 transition-colors hover:text-white"
                  >
                    System health
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                Legal
              </h3>
              <ul className="mt-3 space-y-2 text-sm">
                <li>
                  <Link
                    href="/privacy"
                    className="text-slate-400 transition-colors hover:text-white"
                  >
                    Privacy Policy
                  </Link>
                </li>
                <li>
                  <Link
                    href="/terms"
                    className="text-slate-400 transition-colors hover:text-white"
                  >
                    Terms of Service
                  </Link>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-slate-800 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
          <p>
            &copy; {new Date().getFullYear()} {APP_CONFIG.name}. All rights
            reserved.
          </p>
          <p>Built for Edvinci AI Hackathon 2026</p>
        </div>
      </div>
    </footer>
  );
}
