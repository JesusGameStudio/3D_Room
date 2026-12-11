// Exportar (foto, plano en PDF), lista de compras y habitación nueva.
import { useState } from 'react';
import { useProject } from '../store/project';
import { exportPNG, printPlan } from './exportFiles';
import { Icon } from './icons';
import { NewRoomWizard } from './NewRoom';
import { ShoppingList } from './Shopping';

export function ExportTools() {
  const project = useProject((s) => s.project);
  const [open, setOpen] = useState<'shop' | 'new' | null>(null);
  const [msg, setMsg] = useState('');
  return (
    <>
      <div className="row wrap">
        <button
          title="Descargar una foto de la vista"
          onClick={async () =>
            setMsg((await exportPNG(project)) ? '' : 'No se pudo hacer la foto.')
          }
        >
          <Icon name="camera" size={18} /> Foto
        </button>
        <button
          title="Plano con medidas, para imprimir o guardar como PDF"
          onClick={() =>
            setMsg(printPlan(project) ? '' : 'El navegador ha bloqueado la ventana del plano.')
          }
        >
          <Icon name="file" size={18} /> Plano PDF
        </button>
        <button title="Lo que hay que comprar" onClick={() => setOpen('shop')}>
          <Icon name="cart" size={18} /> Compras
        </button>
      </div>
      {msg && <p className="warn">{msg}</p>}
      <button className="big" onClick={() => setOpen('new')}>
        <Icon name="home" size={22} />
        <span>
          <b>Habitación nueva</b>
          <small>Otra habitación desde cero, paso a paso</small>
        </span>
      </button>
      {open === 'shop' && <ShoppingList onClose={() => setOpen(null)} />}
      {open === 'new' && <NewRoomWizard onClose={() => setOpen(null)} />}
    </>
  );
}
