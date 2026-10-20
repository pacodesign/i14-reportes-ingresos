import { Button, EmptyState, Tile } from '@ds/index';
import { usePageTitle } from '../../shared/usePageTitle';

export function NotFoundPage() {
  usePageTitle('Página no encontrada');
  return (
    <Tile>
      <EmptyState
        headingLevel={2}
        icon="search_off"
        title="No encontramos esta página"
        description="Revisa la dirección o vuelve al resumen ejecutivo."
        action={<Button href="/resumen">Ir al resumen</Button>}
      />
    </Tile>
  );
}
