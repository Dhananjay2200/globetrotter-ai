import { useEffect, useId, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export default function TravelSelect({ label, icon: Icon, options, value, onChange }) {
  const id = useId();
  const root = useRef(null);
  const list = useRef(null);
  const typed = useRef({ text: '', time: 0 });
  const selected = Math.max(0, options.findIndex(([key]) => key === value));
  const [index, setIndex] = useState(null);
  const open = index !== null;
  const active = Math.min(index ?? selected, options.length - 1);

  useEffect(() => {
    if (!open) return;
    const outside = e => { if (!root.current?.contains(e.target)) setIndex(null); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  useEffect(() => {
    if (open) list.current?.children[active]?.scrollIntoView({block:'nearest'});
  }, [active, open]);

  function choose(i) {
    setIndex(null);
    onChange(options[i][0]);
  }

  function keyDown(e) {
    if (e.key === 'Tab') { setIndex(null); return; }
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    switch (e.key) {
      case 'Escape': setIndex(null); break;
      case 'Enter': case ' ': open ? choose(active) : setIndex(selected); break;
      case 'Home': setIndex(0); break;
      case 'End': setIndex(options.length - 1); break;
      case 'ArrowDown': setIndex(Math.min(active + 1, options.length - 1)); break;
      case 'ArrowUp': setIndex(Math.max(0, active - 1)); break;
      default: {
        if (e.key.length !== 1) return;
        const time = Date.now();
        const text = (time - typed.current.time < 700 ? typed.current.text : '') + e.key.toLowerCase();
        typed.current = { time, text };
        const match = options.findIndex(([,name]) => name.toLowerCase().startsWith(text));
        if (match >= 0) setIndex(match);
      }
    }
    e.preventDefault();
  }

  return <div className="travel-select" ref={root}>
    <button type="button" role="combobox" aria-label={label} aria-expanded={open}
      aria-controls={open ? id : undefined} aria-activedescendant={open ? id + '-' + active : undefined}
      className="travel-trigger" onClick={() => setIndex(open ? null : selected)}
      onKeyDown={keyDown} onBlur={() => setIndex(null)}>
      <Icon size={15}/><span>{options[selected][1]}</span><ChevronDown size={14}/>
    </button>
    {open && <ul ref={list} id={id} role="listbox" aria-label={label} className="travel-options">
      {options.map(([key,name], i) => <li role="option" key={key} id={id + '-' + i}
        aria-selected={key === value} data-active={active === i}
        onMouseDown={e => e.preventDefault()} onClick={() => choose(i)}>
        {name}{key === value && <Check size={16}/>}
      </li>)}
    </ul>}
  </div>;
}
