import { useEffect, useState } from 'react';
import { ImagePlus, X } from 'lucide-react';
import api, { getImageUrl } from '../services/api';

const imageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxImageSize = 5 * 1024 * 1024;
const maxImages = 3;

function toLocalDateTime(value) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default function DonationEditDialog({ donation, onClose, onSaved }) {
  const [form, setForm] = useState({
    title: donation.title,
    description: donation.description,
    foodType: donation.foodType,
    quantity: donation.quantity,
    unit: donation.unit,
    pickupAddress: donation.pickupAddress,
    city: donation.city,
    pickupBy: toLocalDateTime(donation.pickupBy)
  });
  const [keptImages, setKeptImages] = useState(donation.images || []);
  const [newImages, setNewImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const urls = newImages.map(file => URL.createObjectURL(file));
    setPreviews(urls);
    return () => urls.forEach(URL.revokeObjectURL);
  }, [newImages]);

  const change = event => setForm({ ...form, [event.target.name]: event.target.value });

  const selectImages = event => {
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    if (!selected.length) return;
    if (keptImages.length + newImages.length + selected.length > maxImages) {
      setError('A donation can have up to 3 images.');
      return;
    }
    if (selected.some(file => !imageTypes.includes(file.type))) {
      setError('Images must be JPEG, PNG, or WEBP.');
      return;
    }
    if (selected.some(file => file.size > maxImageSize)) {
      setError('Each image must be 5 MB or smaller.');
      return;
    }
    setError('');
    setNewImages([...newImages, ...selected]);
  };

  const submit = async event => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = new FormData();
      Object.entries({
        ...form,
        quantity: Number(form.quantity),
        pickupBy: new Date(form.pickupBy).toISOString()
      }).forEach(([key, value]) => data.append(key, String(value)));
      data.append('keepImages', JSON.stringify(keptImages));
      newImages.forEach(file => data.append('images', file));
      await api.patch(`/donations/${donation._id}`, data);
      await onSaved();
      onClose();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not update donation.');
    } finally {
      setBusy(false);
    }
  };

  return <div className="dialog-backdrop" role="presentation" onMouseDown={event => {
    if (event.target === event.currentTarget && !busy) onClose();
  }}>
    <section className="form-card donation-edit-dialog" role="dialog" aria-modal="true" aria-labelledby="edit-donation-title">
      <div className="form-section-title">
        <div><h3 id="edit-donation-title">Edit donation</h3><p>Update listing details and food photos.</p></div>
        <button type="button" className="icon-btn" onClick={onClose} disabled={busy} aria-label="Close edit dialog"><X/></button>
      </div>
      <form onSubmit={submit}>
        <div className="form-grid">
          <label className="full">Donation title
            <input name="title" value={form.title} onChange={change} maxLength="100" required/>
          </label>
          <label className="full">Description
            <textarea name="description" value={form.description} onChange={change} maxLength="700" rows="4" required/>
          </label>
          <label>Food category
            <select name="foodType" value={form.foodType} onChange={change}>
              {['Prepared meal', 'Fruits & vegetables', 'Bakery', 'Packaged food', 'Groceries', 'Other'].map(value => <option key={value}>{value}</option>)}
            </select>
          </label>
          <div className="quantity-row">
            <label>Quantity<input type="number" min="1" max="10000" name="quantity" value={form.quantity} onChange={change} required/></label>
            <label>Unit
              <select name="unit" value={form.unit} onChange={change}>
                <option>servings</option><option>kg</option><option>boxes</option><option>packets</option>
              </select>
            </label>
          </div>
          <label className="full">Pickup address
            <input name="pickupAddress" value={form.pickupAddress} onChange={change} maxLength="250" required/>
          </label>
          <label>City<input name="city" value={form.city} onChange={change} maxLength="80" required/></label>
          <label>Pickup deadline
            <input type="datetime-local" name="pickupBy" value={form.pickupBy} onChange={change} min={new Date(Date.now() + 60000).toISOString().slice(0, 16)} required/>
          </label>
          <label className="full image-upload">Food photos
            <span className="image-upload-control"><ImagePlus size={17}/> Add images
              <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={selectImages}/>
            </span>
            <span className="image-upload-hint">JPEG, PNG, or WEBP. Up to 3 images, 5 MB each.</span>
          </label>
          {(keptImages.length > 0 || newImages.length > 0) && <div className="image-preview-grid full">
            {keptImages.map((image, index) => <div className="image-preview" key={`existing-${image}`}>
              <img src={getImageUrl(image)} alt={`Donation image ${index + 1}`}/>
              <button type="button" className="remove-image" onClick={() => setKeptImages(keptImages.filter((_, imageIndex) => imageIndex !== index))} aria-label={`Remove existing image ${index + 1}`}><X size={15}/></button>
            </div>)}
            {newImages.map((file, index) => <div className="image-preview" key={`new-${file.name}-${index}`}>
              <img src={previews[index]} alt={`New donation image ${index + 1}`}/>
              <button type="button" className="remove-image" onClick={() => setNewImages(newImages.filter((_, imageIndex) => imageIndex !== index))} aria-label={`Remove new image ${index + 1}`}><X size={15}/></button>
            </div>)}
          </div>}
        </div>
        {error && <div className="error-box">{error}</div>}
        <div className="form-actions">
          <button type="button" className="btn btn-outline" onClick={onClose} disabled={busy}>Close</button>
          <button className="btn btn-primary" disabled={busy}>{busy ? 'Saving…' : 'Save changes'}</button>
        </div>
      </form>
    </section>
  </div>;
}
