import type { ResearchMember, ResearchResource } from './research';

export function formatResourceSize(bytes:number|null) {
  if(!bytes)return '0 B';
  const unit=bytes>=1024**3?'GB':bytes>=1024**2?'MB':bytes>=1024?'KB':'B';
  const divisor={B:1,KB:1024,MB:1024**2,GB:1024**3}[unit];
  return `${new Intl.NumberFormat(undefined,{maximumFractionDigits:1}).format(bytes/divisor)} ${unit}`;
}
export function resourceHost(url?:string|null){try{return new URL(url||'').hostname;}catch{return '';}}
export function resourceFileLabel(name:string){return name.includes('.')?name.split('.').pop()!.slice(0,6).toUpperCase():'FILE';}
export function visibleResources(items:ResearchResource[],parent:number|null,query:string,kind:string,sort:string, members:ResearchMember[]=[]) {
  const words = query.toLocaleLowerCase().trim().split(/\s+/).filter(Boolean);
  const authors = new Map(members.map(member => [member.id, member.name]));
  const folders = new Map(items.filter(row => row.kind === 'folder').map(row => [row.id, row]));
  return items.filter(item => {
    if (kind !== 'all' && item.kind !== kind) return false;
    if (!words.length) return item.parent_id === parent;
    const folder = item.parent_id && folders.get(item.parent_id);
    const ancestor = folder && folder.parent_id && folders.get(folder.parent_id);
    const text = [item.name, item.url, authors.get(item.creator_id), folder && folder.name, ancestor && ancestor.name].join(' ').toLocaleLowerCase();
    return words.every(word => text.includes(word));
  })
    .sort((a,b)=>sort==='name'?a.name.localeCompare(b.name):b.created_at.localeCompare(a.created_at)||b.id-a.id);
}

export function resourcePath(items:ResearchResource[],parent:number|null) {
  const path:ResearchResource[]=[],seen=new Set<number>();
  let current=items.find(item=>item.id===parent);
  while(current&&!seen.has(current.id)) {
    seen.add(current.id);
    path.unshift(current);
    const next=current.parent_id;
    current=items.find(item=>item.id===next);
  }
  return path;
}


export function moveDestinations(items: ResearchResource[], entry: ResearchResource) {
  const hasFolders = entry.kind === "folder" && items.some(row => row.parent_id === entry.id && row.kind === "folder");
  const folders = items.filter(row => row.kind === "folder" && row.id !== entry.id &&
    (entry.kind !== "folder" || (!hasFolders && !row.parent_id)));
  return folders.map(row => ({
    value: String(row.id),
    label: resourcePath(items, row.id).map(item => item.name).join(" / "),
  })).sort((a,b) => a.label.localeCompare(b.label));
}

