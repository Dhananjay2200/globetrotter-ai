import React, {useState} from 'react';
import {useDesk} from '../api/useDesk';
import {api, API_BASE} from '../../services/api';

export default function MediaPage() {
  const [search,setSearch]=useState('');
  const [missing,setMissing]=useState(false);
  const [offset,setOffset]=useState(0);
  const [busy,setBusy]=useState(null);
  const [message,setMessage]=useState('');
  const {data,error,refresh}=useDesk('media?' + new URLSearchParams({search,missing,offset}));
  async function replace(id) {
    setBusy(id);setMessage('');
    try {
      const r=await fetch(API_BASE+'/images/discover/'+id+'?count=1',{method:'POST',headers:{Authorization:'Bearer '+api.getStoredToken()}});
      if(!r.ok) throw new Error('Image search failed. The previous cover is unchanged.');
      const rows=await r.json();
      setMessage(rows.length ? 'Cover saved.' : 'No new licensed image available.');
      await refresh();
    } catch(e){setMessage(e.message);}
    finally{setBusy(null);}
  }
  return <section className="space-y-5">
    <h1 className="text-2xl font-bold">Travel photography</h1>
    <div className="flex gap-4 items-center flex-wrap">
      <input className="p-2 rounded-xl border bg-transparent" placeholder="Search article titles" aria-label="Search article titles" value={search} onChange={e=>{setSearch(e.target.value);setOffset(0);}}/>
      <label><input type="checkbox" checked={missing} onChange={e=>{setMissing(e.target.checked);setOffset(0);}}/> Missing covers</label>
      <button disabled={!offset} onClick={()=>setOffset(offset-24)}>Previous</button>
      <button disabled={data?.length!==24} onClick={()=>setOffset(offset+24)}>Next</button>
    </div>
    <p role="status">{error || message || (data ? data.length ? '' : 'No matching guides.' : 'Loading...')}</p>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{data?.map(item=>
      <article className="flex flex-col rounded-xl overflow-hidden border border-[var(--wt-line)]" key={item.id}>
        {item.image_url ? <img className="aspect-video object-cover" loading="lazy" alt={item.title} src={item.image_url}/> : <div className="aspect-video grid place-items-center bg-[var(--wt-mist)]">No cover</div>}
        <strong className="px-4 pt-4">{item.title}</strong>
        <small className="p-4 break-words">{item.attribution} {item.license_name}</small>
        <button className="m-4 mt-auto p-2 bg-[var(--wt-teal)] rounded-lg text-white" disabled={busy!==null} onClick={()=>replace(item.id)}>{busy===item.id?'Searching...':item.image_url?'Replace cover':'Find cover'}</button>
      </article>)}</div>
  </section>;
}
