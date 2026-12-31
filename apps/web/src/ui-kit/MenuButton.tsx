// CMP-026 MenuButton: a button with aria-haspopup="menu"; arrow keys move between menuitems, Escape closes and
// returns focus to the button (WAI-ARIA menu button pattern).
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactElement } from 'react';
import { Icon } from './Icon.tsx';

export interface MenuButtonProps {
  /** Accessible name of the button (an icon-only row menu, the Reps design-system artifact). */
  label: string;
  items: ReadonlyArray<{ label: string; onSelect: () => void; tone?: 'danger' }>;
  /** Sets aria-disabled and keeps the menu closed. */
  locked?: boolean;
}

export function MenuButton({ label, items, locked = false }: MenuButtonProps): ReactElement {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const menuId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([]);

  // The menu hangs from the button's right edge; a button near the left edge would push it off the screen.
  const menuRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;
    // Every rectangle is read before the first write, so opening forces one layout.
    const box = menu.getBoundingClientRect();
    // Near the page end the menu would open under the bottom bar (or off the screen): it flips above the button when
    // there is room there.
    const bar = document.querySelector('.nav')?.getBoundingClientRect();
    const floor = bar && bar.top > window.innerHeight / 2 ? bar.top : window.innerHeight;
    const above = buttonRef.current?.getBoundingClientRect().top ?? 0;
    if (box.left < 0) menu.dataset.align = 'start';
    if (box.bottom > floor && above >= box.height) menu.dataset.side = 'up';
  }, [open]);

  useEffect(() => {
    if (open) itemRefs.current[active]?.focus();
  }, [open, active]);

  // A press outside closes the menu and leaves focus where the press put it.
  const rootRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };
  const onMenuKey = (event: KeyboardEvent<HTMLDivElement>) => {
    const last = items.length - 1;
    const moves: Record<string, number> = {
      ArrowDown: active === last ? 0 : active + 1,
      ArrowUp: active === 0 ? last : active - 1,
      Home: 0,
      End: last,
    };
    if (event.key in moves) {
      event.preventDefault();
      setActive(moves[event.key] ?? 0);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      close();
    } else if (event.key === 'Tab') {
      // Focus goes to the button first; the browser's own Tab then moves on from there.
      close();
    }
  };

  return (
    <div
      ref={rootRef}
      className="menu-button"
      onBlur={(event) => {
        // Focus moved to another control. A null target (a press that focuses nothing) is left to the press handler, and
        // so is a focusable ancestor: WebKit moves focus there when a button is pressed, before its click arrives.
        const next = event.relatedTarget;
        if (next && !event.currentTarget.contains(next) && !next.contains(event.currentTarget)) setOpen(false);
      }}
    >
      <button
        ref={buttonRef}
        type="button"
        className="btn btn--text btn--icon"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-disabled={locked || undefined}
        aria-label={label}
        onClick={() => {
          if (locked) return;
          setActive(0);
          setOpen((o) => !o);
        }}
        onKeyDown={(event) => {
          if (locked) return;
          if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            setActive(event.key === 'ArrowDown' ? 0 : items.length - 1);
            setOpen(true);
          }
        }}
      >
        <Icon name="more-vertical" />
      </button>
      {open && !locked ? (
        <div ref={menuRef} id={menuId} role="menu" aria-label={label} className="menu" onKeyDown={onMenuKey}>
          {items.map((item, index) => (
            <button
              key={item.label}
              ref={(el) => {
                itemRefs.current[index] = el;
              }}
              type="button"
              role="menuitem"
              tabIndex={index === active ? 0 : -1}
              className={item.tone === 'danger' ? 'menu__item menu__item--danger' : 'menu__item'}
              onClick={() => {
                close();
                item.onSelect();
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
