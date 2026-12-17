import React, { useEffect, useState } from 'react';

interface SnowflakeParticle {
  id: number;
  left: number; // percentage
  size: number; // pixels
  duration: number; // seconds
  delay: number; // seconds
  opacity: number;
  sway: number; // horizontal drift px
}

export function SnowEffect() {
  const [flakes, setFlakes] = useState<SnowflakeParticle[]>([]);

  useEffect(() => {
    const list: SnowflakeParticle[] = [];
    for (let i = 0; i < 45; i++) {
      list.push({
        id: i,
        left: Math.random() * 100,
        size: Math.floor(Math.random() * 6) + 4, // 4px to 10px
        duration: Math.random() * 8 + 6, // 6s to 14s
        delay: Math.random() * 5,
        opacity: Math.random() * 0.6 + 0.3,
        sway: (Math.random() - 0.5) * 60,
      });
    }
    setFlakes(list);
  }, []);

  return (
    <div className="fixed inset-0 z-20 pointer-events-none overflow-hidden">
      {flakes.map((f) => (
        <div
          key={f.id}
          className="absolute rounded-full bg-white dark:bg-sky-100 shadow-[0_0_8px_rgba(255,255,255,0.9)]"
          style={{
            left: `${f.left}%`,
            width: `${f.size}px`,
            height: `${f.size}px`,
            opacity: f.opacity,
            animation: `snowFall ${f.duration}s linear infinite`,
            animationDelay: `${f.delay}s`,
            ['--snow-sway' as string]: `${f.sway}px`,
          }}
        />
      ))}
    </div>
  );
}
