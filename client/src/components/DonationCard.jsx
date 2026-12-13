import { MapPin, Clock3, Package, ArrowUpRight } from 'lucide-react';
export default function DonationCard({ donation, action, actionLabel='View details' }) {
  return <article className="donation-card">
    <div className="food-art"><span className="food-tag">{donation.foodType}</span><div className="food-emoji">{({ 'Prepared meal':'🍱','Fruits & vegetables':'🥑','Bakery':'🥐','Packaged food':'🥫','Groceries':'🥬','Other':'🍽️' })[donation.foodType] || '🍽️'}</div></div>
    <div className="donation-info"><div className="card-meta"><span className="status-dot"/> AVAILABLE <span className="posted">{new Date(donation.createdAt).toLocaleDateString()}</span></div><h3>{donation.title}</h3><p>{donation.description}</p><div className="donation-facts"><span><Package size={15}/>{donation.quantity} {donation.unit}</span><span><MapPin size={15}/>{donation.city}</span></div><div className="card-footer"><span><Clock3 size={15}/> Pick up by {new Date(donation.pickupBy).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})}</span><button className="text-action" onClick={action}>{actionLabel}<ArrowUpRight size={16}/></button></div></div>
  </article>;
}
