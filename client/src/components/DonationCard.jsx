import { useState } from 'react';
import { MapPin, Clock3, Package, ArrowUpRight, Pencil, Ban, Trash2 } from 'lucide-react';
import api, { getImageUrl } from '../services/api';
import DonationEditDialog from './DonationEditDialog';
export default function DonationCard({ donation, action, actionLabel='View details', actionDisabled=false, statusBadge, user, onChanged }) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const ownerId = typeof donation.donor === 'object' ? donation.donor?._id : donation.donor;
  const userId = user?._id || user?.id;
  const isOwner = user?.role === 'donor' && ownerId && userId && String(ownerId) === String(userId);
  const canManage = isOwner && donation.status === 'available';

  const manage = async (endpoint, method, prompt) => {
    if (!window.confirm(prompt)) return;
    setError('');
    setBusy(true);
    try {
      await api.request({ url: endpoint, method });
      await onChanged?.();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not update donation.');
    } finally {
      setBusy(false);
    }
  };

  return <article className="donation-card">
    <div className={`food-art${donation.images?.length ? ' has-image' : ''}`}><span className="food-tag">{donation.foodType}</span>{donation.images?.length ? <img className="food-image" src={getImageUrl(donation.images[0])} alt={donation.title}/> : <div className="food-emoji">{({ 'Prepared meal':'🍱','Fruits & vegetables':'🥑','Bakery':'🥐','Packaged food':'🥫','Groceries':'🥬','Other':'🍽️' })[donation.foodType] || '🍽️'}</div>}</div>
    <div className="donation-info"><div className="card-meta"><span className={`status-dot${donation.status !== 'available' ? ' status-dot-muted' : ''}`}/> {donation.status?.toUpperCase() || 'AVAILABLE'} <span className="posted">{new Date(donation.createdAt).toLocaleDateString()}</span></div><h3>{donation.title}</h3>{statusBadge&&<span className="request-status-badge" role="status">{statusBadge}</span>}<p>{donation.description}</p><div className="donation-facts"><span><Package size={15}/>{donation.quantity} {donation.unit}</span><span><MapPin size={15}/>{donation.city}</span></div><div className="card-footer"><span><Clock3 size={15}/> Pick up by {new Date(donation.pickupBy).toLocaleString([], {dateStyle:'medium',timeStyle:'short'})}</span><button className="text-action" onClick={action} disabled={actionDisabled}>{actionLabel}<ArrowUpRight size={16}/></button></div>
      {isOwner && <div className="donation-actions">
        {canManage && <>
          <button className="text-action" onClick={() => setEditing(true)} disabled={busy}><Pencil size={14}/> Edit</button>
          <button className="text-action action-cancel" onClick={() => manage(`/donations/${donation._id}/cancel`, 'post', 'Cancel this donation? It will no longer be available to recipients.')} disabled={busy}><Ban size={14}/> Cancel</button>
        </>}
        <button className="text-action action-delete" onClick={() => manage(`/donations/${donation._id}/permanent`, 'delete', 'Permanently delete this donation and its request history? This cannot be undone.')} disabled={busy}><Trash2 size={14}/> Delete</button>
      </div>}
      {error && <div className="error-box">{error}</div>}
    </div>
    {editing && <DonationEditDialog donation={donation} onClose={() => setEditing(false)} onSaved={onChanged || (() => Promise.resolve())}/>}
  </article>;
}
