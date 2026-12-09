import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check, Lock, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  updateUserPrivateSettings,
  updateUserProfileFields,
  uploadUserAvatar,
} from '../services/cineverseDb';
import { MediaImage } from '../components/MediaImage';
import { IconSettings } from '../components/CineIcons';

interface SettingsPageProps {
  onOpenAuth: () => void;
}

export function SettingsPage({ onOpenAuth }: SettingsPageProps) {
  const { user, authReady, profile, settings, changePassword, logout } = useAuth();
  const { theme, setTheme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [username, setUsername] = useState(profile?.username || '');
  const [weeklyGoalHours, setWeeklyGoalHours] = useState(
    Math.round((profile?.weeklyGoalMinutes || 360) / 60),
  );
  const [language, setLanguage] = useState(settings?.language || 'en-US');
  const [country, setCountry] = useState(settings?.country || 'US');
  const [notifyParty, setNotifyParty] = useState(settings?.notifyPartyInvites ?? true);
  const [notifyFriend, setNotifyFriend] = useState(settings?.notifyFriendRequests ?? true);
  const [notifyMsg, setNotifyMsg] = useState(settings?.notifyMessages ?? true);
  const [privacyActivity, setPrivacyActivity] = useState(settings?.privacyShowActivity ?? true);
  const [privacyFriendReq, setPrivacyFriendReq] = useState(
    settings?.privacyAllowFriendRequests ?? true,
  );

  const [newPassword, setNewPassword] = useState('');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (profile) {
      setUsername(profile.username);
      setWeeklyGoalHours(Math.round((profile.weeklyGoalMinutes || 360) / 60));
    }
    if (settings) {
      setLanguage(settings.language);
      setCountry(settings.country);
      setNotifyParty(settings.notifyPartyInvites);
      setNotifyFriend(settings.notifyFriendRequests);
      setNotifyMsg(settings.notifyMessages);
      setPrivacyActivity(settings.privacyShowActivity);
      setPrivacyFriendReq(settings.privacyAllowFriendRequests);
    }
  }, [profile, settings]);

  const handleThemeSelect = async (next: 'light' | 'dark') => {
    setTheme(next);
    if (user) {
      await updateUserPrivateSettings(user.uid, { theme: next }).catch(() => {});
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    setUploadingAvatar(true);
    setErrorMsg('');
    try {
      await uploadUserAvatar(user.uid, file);
      setStatusMsg('Profile avatar updated!');
      setTimeout(() => setStatusMsg(''), 2500);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Avatar upload failed. Ensure Firebase Storage is enabled in your Firebase Console.',
      );
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    setSaving(true);
    setStatusMsg('');
    setErrorMsg('');
    try {
      await updateUserProfileFields(user.uid, {
        username,
        weeklyGoalMinutes: Math.max(1, weeklyGoalHours) * 60,
      });
      await updateUserPrivateSettings(user.uid, {
        theme,
        language,
        country,
        notifyPartyInvites: notifyParty,
        notifyFriendRequests: notifyFriend,
        notifyMessages: notifyMsg,
        privacyShowActivity: privacyActivity,
        privacyAllowFriendRequests: privacyFriendReq,
      });
      setStatusMsg('Settings saved to your RedCharger account.');
      setTimeout(() => setStatusMsg(''), 3000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPassword || newPassword.length < 6) {
      setErrorMsg('New password must be at least 6 characters.');
      return;
    }
    setErrorMsg('');
    try {
      await changePassword(newPassword);
      setNewPassword('');
      setStatusMsg('Password updated successfully.');
      setTimeout(() => setStatusMsg(''), 3000);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Password update requires a recent login. Sign out and sign back in to update.',
      );
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-[#E50914]/10 text-[#E50914] flex items-center justify-center">
          <IconSettings active className="w-5 h-5" />
        </div>
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#151924] dark:text-white">
            Settings
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Appearance, profile, regional streaming catalog, and account preferences
          </p>
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/20 text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-2">
          <Check className="w-4 h-4" />
          {statusMsg}
        </div>
      )}
      {errorMsg && (
        <div className="px-4 py-3 rounded-2xl bg-red-500/10 border border-red-500/20 text-xs font-semibold text-red-500">
          {errorMsg}
        </div>
      )}

      {/* Theme Switcher */}
      <section className="rounded-3xl glass-panel p-6">
        <h2 className="font-display text-base font-bold text-[#151924] dark:text-white mb-1">
          Appearance Theme
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Choose between RedCharger Light and Dark cinematic modes
        </p>
        <div className="grid grid-cols-2 gap-3 max-w-sm">
          <button
            type="button"
            onClick={() => handleThemeSelect('light')}
            className={`flex items-center justify-center gap-2 py-3 rounded-2xl border text-xs font-semibold transition-all cursor-pointer ${
              theme === 'light'
                ? 'border-[#E50914] bg-red-500/10 text-[#E50914]'
                : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Sun className="w-4 h-4" />
            Light Mode
          </button>
          <button
            type="button"
            onClick={() => handleThemeSelect('dark')}
            className={`flex items-center justify-center gap-2 py-3 rounded-2xl border text-xs font-semibold transition-all cursor-pointer ${
              theme === 'dark'
                ? 'border-[#E50914] bg-red-500/10 text-[#E50914]'
                : 'border-slate-200 dark:border-white/10 text-slate-600 dark:text-slate-300'
            }`}
          >
            <Moon className="w-4 h-4" />
            Dark Mode
          </button>
        </div>
      </section>

      {!authReady ? (
        <section className="h-44 rounded-3xl frosted-veil" />
      ) : !user ? (
        <section className="rounded-3xl glass-panel p-8 text-center">
          <p className="text-sm text-slate-600 dark:text-slate-300 mb-4">
            Sign in to customize your profile, language, streaming country, notifications, and privacy.
          </p>
          <button
            onClick={onOpenAuth}
            className="px-6 py-2.5 rounded-xl bg-[#E50914] text-white text-xs font-semibold cursor-pointer"
          >
            Sign In
          </button>
        </section>
      ) : (
        <>
          <form
            onSubmit={handleSaveAll}
            className="rounded-3xl glass-panel p-6 space-y-6"
          >
            <div className="flex flex-col sm:flex-row sm:items-center gap-5">
              <div className="relative w-20 h-20 shrink-0">
                <MediaImage
                  src={profile?.avatarUrl}
                  alt={profile?.username || 'Avatar'}
                  fallbackType="avatar"
                  className="w-20 h-20 rounded-full object-cover ring-2 ring-[#E50914]"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingAvatar}
                  className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#E50914] text-white flex items-center justify-center shadow cursor-pointer"
                  aria-label="Upload new avatar"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarUpload}
                  className="hidden"
                />
              </div>
              <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    maxLength={40}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-[#151924] dark:text-white focus:outline-none focus:border-[#E50914]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                    Weekly Watch Goal (hours)
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={80}
                    value={weeklyGoalHours}
                    onChange={(e) => setWeeklyGoalHours(Number(e.target.value))}
                    className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm font-mono tabular-nums text-[#151924] dark:text-white focus:outline-none focus:border-[#E50914]"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Catalog Language
                </label>
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-[#151924] dark:text-white focus:outline-none"
                >
                  <option value="en-US">English (US)</option>
                  <option value="en-GB">English (UK)</option>
                  <option value="es-ES">Español</option>
                  <option value="fr-FR">Français</option>
                  <option value="de-DE">Deutsch</option>
                  <option value="ja-JP">日本語</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 dark:text-slate-400 mb-1.5">
                  Streaming Country Region
                </label>
                <select
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full h-10 px-3.5 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-[#151924] dark:text-white focus:outline-none"
                >
                  <option value="US">United States (US)</option>
                  <option value="GB">United Kingdom (GB)</option>
                  <option value="CA">Canada (CA)</option>
                  <option value="DE">Germany (DE)</option>
                  <option value="FR">France (FR)</option>
                  <option value="JP">Japan (JP)</option>
                  <option value="AU">Australia (AU)</option>
                  <option value="GH">Ghana (GH)</option>
                </select>
              </div>
            </div>

            {/* Notification & Privacy Toggles */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-2 border-t border-slate-100 dark:border-white/[0.06]">
              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#151924] dark:text-white">
                  Notifications
                </h3>
                {[
                  { label: 'Watch Party Invites', val: notifyParty, set: setNotifyParty },
                  { label: 'Friend Requests', val: notifyFriend, set: setNotifyFriend },
                  { label: 'Direct Messages', val: notifyMsg, set: setNotifyMsg },
                ].map((item) => (
                  <label key={item.label} className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.val}
                      onChange={(e) => item.set(e.target.checked)}
                      className="w-4 h-4 accent-[#E50914] cursor-pointer"
                    />
                  </label>
                ))}
              </div>

              <div className="space-y-3">
                <h3 className="text-xs font-bold text-[#151924] dark:text-white">
                  Privacy
                </h3>
                {[
                  { label: 'Show Online & Watching Activity', val: privacyActivity, set: setPrivacyActivity },
                  { label: 'Allow Incoming Friend Requests', val: privacyFriendReq, set: setPrivacyFriendReq },
                ].map((item) => (
                  <label key={item.label} className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
                    <span>{item.label}</span>
                    <input
                      type="checkbox"
                      checked={item.val}
                      onChange={(e) => item.set(e.target.checked)}
                      className="w-4 h-4 accent-[#E50914] cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-6 py-2.5 rounded-xl bg-[#E50914] hover:bg-[#c80812] text-white text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Preferences'}
              </button>
            </div>
          </form>

          {/* Security & Account Management */}
          <section className="rounded-3xl glass-panel p-6 space-y-5">
            <div>
              <h2 className="font-display text-base font-bold text-[#151924] dark:text-white">
                Account &amp; Security
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Signed in as {settings?.email || user.email}
              </p>
            </div>

            {user.providerData.some((p) => p.providerId === 'password') && (
              <form onSubmit={handlePasswordChange} className="flex flex-col sm:flex-row gap-2.5">
                <div className="relative flex-1">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Enter new password (min 6 characters)"
                    className="w-full h-10 pl-10 pr-4 rounded-xl bg-slate-50 dark:bg-white/5 border border-slate-200 dark:border-white/10 text-sm text-[#151924] dark:text-white focus:outline-none focus:border-[#E50914]"
                  />
                </div>
                <button
                  type="submit"
                  className="h-10 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold whitespace-nowrap cursor-pointer"
                >
                  Change Password
                </button>
              </form>
            )}

            <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Sign out from this browser session
              </span>
              <button
                type="button"
                onClick={logout}
                className="px-4 py-2 rounded-xl border border-red-500/30 text-[#E50914] hover:bg-red-500/10 text-xs font-semibold cursor-pointer"
              >
                Log Out
              </button>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
