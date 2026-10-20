import { createBrowserRouter, Navigate, RouterProvider } from 'react-router';
import { AppShell } from './app/AppShell';
import { RootLayout } from './app/RootLayout';
import { ActualizarPage } from './pages/actualizar/ActualizarPage';
import { NotFoundPage } from './pages/app/NotFoundPage';
import { ComparativoPage } from './pages/comparativo/ComparativoPage';
import { ExplorarPage } from './pages/explorar/ExplorarPage';
import { ResumenPage } from './pages/resumen/ResumenPage';
import { UIKitPage } from './pages/UIKit/UIKitPage';

const router = createBrowserRouter([
  {
    element: <RootLayout />,
    children: [
      {
        element: <AppShell />,
        children: [
          { index: true, element: <Navigate to="/resumen" replace /> },
          { path: 'resumen', element: <ResumenPage /> },
          { path: 'comparativo', element: <ComparativoPage /> },
          { path: 'explorar', element: <ExplorarPage /> },
          { path: 'actualizar', element: <ActualizarPage /> },
          { path: '*', element: <NotFoundPage /> },
        ],
      },
      { path: 'ui-kit', element: <UIKitPage /> },
    ],
  },
]);

export function App() {
  return <RouterProvider router={router} />;
}
