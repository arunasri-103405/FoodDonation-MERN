import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { ArrowLeft, CheckCircle2, ImagePlus, X } from 'lucide-react';
import api from '../services/api';

const initial = {
  title: '',
  description: '',
  foodType: 'Prepared meal',
  quantity: '',
  unit: 'servings',
  pickupAddress: '',
  city: '',
  pickupBy: ''
};
const allowedImageTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxImageSize = 5 * 1024 * 1024;
const maxImages = 3;

export default function NewDonation() {
  const [form, setForm] = useState(initial);
  const [images, setImages] = useState([]);
  const [previews, setPreviews] = useState([]);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    const imagePreviews = images.map(file => ({ file, url: URL.createObjectURL(file) }));
    setPreviews(imagePreviews);
    return () => imagePreviews.forEach(preview => URL.revokeObjectURL(preview.url));
  }, [images]);

  const change = event => setForm({ ...form, [event.target.name]: event.target.value });

  const selectImages = event => {
    const selected = Array.from(event.target.files || []);
    event.target.value = '';
    if (!selected.length) return;
    if (images.length + selected.length > maxImages) {
      setError('You can upload up to 3 images.');
      return;
    }
    if (selected.some(file => !allowedImageTypes.includes(file.type))) {
      setError('Images must be JPEG, PNG, or WEBP.');
      return;
    }
    if (selected.some(file => file.size > maxImageSize)) {
      setError('Each image must be 5 MB or smaller.');
      return;
    }
    setError('');
    setImages([...images, ...selected]);
  };

  const removeImage = index => {
    setImages(images.filter((_, imageIndex) => imageIndex !== index));
    setError('');
  };

  const submit = async event => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      const data = new FormData();
      const donation = {
        ...form,
        quantity: Number(form.quantity),
        pickupBy: new Date(form.pickupBy).toISOString()
      };
      Object.entries(donation).forEach(([key, value]) => data.append(key, String(value)));
      images.forEach(image => data.append('images', image));
      await api.post('/donations', data);
      navigate('/');
    } catch (err) {
      setError(err.response?.data?.message || 'Could not publish donation.');
    } finally {
      setBusy(false);
    }
  };

  return <>
    <button className="back-link" onClick={() => navigate(-1)}><ArrowLeft size={16}/> Back</button>
    <div className="page-title compact">
      <span className="eyebrow">GIVE FOOD A SECOND CHANCE</span>
      <h1>Share a donation.</h1>
      <p className="muted">A few details help the right people find and collect your food.</p>
    </div>
    <form className="form-card donation-form" onSubmit={submit}>
      <div className="form-section-title">
        <div><h3>Donation details</h3><p>Tell the community what you have available.</p></div>
        <CheckCircle2/>
      </div>
      <div className="form-grid">
        <label className="full">Donation title
          <input name="title" value={form.title} onChange={change} placeholder="e.g. Fresh vegetable lunch boxes" required maxLength="100"/>
        </label>
        <label className="full">Description
          <textarea name="description" value={form.description} onChange={change} placeholder="Describe the food, packaging and any useful details…" required maxLength="700" rows="4"/>
        </label>
        <label>Food category
          <select name="foodType" value={form.foodType} onChange={change}>
            {['Prepared meal', 'Fruits & vegetables', 'Bakery', 'Packaged food', 'Groceries', 'Other'].map(value => <option key={value}>{value}</option>)}
          </select>
        </label>
        <div className="quantity-row">
          <label>Quantity<input type="number" min="1" max="10000" name="quantity" value={form.quantity} onChange={change} placeholder="e.g. 25" required/></label>
          <label>Unit
            <select name="unit" value={form.unit} onChange={change}>
              <option>servings</option><option>kg</option><option>boxes</option><option>packets</option>
            </select>
          </label>
        </div>
        <label className="full">Pickup address
          <input name="pickupAddress" value={form.pickupAddress} onChange={change} placeholder="Street, area or landmark" required maxLength="250"/>
        </label>
        <label>City<input name="city" value={form.city} onChange={change} placeholder="e.g. Hyderabad" required/></label>
        <label>Pickup deadline
          <input type="datetime-local" name="pickupBy" value={form.pickupBy} onChange={change} min={new Date(Date.now() + 60000).toISOString().slice(0, 16)} required/>
        </label>
        <label className="full image-upload">Food photos (optional)
          <span className="image-upload-control"><ImagePlus size={17}/> Choose images
            <input type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={selectImages}/>
          </span>
          <span className="image-upload-hint">JPEG, PNG, or WEBP. Up to 3 images, 5 MB each.</span>
        </label>
        {previews.length > 0 && <div className="image-preview-grid full">
          {previews.map((preview, index) => <div className="image-preview" key={`${preview.file.name}-${index}`}>
            <img src={preview.url} alt={`Selected food image ${index + 1}`}/>
            <button type="button" className="remove-image" onClick={() => removeImage(index)} aria-label={`Remove image ${index + 1}`}><X size={15}/></button>
          </div>)}
        </div>}
      </div>
      {error && <div className="error-box">{error}</div>}
      <div className="form-actions">
        <span className="muted">Please only list safe, suitable food.</span>
        <button className="btn btn-primary" disabled={busy}>{busy ? 'Publishing…' : 'Publish donation'}</button>
      </div>
    </form>
  </>;
}
