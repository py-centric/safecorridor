import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Radio,
  Trash2,
  UserPlus,
} from 'lucide-react';
import type { LatLngPoint, TrustedContact } from '../types/safety';

interface TrustedCirclePanelProps {
  contacts: TrustedContact[];
  liveSharingEnabled: boolean;
  lastCheckInAt: string | null;
  userLocation: LatLngPoint;
  activeRouteName: string;
  onToggleLiveSharing: () => void;
  onToggleContactShare: (contactId: string) => void;
  onAddContact: (name: string, relationship: string, phone: string) => void;
  onRemoveContact: (contactId: string) => void;
  onSendCheckIn: () => void;
}

export const TrustedCirclePanel: React.FC<TrustedCirclePanelProps> = ({
  contacts,
  liveSharingEnabled,
  lastCheckInAt,
  userLocation,
  activeRouteName,
  onToggleLiveSharing,
  onToggleContactShare,
  onAddContact,
  onRemoveContact,
  onSendCheckIn,
}) => {
  const [name, setName] = useState('');
  const [relationship, setRelationship] = useState('');
  const [phone, setPhone] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const activeSharersCount = contacts.filter((c) => c.shareEnabled).length;

  const handleCopyShareLink = async () => {
    const link = `${window.location.origin}/?track=live&lat=${userLocation.lat.toFixed(4)}&lng=${userLocation.lng.toFixed(4)}`;
    try {
      await navigator.clipboard.writeText(link);
    } catch {
      // Clipboard API may be unavailable in restricted contexts
    }
    setCopiedLink(true);
    window.setTimeout(() => setCopiedLink(false), 2000);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !phone.trim()) {
      setFormError('Contact name and phone number are required.');
      return;
    }
    onAddContact(
      name.trim(),
      relationship.trim() || 'Trusted Contact',
      phone.trim()
    );
    setName('');
    setRelationship('');
    setPhone('');
    setFormError(null);
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-base font-semibold text-white">
          Trusted Circle Live Sharing
        </h2>
        <p className="text-xs text-slate-400 mt-1 leading-relaxed">
          Share real-time route progress and GPS coordinates with family or
          emergency responders. Consent is revocable at any time.
        </p>
      </div>

      {/* Revocable Active Location Sharing Control */}
      <div className="p-4 rounded-xl bg-[#0D1526] border border-slate-800 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="text-sm font-semibold text-white">
              Active Location Sharing
            </div>
            <div className="text-xs text-slate-400 mt-0.5 tabular-nums">
              {liveSharingEnabled
                ? `Broadcasting to ${activeSharersCount} ${activeSharersCount === 1 ? 'contact' : 'contacts'} · ${activeRouteName}`
                : 'Paused - location not shared unless Panic is triggered'}
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={liveSharingEnabled}
            aria-label="Toggle active location sharing with trusted circle"
            onClick={onToggleLiveSharing}
            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border transition-colors cursor-pointer ${
              liveSharingEnabled
                ? 'bg-emerald-600 border-emerald-400'
                : 'bg-slate-800 border-slate-600'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                liveSharingEnabled ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
          <button
            type="button"
            onClick={onSendCheckIn}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600/20 border border-emerald-500/40 text-xs font-medium text-emerald-300 hover:bg-emerald-600/30 transition-colors cursor-pointer"
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Check In Safe</span>
          </button>
          <button
            type="button"
            onClick={handleCopyShareLink}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" aria-hidden="true" />
            <span>{copiedLink ? 'Tracking Link Copied' : 'Copy Live Link'}</span>
          </button>
        </div>

        {lastCheckInAt && (
          <div className="text-xs text-emerald-300/90 flex items-center gap-1.5">
            <Radio className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
            <span>Safety check-in sent at {lastCheckInAt}</span>
          </div>
        )}
      </div>

      {/* Contact List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-slate-400">
          <span>Trusted Contacts ({contacts.length})</span>
          <span>Auto-alerted on Panic</span>
        </div>

        {contacts.length === 0 ? (
          <div className="p-4 rounded-xl bg-[#0D1526] border border-slate-800 text-xs text-slate-400 text-center">
            No trusted contacts added yet. Add someone below so your Panic button
            and trip sharing have recipients.
          </div>
        ) : (
          <div className="divide-y divide-slate-800 border border-slate-800 rounded-xl bg-[#0D1526]">
            {contacts.map((contact) => (
              <div
                key={contact.id}
                className="p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">
                    {contact.name}
                  </div>
                  <div className="text-xs text-slate-400 mt-0.5">
                    {contact.relationship} ·{' '}
                    <span className="font-mono tabular-nums">
                      {contact.phone}
                    </span>
                  </div>
                  <div
                    className={`text-[11px] mt-1 font-medium ${
                      contact.status === 'alerted'
                        ? 'text-red-400'
                        : contact.shareEnabled && liveSharingEnabled
                          ? 'text-emerald-400'
                          : 'text-slate-500'
                    }`}
                  >
                    {contact.status === 'alerted'
                      ? 'Emergency Alert Sent'
                      : contact.shareEnabled && liveSharingEnabled
                        ? 'Tracking Live'
                        : 'Standby'}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleContactShare(contact.id)}
                    aria-label={`Toggle location sharing for ${contact.name}`}
                    className={`px-2.5 py-1.5 rounded-md text-xs font-medium border transition-colors cursor-pointer ${
                      contact.shareEnabled
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {contact.shareEnabled ? 'Sharing' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRemoveContact(contact.id)}
                    aria-label={`Remove ${contact.name} from trusted circle`}
                    className="p-1.5 rounded-md text-slate-400 hover:text-red-400 hover:bg-slate-800 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Trusted Contact Form */}
      <form
        onSubmit={handleSubmit}
        className="pt-4 border-t border-slate-800 space-y-3"
      >
        <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
          <UserPlus className="w-3.5 h-3.5 text-amber-400" aria-hidden="true" />
          <span>Add Trusted Contact</span>
        </div>

        {formError && (
          <div
            role="alert"
            className="px-3 py-2 rounded-lg bg-red-950/60 border border-red-500/40 text-xs text-red-200"
          >
            {formError}
          </div>
        )}

        <div>
          <label
            htmlFor="contact-name"
            className="block text-xs text-slate-400 mb-1"
          >
            Full Name
          </label>
          <input
            id="contact-name"
            type="text"
            value={name}
            onChange={(e) => {
              setName(e.target.value);
              if (formError) setFormError(null);
            }}
            placeholder="e.g., Thabo Sithole"
            className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label
              htmlFor="contact-relationship"
              className="block text-xs text-slate-400 mb-1"
            >
              Relationship
            </label>
            <input
              id="contact-relationship"
              type="text"
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              placeholder="e.g., Sister"
              className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div>
            <label
              htmlFor="contact-phone"
              className="block text-xs text-slate-400 mb-1"
            >
              Phone Number
            </label>
            <input
              id="contact-phone"
              type="tel"
              value={phone}
              onChange={(e) => {
                setPhone(e.target.value);
                if (formError) setFormError(null);
              }}
              placeholder="+27 82 555 0110"
              className="w-full rounded-lg bg-[#0B1120] border border-slate-700 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          className="w-full px-4 py-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-white transition-colors cursor-pointer"
        >
          Add to Trusted Circle
        </button>
      </form>
    </div>
  );
};
