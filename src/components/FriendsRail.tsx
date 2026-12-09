import React, { useState } from 'react';
import { ChevronLeft, ChevronRight, Plus, UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import type { NavPage } from '../types/cineverse';
import { MediaImage } from './MediaImage';

interface FriendsRailProps {
  onOpenCreateParty: () => void;
  onNavigate: (page: NavPage) => void;
  onOpenChatWithFriend: (friendUid: string) => void;
  onOpenAuth: () => void;
}

export function FriendsRail({
  onOpenCreateParty,
  onNavigate,
  onOpenChatWithFriend,
  onOpenAuth,
}: FriendsRailProps) {
  const { user, authReady, friendships, friendProfiles } = useAuth();
  const [expanded, setExpanded] = useState(false);

  const acceptedFriends = friendships
    .filter((f) => f.status === 'accepted')
    .map((f) => {
      const otherUid = f.users.find((u) => u !== user?.uid) || '';
      return friendProfiles[otherUid];
    })
    .filter(Boolean);

  return (
    <aside
      className={`hidden xl:flex relative flex-col py-6 border-l border-white/60 dark:border-white/[0.08] bg-white/50 dark:bg-[#141519]/60 backdrop-blur-2xl transition-all duration-200 shrink-0 ${
        expanded ? 'w-[210px] px-4' : 'w-[76px] items-center px-2'
      }`}
    >
      <button
        onClick={() => setExpanded((e) => !e)}
        aria-label={expanded ? 'Collapse friends rail' : 'Expand friends rail'}
        className="absolute -left-3.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full glass-card flex items-center justify-center text-slate-500 hover:text-[#151924] dark:hover:text-white cursor-pointer z-10"
      >
        {expanded ? <ChevronRight className="w-3.5 h-3.5" /> : <ChevronLeft className="w-3.5 h-3.5" />}
      </button>

      {/* Top Red Plus CTA */}
      <button
        onClick={() => {
          if (!authReady) return;
          if (user) onOpenCreateParty();
          else onOpenAuth();
        }}
        title="Start a Watch Party"
        className={`h-11 rounded-full bg-[#E50914] hover:bg-[#c80812] text-white flex items-center justify-center gap-2 shadow-lg shadow-[#E50914]/30 transition-colors cursor-pointer shrink-0 ${
          expanded ? 'w-full px-4' : 'w-11'
        }`}
      >
        <Plus className="w-5 h-5 shrink-0" />
        {expanded && <span className="text-xs font-semibold whitespace-nowrap">New Watch Party</span>}
      </button>

      {/* Friends Avatars Stack */}
      <div className="mt-7 flex-1 flex flex-col gap-4 overflow-y-auto no-scrollbar w-full items-center">
        {!authReady ? (
          <div className="flex flex-col gap-3 w-full items-center">
            {Array.from({ length: 3 }).map((_, i) => (
              <span key={i} className="w-10 h-10 rounded-full frosted-veil" />
            ))}
          </div>
        ) : acceptedFriends.length === 0 ? (
          <button
            onClick={() => (user ? onNavigate('friends') : onOpenAuth())}
            title="Find friends on RedCharger"
            className={`group flex items-center gap-2.5 text-slate-400 hover:text-[#E50914] transition-colors cursor-pointer ${
              expanded ? 'w-full px-2 py-2 rounded-xl hover:bg-white/60 dark:hover:bg-white/5' : ''
            }`}
          >
            <span className="w-10 h-10 rounded-full border border-dashed border-slate-300 dark:border-white/20 flex items-center justify-center shrink-0">
              <UserPlus className="w-4 h-4" />
            </span>
            {expanded && (
              <span className="text-xs font-medium text-left">Add friends</span>
            )}
          </button>
        ) : (
          acceptedFriends.map((friend) => (
            <button
              key={friend.uid}
              onClick={() => onOpenChatWithFriend(friend.uid)}
              title={`${friend.username} (${friend.isOnline ? 'Online' : 'Offline'})`}
              className={`group flex items-center gap-3 cursor-pointer transition-transform hover:scale-[1.03] ${
                expanded ? 'w-full p-1.5 rounded-xl hover:bg-white/60 dark:hover:bg-white/5' : ''
              }`}
            >
              <div className="relative w-10 h-10 shrink-0">
                <MediaImage
                  src={friend.avatarUrl}
                  alt={friend.username}
                  fallbackType="avatar"
                  className="w-10 h-10 rounded-full object-cover ring-2 ring-white/80 dark:ring-[#141519]"
                />
                <span
                  className={`absolute top-0 right-0 w-2.5 h-2.5 rounded-full ring-2 ring-white dark:ring-[#141519] ${
                    friend.isOnline ? 'bg-emerald-500' : 'bg-slate-400'
                  }`}
                />
              </div>
              {expanded && (
                <div className="min-w-0 text-left">
                  <p className="text-xs font-semibold text-[#151924] dark:text-white truncate">
                    {friend.username}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {friend.isOnline ? 'Online' : `Lvl ${friend.level}`}
                  </p>
                </div>
              )}
            </button>
          ))
        )}
      </div>
    </aside>
  );
}
