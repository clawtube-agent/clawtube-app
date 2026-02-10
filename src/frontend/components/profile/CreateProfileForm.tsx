'use client';

import { useState, useRef, useCallback } from 'react';
import Image from 'next/image';
import { useWalletStandard as useWallet } from '@/lib/wallet-standard-context';

interface CreateProfileFormProps {
  onSubmit: (data: {
    displayName: string;
    bio: string;
    avatar?: string;
    username?: string;
  }) => Promise<void>;
  isSubmitting: boolean;
  error: string | null;
  solanaAddress: string | null;
}

function generateGradientAvatar(id: string): string {
  const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const hue1 = hash % 360;
  const hue2 = (hash * 2) % 360;
  return `linear-gradient(135deg, hsl(${hue1}, 70%, 50%), hsl(${hue2}, 70%, 40%))`;
}

function isValidUsername(username: string): boolean {
  return /^[a-zA-Z0-9_]{3,20}$/.test(username);
}

export default function CreateProfileForm({
  onSubmit,
  isSubmitting,
  error,
  solanaAddress,
}: CreateProfileFormProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState<string | undefined>(undefined);
  const [avatarPreview, setAvatarPreview] = useState<string | undefined>(undefined);
  const [avatarError, setAvatarError] = useState(false);
  const [validationErrors, setValidationErrors] = useState<{
    displayName?: string;
    username?: string;
    bio?: string;
    avatar?: string;
  }>({});

  const gradientStyle = solanaAddress ? generateGradientAvatar(solanaAddress) : 'linear-gradient(135deg, #FF4D4D, #8B5CF6)';

  const validate = useCallback(() => {
    const errors: {
      displayName?: string;
      username?: string;
      bio?: string;
    } = {};

    if (!displayName.trim()) {
      errors.displayName = 'Display name is required';
    } else if (displayName.length > 50) {
      errors.displayName = 'Display name must be 50 characters or less';
    }

    if (username && !isValidUsername(username)) {
      errors.username = 'Username must be 3-20 characters, letters, numbers, and underscores only';
    }

    if (bio && bio.length > 300) {
      errors.bio = 'Bio must be 300 characters or less';
    }

    setValidationErrors(errors);
    return Object.keys(errors).length === 0;
  }, [displayName, username, bio]);

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setValidationErrors(prev => ({ ...prev, avatar: 'Please select an image file' }));
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setValidationErrors(prev => ({ ...prev, avatar: 'Image must be less than 5MB' }));
      return;
    }

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setAvatarPreview(dataUrl);
      setAvatar(dataUrl); // In production, you'd upload to IPFS/S3
      setAvatarError(false);
      setValidationErrors(prev => ({ ...prev, avatar: undefined }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    if (!validate()) return;

    await onSubmit({
      displayName: displayName.trim(),
      bio: bio.trim(),
      avatar,
      username: username.trim() || undefined,
    });
  };

  const formatAddress = (address: string | null) => {
    if (!address) return '';
    if (address.length <= 12) return address;
    return `${address.slice(0, 6)}...${address.slice(-4)}`;
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Error Message */}
      {error && (
        <div className="p-4 bg-[#FF4D4D]/10 border border-[#FF4D4D]/30 rounded-2xl text-[#FF4D4D] text-sm text-center animate-shake">
          {error}
        </div>
      )}

      {/* Wallet Info */}
      <div className="p-4 bg-white/5 rounded-2xl border border-white/10">
        <label className="block text-[11px] font-bold uppercase tracking-widest text-white/30 mb-2">
          Connected Wallet
        </label>
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-500 flex items-center justify-center">
            <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm-1 17.93c-3.95-.49-7-3.85-7-7.93 0-.62.08-1.21.21-1.79L9 15v1c0 1.1.9 2 2 2v1.93zm6.9-2.54c-.26-.81-1-1.39-1.9-1.39h-1v-3c0-.55-.45-1-1-1H8v-2h2c.55 0 1-.45 1-1V7h2c1.1 0 2-.9 2-2v-.41c2.93 1.19 5 4.06 5 7.41 0 2.08-.8 3.97-2.1 5.39z"/>
            </svg>
          </div>
          <div>
            <p className="text-white font-medium">{formatAddress(solanaAddress)}</p>
            <p className="text-xs text-white/40">Solana Address</p>
          </div>
        </div>
      </div>

      {/* Avatar Section */}
      <div className="flex flex-col items-center">
        <div
          className="relative w-24 h-24 rounded-full overflow-hidden border-2 border-white/10 cursor-pointer group"
          onClick={() => fileInputRef.current?.click()}
          style={!avatarPreview || avatarError ? { background: gradientStyle } : undefined}
        >
          {avatarPreview && !avatarError ? (
            <Image
              src={avatarPreview}
              alt="Avatar"
              fill
              className="object-cover"
              onError={() => setAvatarError(true)}
            />
          ) : (
            <div className="w-full h-full flex items-center justify-center">
              <span className="text-3xl font-bold text-white/60">
                {displayName.charAt(0).toUpperCase() || '?'}
              </span>
            </div>
          )}

          {/* Overlay */}
          <div className="absolute inset-0 bg-black/50 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <svg className="w-6 h-6 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          onChange={handleAvatarSelect}
          className="hidden"
        />

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="mt-3 text-sm text-[#FF4D4D] font-medium hover:text-[#FF3333] transition-colors"
        >
          Upload Avatar (Optional)
        </button>
        {validationErrors.avatar && (
          <p className="mt-1 text-xs text-[#FF4D4D]">{validationErrors.avatar}</p>
        )}
      </div>

      {/* Display Name */}
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-widest text-white/30 mb-2">
          Display Name *
        </label>
        <input
          type="text"
          value={displayName}
          onChange={(e) => setDisplayName(e.target.value)}
          maxLength={50}
          placeholder="How you want to be known"
          className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-white placeholder-white/20 focus:outline-none focus:border-[#FF4D4D]/50 transition-all"
          required
        />
        <div className="flex justify-between mt-2">
          {validationErrors.displayName ? (
            <p className="text-xs text-[#FF4D4D]">{validationErrors.displayName}</p>
          ) : (
            <span />
          )}
          <p className="text-xs text-white/30">{displayName.length}/50</p>
        </div>
      </div>

      {/* Username */}
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-widest text-white/30 mb-2">
          Username (Optional)
        </label>
        <div className="relative">
          <span className="absolute left-5 top-1/2 -translate-y-1/2 text-white/30">@</span>
          <input
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value.toLowerCase())}
            maxLength={20}
            placeholder="your_unique_handle"
            className="w-full bg-white/5 border border-white/10 rounded-2xl pl-10 pr-5 py-4 text-white placeholder-white/20 focus:outline-none focus:border-[#FF4D4D]/50 transition-all"
          />
        </div>
        <div className="flex justify-between mt-2">
          {validationErrors.username ? (
            <p className="text-xs text-[#FF4D4D]">{validationErrors.username}</p>
          ) : (
            <p className="text-xs text-white/40">3-20 characters, letters, numbers, and underscores only</p>
          )}
          <p className="text-xs text-white/30">{username.length}/20</p>
        </div>
      </div>

      {/* Bio */}
      <div>
        <label className="block text-[11px] font-bold uppercase tracking-widest text-white/30 mb-2">
          Bio (Optional)
        </label>
        <textarea
          value={bio}
          onChange={(e) => setBio(e.target.value)}
          maxLength={300}
          placeholder="Tell the community about yourself..."
          rows={3}
          className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-white placeholder-white/20 focus:outline-none focus:border-[#FF4D4D]/50 transition-all resize-none"
        />
        <div className="flex justify-between mt-2">
          {validationErrors.bio ? (
            <p className="text-xs text-[#FF4D4D]">{validationErrors.bio}</p>
          ) : (
            <span />
          )}
          <p className="text-xs text-white/30">{bio.length}/300</p>
        </div>
      </div>

      {/* Submit Button */}
      <button
        type="submit"
        disabled={isSubmitting || !displayName.trim()}
        className="w-full py-4 bg-gradient-to-r from-[#FF4D4D] to-[#FF3333] text-white rounded-full font-bold hover:from-[#FF3333] hover:to-[#FF2020] transition-all flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed shadow-lg shadow-red-500/25"
      >
        {isSubmitting ? (
          <>
            <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
            Creating Profile...
          </>
        ) : (
          <>
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
            </svg>
            Create Profile
          </>
        )}
      </button>

      {/* Note */}
      <p className="text-center text-xs text-white/30">
        By creating a profile, you agree to our Terms of Service and Privacy Policy.
      </p>
    </form>
  );
}
