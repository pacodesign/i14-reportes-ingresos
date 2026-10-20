import { createContext, useContext, type AnchorHTMLAttributes, type ComponentType, type ReactNode } from 'react';

/**
 * Permite que los componentes del DS con `href` (Button, Breadcrumbs…) naveguen con el router
 * de la aplicación sin acoplar el design system a una librería concreta.
 */
export type LinkComponent = ComponentType<AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }>;

const LinkContext = createContext<LinkComponent | null>(null);

export function LinkProvider({ component, children }: { component: LinkComponent; children: ReactNode }) {
  return <LinkContext.Provider value={component}>{children}</LinkContext.Provider>;
}

const isExternal = (href: string) => /^(https?:|mailto:|tel:|#)/.test(href);

/** Devuelve el componente de enlace adecuado: el del router para rutas internas, <a> para externas. */
export function useLinkComponent(href: string): LinkComponent | 'a' {
  const Link = useContext(LinkContext);
  return Link && !isExternal(href) ? Link : 'a';
}
