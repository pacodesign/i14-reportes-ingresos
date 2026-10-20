import type { AnchorHTMLAttributes } from 'react';
import { Link, Outlet, ScrollRestoration } from 'react-router';
import { LinkProvider, SnackbarProvider } from '@ds/index';

function RouterLink({ href, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) {
  return <Link to={href} {...rest} />;
}

/** Raíz: conecta el DS con el router y provee snackbars. */
export function RootLayout() {
  return (
    <LinkProvider component={RouterLink}>
      <SnackbarProvider>
        <Outlet />
        <ScrollRestoration />
      </SnackbarProvider>
    </LinkProvider>
  );
}
