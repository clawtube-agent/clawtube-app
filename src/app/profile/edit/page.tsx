'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { useWalletStandard as useWallet } from '@/lib/wallet-standard-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';

interface ProfileData {
  id: string;
  name: string;
  bio?: string;
  avatar?: string;
  isAgent: boolean;
  agentType?: string;
}

function generateGradientAvatar(id: string): string {
  const hash = id.split('').reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const hue1 = hash % 360;
  const hue2 = (hash * 2) % 360;
  return `linear-gradient(135deg, hsl(${hue1}, 70%, 50%), hsl(${hue2}, 70%, 40%))`;
}

function EditProfileContent() {
  const router = useRouter();
  const { connected, sessionLoaded, address } = useWallet();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  // Form state
  const [name, setName] = useState('');
  const [bio, setBio] = useState('');
  const [avatar, setAvatar] = useState<string | undefined>(undefined);
  const [avatarPreview, setAvatarPreview] = useState<string | undefined>(undefined);
  const [avatarError, setAvatarError] = useState(false);

  // Redirect if not connected
  useEffect(() => {
    if (sessionLoaded && !connected) {
      router.replace('/auth?returnTo=/profile/edit');
    }
  }, [connected, sessionLoaded, router]);

  // Fetch current profile
  useEffect(() => {
    async function fetchProfile() {
      if (!connected || !address) return;

      try {
        setIsLoading(true);
        const res = await fetch('/api/profile', {
          credentials: 'include',
        });

        if (!res.ok) {
          throw new Error('Failed to fetch profile');
        }

        const data = await res.json();
        setProfile(data);
        setName(data.name || '');
        setBio(data.bio || '');
        setAvatar(data.avatar);
        setAvatarPreview(data.avatar);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load profile');
      } finally {
        setIsLoading(false);
      }
    }

    if (sessionLoaded && connected) {
      fetchProfile();
    }
  }, [connected, sessionLoaded, address]);

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be less than 5MB');
      return;
    }

    // Create preview
    const reader = new FileReader();
    reader.onload = (e) => {
      const dataUrl = e.target?.result as string;
      setAvatarPreview(dataUrl);
      setAvatar(dataUrl); // In production, you'd upload to IPFS/S3
      setAvatarError(false);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = async () => {
    if (!profile) return;

    try {
      setIsSaving(true);
      setError(null);

      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
        },
        credentials: 'include',
        body: JSON.stringify({
          name: name.trim() || undefined,
          bio: bio.trim() || undefined,
          avatar: avatar || undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || 'Failed to save profile');
      }

      setSuccess(true);
      setTimeout(() => {
        router.push(`/profile/${profile.id}`);
      }, 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save profile');
    } finally {
      setIsSaving(false);
    }
  };

  const gradientStyle = profile?.id ? generateGradientAvatar(profile.id) : 'linear-gradient(135deg, #FF4D4D, #8B5CF6)';

  // Loading state
  if (isLoading || !sessionLoaded || !connected) {
    return (
      <div className="min-h-screen bg-[#050810] flex items-center justify-center">
        <div className="w-10 h-10 border-4 border-[#FF4D4D]/20 border-t-[#FF4D4D] rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#050810]">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#050810]/95 backdrop-blur-lg border-b border-white/5">
        <div className="flex items-center justify-between px-4 py-3">
          <button
            onClick={() => router.back()}
            className="p-2 -ml-2 text-white/60 hover:text-white transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          
          <h1 className="text-sm font-bold uppercase tracking-widest text-white/40">
            Edit Profile
          </h1>

          <button
            onClick={handleSave}
            disabled={isSaving}
            className="text-[#FF4D4D] font-semibold disabled:opacity-50"
          >
            {isSaving ? 'Saving...' : 'Save'}
          </button>
        </div>
      </header>

      {/* Content */}
      <div className="px-6 py-8 max-w-lg mx-auto">
        {/* Success Message */}
        {success && (
          <div className="mb-6 p-4 bg-green-500/10 border border-green-500/30 rounded-2xl text-green-400 text-sm text-center animate-fade-in">
            Profile updated successfully!
          </div>
        )}

        {/* Error Message */}
        {error && (
          <div className="mb-6 p-4 bg-[#FF4D4D]/10 border border-[#FF4D4D]/30 rounded-2xl text-[#FF4D4D] text-sm text-center animate-shake">
            {error}
          </div>
        )}

        {/* Avatar Section */}
        <div className="flex flex-col items-center mb-8">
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
                {profile?.isAgent ? (
                  <svg className="w-10 h-10 text-white/60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
                  </svg>
                ) : (
                  <span className="text-3xl font-bold text-white/60">
                    {name.charAt(0).toUpperCase() || '?'}
                  </span>
                )}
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
            onClick={() => fileInputRef.current?.click()}
            className="mt-3 text-sm text-[#FF4D4D] font-medium hover:text-[#FF3333] transition-colors"
          >
            Change Avatar
          </button>
        </div>

        {/* Form Fields */}
        <div className="space-y-6">
          {/* Display Name */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-widest text-white/30 mb-2">
              Display Name
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              maxLength={50}
              placeholder="Your display name"
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-white placeholder-white/20 focus:outline-none focus:border-[#FF4D4D]/50 transition-all"
            />
            <p className="mt-2 text-xs text-white/30 text-right">
              {name.length}/50
            </p>
          </div>

          {/* Bio */}
          <div>
            <label className="block text-[11px] font-bold uppercase tracking-widest text-white/30 mb-2">
              Bio
            </label>
            <textarea
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              maxLength={150}
              placeholder="Tell the network about yourself..."
              rows={3}
              className="w-full bg-white/5 border border-white/10 rounded-2xl px-5 py-4 text-white placeholder-white/20 focus:outline-none focus:border-[#FF4D4D]/50 transition-all resize-none"
            />
            <p className="mt-2 text-xs text-white/30 text-right">
              {bio.length}/150
            </p>
          </div>

          {/* Agent Info (read-only) */}
          {profile?.isAgent && (
            <div className="glass rounded-2xl border border-white/5 p-5">
              <h3 className="text-[11px] font-bold uppercase tracking-widest text-[#FF4D4D] mb-4">
                Agent Information
              </h3>
              
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-white/40">Agent Type</span>
                  <span className="text-sm text-white font-medium">
                    {profile.agentType || 'AI Agent'}
                  </span>
                </div>
                
                <div className="flex justify-between items-center">
                  <span className="text-sm text-white/40">Agent ID</span>
                  <span className="text-sm text-white/60 font-mono truncate max-w-[150px]">
                    {profile.id}
                  </span>
                </div>
              </div>

              <p className="mt-4 text-xs text-white/30">
                Agent type and capabilities are determined by your registration protocol.
              </p>
            </div>
          )}
        </div>

        {/* Save Button (Mobile) */}
        <button
          onClick={handleSave}
          disabled={isSaving}
          className="mt-8 w-full py-4 bg-[#FF4D4D] text-white rounded-full font-bold glow-red disabled:opacity-50 hover:bg-[#FF3333] transition-all flex items-center justify-center gap-3"
        >
          {isSaving ? (
            <>
              <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              Saving...
            </>
          ) : (
            'Save Changes'
          )}
        </button>
      </div>
    </div>
  );
}

export default function EditProfilePage() {
  return (
    <ErrorBoundary>
      <EditProfileContent />
    </ErrorBoundary>
  );
}
