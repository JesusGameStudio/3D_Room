import { useEffect, type ReactNode } from 'react';
import { Icon, IconButton, type IconName } from './icons';

/** Ventana encima de todo; se cierra con Esc, con la X o pulsando fuera. */
export function Modal({
  title,
  icon,
  onClose,
  wide,
  children,
}: {
  title: string;
  icon: IconName;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    const k = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onClose]);
  return (
    <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={onClose}>
      <div className={`modal-box${wide ? '' : ' narrow'}`} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2>
            <Icon name={icon} /> {title}
          </h2>
          <IconButton icon="close" label="Cerrar" onClick={onClose} />
        </div>
        {children}
      </div>
    </div>
  );
}
