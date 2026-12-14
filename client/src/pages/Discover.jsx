import { useEffect,useRef,useState } from 'react';
import { Search, MapPin, X } from 'lucide-react';
import api from '../services/api'; import { useAuth } from '../context/AuthContext'; import DonationCard from '../components/DonationCard';
import { getRequestCardState } from '../utils/requestStatus';
export default function Discover(){
 const {user}=useAuth();const [items,setItems]=useState([]);const [q,setQ]=useState('');const [city,setCity]=useState('');const [error,setError]=useState('');const [notice,setNotice]=useState('');const [requestStatuses,setRequestStatuses]=useState({});const [submittingIds,setSubmittingIds]=useState(()=>new Set());
 const searchTimer=useRef(null);const searchSequence=useRef(0);
 const load=(filters={q,city})=>{
  const sequence=++searchSequence.current;
  return api.get('/donations',{params:filters}).then(r=>{
   if(sequence===searchSequence.current){setItems(r.data.donations);setError('');}
  }).catch(e=>{
   if(sequence===searchSequence.current)setError(e.response?.data?.message||'Could not load donations');
  });
 };
 const cancelScheduledSearch=()=>{if(searchTimer.current){clearTimeout(searchTimer.current);searchTimer.current=null;}};
 const searchNow=(filters={q,city})=>{cancelScheduledSearch();return load(filters);};
 const scheduleSearch=filters=>{cancelScheduledSearch();searchTimer.current=setTimeout(()=>{searchTimer.current=null;load(filters);},300);};
 const clearFilters=()=>{setQ('');setCity('');setError('');searchNow({q:'',city:''});};
 const hasActiveFilters=Boolean(q.trim()||city.trim());
 useEffect(()=>{load();},[]);
 useEffect(()=>()=>cancelScheduledSearch(),[]);
 useEffect(()=>{
  if(user?.role!=='recipient')return;
  let active=true;
  api.get('/requests/mine').then(r=>{
   if(!active)return;
   const statuses={};
   for(const request of r.data.requests){
    const donationId=request.donation?._id;
    if(donationId)statuses[donationId]=request.status;
   }
   setRequestStatuses(current=>({...statuses,...current}));
  }).catch(e=>{if(active)setError(e.response?.data?.message||'Could not load your existing requests');});
  return()=>{active=false;};
 },[user?.role]);
 const request=async id=>{
  if(user?.role!=='recipient'||submittingIds.has(id))return;
  setError('');setNotice('');
  setSubmittingIds(current=>new Set(current).add(id));
  try{
   await api.post(`/donations/${id}/requests`,{message:'I would like to collect this donation.'});
   setRequestStatuses(current=>({...current,[id]:'pending'}));
   setNotice('Request sent! You can track it in My requests.');
  }catch(e){setError(e.response?.data?.message||'Could not send request.');}
  finally{setSubmittingIds(current=>{const next=new Set(current);next.delete(id);return next;});}
 };
 return <><div className="page-title"><span className="eyebrow">COMMUNITY FOOD BOARD</span><h1>Discover good food.</h1><p className="muted">Find surplus food shared by people and businesses around your community.</p></div><div className="search-panel"><div className="search-field"><Search/><input aria-label="Search donations by food or description" value={q} onChange={e=>{const value=e.target.value;setQ(value);scheduleSearch({q:value,city});}} onKeyDown={e=>e.key==='Enter'&&searchNow()} placeholder="Search meals, groceries, bakery…"/></div><div className="search-field city-field"><MapPin/><input aria-label="Filter donations by city" value={city} onChange={e=>{const value=e.target.value;setCity(value);scheduleSearch({q,city:value});}} onKeyDown={e=>e.key==='Enter'&&searchNow()} placeholder="City"/></div><button className="btn btn-primary" onClick={()=>searchNow()}>Search</button>{hasActiveFilters&&<button className="btn btn-outline" onClick={clearFilters}><X size={16}/> Clear filters</button>}</div>{notice&&<div className="success-box">{notice}</div>}{error&&<div className="error-box">{error}</div>}<div className="results-line"><b>{items.length} available {items.length===1?'donation':'donations'}</b><span>Newest first</span></div>{items.length?<div className="donation-grid">{items.map(d=>{const isRecipient=user?.role==='recipient';const state=getRequestCardState(requestStatuses[d._id],submittingIds.has(d._id));return <DonationCard key={d._id} donation={d} user={user} onChanged={load} action={()=>isRecipient?request(d._id):setNotice('You are signed in as a donor. Switch to a recipient account to request food.')} actionLabel={isRecipient?state.label:'Details'} actionDisabled={isRecipient&&state.disabled} statusBadge={isRecipient?state.badge:null}/>;})}</div>:<div className="empty-state"><div className="empty-icon"><Search/></div><h3>No donations found</h3><p>Try a different search or check back soon.</p></div>}</>;
}
