// Lista de compras: lo añadido desde el catálogo (no lo que ya tienes), con medidas, precio y enlace.
import { activeLayout, useProject } from '../store/project';
import { Modal } from './Modal';

const euros = (n: number) =>
  n.toLocaleString('es-ES', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 });

export function ShoppingList({ onClose }: { onClose: () => void }) {
  const project = useProject((s) => s.project);
  const update = useProject((s) => s.updateItem);
  const items = activeLayout(project).placed.filter((i) => !i.owned);
  const total = items.reduce((t, i) => t + (i.price ?? 0), 0);
  return (
    <Modal title="Lista de compras" icon="cart" onClose={onClose}>
      <p className="note">
        Lo que has añadido del catálogo en «{activeLayout(project).name}». El precio y el enlace son
        opcionales.
      </p>
      {items.length ? (
        <table className="shop">
          <thead>
            <tr>
              <th>Mueble</th>
              <th>Medidas (cm)</th>
              <th>Precio (€)</th>
              <th>Enlace</th>
            </tr>
          </thead>
          <tbody>
            {items.map((i) => (
              <tr key={i.id}>
                <td>{i.name}</td>
                <td className="num">
                  {i.w} × {i.d} × {i.h}
                </td>
                <td>
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    inputMode="decimal"
                    aria-label={`Precio de ${i.name}`}
                    defaultValue={i.price ?? ''}
                    onBlur={(e) => {
                      const v = e.currentTarget.value;
                      const n = v === '' ? undefined : Math.max(0, Number(v));
                      if (n !== i.price && (n === undefined || Number.isFinite(n)))
                        update(i.id, { price: n });
                    }}
                  />
                </td>
                <td className="shop-link">
                  <input
                    type="url"
                    placeholder="https://…"
                    aria-label={`Enlace de ${i.name}`}
                    defaultValue={i.link ?? ''}
                    onBlur={(e) => {
                      const v = e.currentTarget.value.trim() || undefined;
                      if (v !== i.link) update(i.id, { link: v });
                    }}
                  />
                  {i.link && /^https?:\/\//.test(i.link) && (
                    <a href={i.link} target="_blank" rel="noreferrer noopener">
                      Abrir
                    </a>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}>Total</td>
              <td className="num">{euros(total)}</td>
              <td />
            </tr>
          </tfoot>
        </table>
      ) : (
        <p className="note">
          Aún no has añadido nada del catálogo. En la pestaña Muebles, «Añadir».
        </p>
      )}
    </Modal>
  );
}
