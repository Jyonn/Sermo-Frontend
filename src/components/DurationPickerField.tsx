import {useEffect,useId,useLayoutEffect,useRef,useState} from 'react';
import {BottomSheet} from './BottomSheet';
import {useI18n} from '../lib/language';
import './DurationPickerField.css';

const wheelRowHeight = 44;
const wheelKeySteps: Record<string, number> = { ArrowDown: 1, ArrowUp: -1, PageDown: 5, PageUp: -5 };

export function DurationWheel({ label, values, value, onChange, format }: {
  label: string;
  values: number[];
  value: number;
  onChange: (value: number) => void;
  format?: (value: number) => string;
}) {
  const root = useRef<HTMLDivElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>();
  const scrolling = useRef(false);
  const id = useId();
  const selectedIndex = Math.max(0, values.indexOf(value));
  const clampIndex = (index: number) => Math.max(0, Math.min(values.length - 1, index));

  useLayoutEffect(() => {
    if (!scrolling.current) root.current?.scrollTo({ top: selectedIndex * wheelRowHeight, behavior: "instant" });
  }, [selectedIndex, values.length]);
  useEffect(() => () => clearTimeout(timer.current), []);

  function select(index: number) {
    clearTimeout(timer.current);
    scrolling.current = false;
    root.current?.scrollTo({ top: index * wheelRowHeight, behavior: "instant" });
    onChange(values[index]);
  }

  return <div className="duration-wheel">
    <span>{label}</span>
    <div ref={root} className="duration-wheel-scroll" role="listbox" aria-label={label} tabIndex={0}
      aria-activedescendant={`${id}-${value}`}
      onScroll={event => {
        const index = clampIndex(Math.round(event.currentTarget.scrollTop / wheelRowHeight));
        scrolling.current = true;
        clearTimeout(timer.current);
        timer.current = setTimeout(() => { scrolling.current = false; }, 140);
        if (values[index] !== value) onChange(values[index]);
      }}
      onKeyDown={event => {
        const step = wheelKeySteps[event.key];
        if (!step && event.key !== "Home" && event.key !== "End") return;
        event.preventDefault();
        const index = event.key === "Home" ? 0 : event.key === "End" ? values.length - 1 : clampIndex(selectedIndex + step);
        select(index);
      }}>
      {values.map((option, index) => (
        <button type="button" role="option" tabIndex={-1} id={`${id}-${option}`} aria-selected={value === option}
          key={option} onClick={() => select(index)}>
          {format ? format(option) : String(option).padStart(2, "0")}
        </button>
      ))}
    </div>
  </div>;
}

export function DurationPickerField({label,value,onChange,disabled=false}:{label:string;value:number;onChange:(slots:number)=>void;disabled?:boolean}){
  const {t}=useI18n();const [open,setOpen]=useState(false),[draft,setDraft]=useState(value);
  const hours=Math.floor(draft/2),minutes=draft%2*30;
  return <><button className="duration-field" type="button" disabled={disabled} onClick={()=>{setDraft(value);setOpen(true);}}><span>{label}</span><strong>{Math.floor(value/2)}<small>{t('researchFlow.hourShort')}</small>{value%2?<>30<small>{t('researchFlow.minuteShort')}</small></>:null}</strong><span className="material-symbols-outlined" aria-hidden="true">unfold_more</span></button><BottomSheet open={open} title={label} onClose={()=>setOpen(false)} className="selection-sheet"><div className="duration-picker-wheels"><DurationWheel label={t('researchFlow.hourShort')} values={Array.from({length:25},(_,i)=>i)} value={hours} onChange={hour=>setDraft(Math.min(48,hour*2+minutes/30))}/><DurationWheel label={t('researchFlow.minuteShort')} values={hours===24?[0]:[0,30]} value={minutes} onChange={minute=>setDraft(hours*2+minute/30)}/></div><footer className="duration-picker-footer"><span>{t('researchFlow.halfHourHint')}</span><button type="button" className="button" onClick={()=>{onChange(draft);setOpen(false);}}>{t('common.done')}</button></footer></BottomSheet></>;
}
