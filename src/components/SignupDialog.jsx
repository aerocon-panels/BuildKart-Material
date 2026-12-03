import { useState } from 'react';

export default function SignupDialog({ initialDetails, onSubmit, onClose }) {
  const [name, setName] = useState(initialDetails?.name || '');
  const [phone, setPhone] = useState(initialDetails?.phone || '');
  const [address, setAddress] = useState(initialDetails?.address || '');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    if (name.trim().length < 2) return setError('Please enter your name.');
    if (!/^\d{10}$/.test(phone)) return setError('Enter a valid 10-digit phone number.');
    setSaving(true);
    setError('');
    try {
      await onSubmit({ name: name.trim(), phone, address: address.trim() });
    } catch (submitError) {
      setError(submitError.message || 'Could not sign in. Please try again.');
      setSaving(false);
    }
  }

  return (
    <div className="signup-backdrop" role="dialog" aria-modal="true">
      <form className="signup-box" onSubmit={handleSubmit}>
        <h3>Customer account</h3>
        <input placeholder="Full name" value={name} maxLength={150} onChange={(e) => setName(e.target.value)} />
        <input
          placeholder="Phone number (10 digits)"
          inputMode="numeric"
          maxLength={10}
          value={phone}
          onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
        />
        <input
          placeholder="Location / site address (optional)"
          value={address}
          maxLength={300}
          onChange={(e) => setAddress(e.target.value)}
        />
        {error && <p className="signup-error">{error}</p>}
        <button type="submit" className="button button-primary" disabled={saving}>
          {saving ? 'Signing in…' : 'Continue as Customer'}
        </button>
        <button type="button" className="button button-outline" onClick={onClose}>Cancel</button>
      </form>
    </div>
  );
}