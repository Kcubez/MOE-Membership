import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { createPortal } from 'react-dom';
/** Keep multi-select menus in the dialog top layer, outside the form's scroll layout. */
export function FloatingPickerMenu({
  open,
  anchor,
  onClose,
  children,
}: {
  open: boolean;
  anchor: RefObject<HTMLButtonElement | null>;
  onClose: () => void;
  children: ReactNode;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  const [position, setPosition] = useState({
    top: 0,
    left: 0,
    width: 0,
    maxHeight: 320,
    transform: 'none',
  });
  useLayoutEffect(() => {
    if (!open) return;
    const place = () => {
      const rect = anchor.current?.getBoundingClientRect();
      if (!rect) return;
      const viewport = window.visualViewport;
      const top = viewport?.offsetTop || 0,
        bottom = top + (viewport?.height || innerHeight);
      const below = bottom - rect.bottom - 12,
        above = rect.top - top - 12,
        up = below < 220 && above > below;
      setPosition({
        top: up ? rect.top - 6 : rect.bottom + 6,
        left: Math.max(8, Math.min(rect.left, innerWidth - rect.width - 8)),
        width: Math.min(rect.width, innerWidth - 16),
        maxHeight: Math.max(80, Math.min(360, up ? above : below)),
        transform: up ? 'translateY(-100%)' : 'none',
      });
    };
    place();
    window.addEventListener('resize', place);
    document.addEventListener('scroll', place, true);
    window.visualViewport?.addEventListener('resize', place);
    return () => {
      window.removeEventListener('resize', place);
      document.removeEventListener('scroll', place, true);
      window.visualViewport?.removeEventListener('resize', place);
    };
  }, [open, anchor]);
  useEffect(() => {
    if (!open) return;
    menu.current
      ?.querySelector<HTMLInputElement>('input[type=search]')
      ?.focus({ preventScroll: true });
    const outside = (e: PointerEvent) => {
      if (
        !anchor.current?.contains(e.target as Node) &&
        !menu.current?.contains(e.target as Node)
      )
        close.current();
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopImmediatePropagation();
        close.current();
        anchor.current?.focus({ preventScroll: true });
      }
    };
    document.addEventListener('pointerdown', outside);
    window.addEventListener('keydown', escape, true);
    return () => {
      document.removeEventListener('pointerdown', outside);
      window.removeEventListener('keydown', escape, true);
    };
  }, [open, anchor]);
  if (!open) return null;
  return createPortal(
    <div
      ref={menu}
      className="c-combobox-menu c-admin-floating-menu"
      style={{ position: 'fixed', ...position, zIndex: 1000 }}
    >
      {children}
    </div>,
    anchor.current?.closest('dialog') ||
      anchor.current?.closest('.console-ui') ||
      document.body,
  );
}
