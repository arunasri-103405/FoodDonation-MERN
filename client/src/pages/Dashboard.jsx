import { useEffect,useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowUpRight, HeartHandshake, PackageCheck, ClipboardList, Plus, Search, Leaf } from 'lucide-react';
import api from '../services/api'; import { useAuth } from '../context/AuthContext'; import DonationCard from '../components/DonationCard';
export default function Dashboard(){
 const {user}=useAuth(); const [summary,setSummary]=useState({}); const [latest,setLatest]=useState([]); const [error,setError]=useState('');
 useEffect(()=>{api.get('/dashboard/summary').then(r=>setSummary(r.data.summary)).catch(e=>setError(e.response?.data?.message||'Could not load dashboard'));api.get('/donations').then(r=>setLatest(r.data.donations.slice(0,2))).catch(()=>{});},[]);
 const donor=user.role==='donor'; const stats=donor?[['Your donations',summary.totalDonations??'—',PackageCheck],['Available now',summary.availableDonations??'—',HeartHandshake],['Requests received',summary.requestsReceived??'—',ClipboardList]]:[['Available nearby',summary.availableDonations??'—',PackageCheck],['Your requests',summary.myRequests??'—',ClipboardList],['Approved requests',summary.approvedRequests??'—',HeartHandshake]];
 return <><div className="welcome-row"><div><span className="eyebrow">YOUR COMMUNITY DASHBOARD</span><h1>Hello, {user.name.split(' ')[0]} <span className="wave">✳</span></h1><p className="muted">{donor?'Your surplus can become someone’s next meal.':'Find good food and help make every meal count.'}</p></div>{donor?<Link className="btn btn-primary" to="/donations/new"><Plus size={17}/> Add a donation</Link>:<Link className="btn btn-primary" to="/discover"><Search size={17}/> Find food</Link>}</div>
 {error&&<div className="error-box">{error}</div>}<div className="stats-grid">{stats.map(([label,value,Icon])=><div className="stat-card" key={label}><div className="stat-top"><span>{label}</span><Icon size={19}/></div><strong>{value}</strong><small>Updated just now</small></div>)}</div>
 <div className="section-heading"><div><span className="eyebrow">FRESH OPPORTUNITIES</span><h2>Food waiting to be shared</h2></div><Link to="/discover" className="subtle-link">Explore all <ArrowUpRight size={16}/></Link></div>
 {latest.length?<div className="donation-grid">{latest.map(d=><DonationCard key={d._id} donation={d} action={()=>location.assign('/discover')}/>)}</div>:<div className="empty-state"><div className="empty-icon"><Leaf/></div><h3>Good things start here</h3><p>New food donations will show up here as your community shares.</p><Link to="/discover" className="subtle-link">Browse available food <ArrowUpRight size={16}/></Link></div>}
 <div className="impact-banner"><div className="impact-mark"><HeartHandshake size={25}/></div><div><b>Every rescued meal is a little more hope.</b><p>Thank you for being part of a more thoughtful food system.</p></div><span className="banner-leaf">✳</span></div>
 </>;
}
