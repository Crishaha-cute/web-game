export interface SocialLinkItem {
  name: string;
  href: string;
}

export const DEVELOPER_SOCIAL_LINKS: SocialLinkItem[] = [
  { name: 'Facebook', href: 'https://www.facebook.com/gl.manzano' },
  { name: 'GitHub', href: 'https://github.com/Crishaha-cute' },
  { name: 'Instagram', href: 'https://www.instagram.com/_cr1s.xyz/' },
  { name: 'TikTok', href: 'https://www.tiktok.com/@_cris.xyz' },
];

function SocialIcon({ name }: { name: string }) {
  if (name === 'Facebook') {
    return (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
        <path d="M13.5 21v-7.5h2.5l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.6V4.4c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.1H7.6v3h2.6V21h3.3z" />
      </svg>
    );
  }
  if (name === 'GitHub') {
    return (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
        <path d="M12 2C6.48 2 2 6.58 2 12.23c0 4.52 2.87 8.35 6.84 9.7.5.1.68-.22.68-.49 0-.24-.01-.88-.01-1.73-2.78.62-3.37-1.37-3.37-1.37-.45-1.18-1.11-1.49-1.11-1.49-.91-.64.07-.63.07-.63 1 .07 1.53 1.05 1.53 1.05.89 1.57 2.34 1.12 2.91.85.09-.66.35-1.12.63-1.38-2.22-.26-4.56-1.14-4.56-5.08 0-1.12.39-2.04 1.03-2.76-.1-.26-.45-1.31.1-2.72 0 0 .84-.27 2.75 1.05A9.3 9.3 0 0 1 12 6.96c.85 0 1.71.12 2.51.35 1.91-1.32 2.75-1.05 2.75-1.05.55 1.41.2 2.46.1 2.72.64.72 1.03 1.64 1.03 2.76 0 3.95-2.34 4.82-4.57 5.07.36.32.68.94.68 1.9 0 1.37-.01 2.48-.01 2.82 0 .27.18.59.69.49A10.22 10.22 0 0 0 22 12.23C22 6.58 17.52 2 12 2z" />
      </svg>
    );
  }
  if (name === 'Instagram') {
    return (
      <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-none stroke-current" strokeWidth="1.9" aria-hidden="true">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" className="fill-current stroke-none" />
      </svg>
    );
  }
  // TikTok
  return (
    <svg viewBox="0 0 24 24" className="w-3.5 h-3.5 fill-current" aria-hidden="true">
      <path d="M19.3 6.8a4.7 4.7 0 0 1-3.1-1.1 4.8 4.8 0 0 1-1.6-3.2h-2.9v12.8a2.5 2.5 0 1 1-2.5-2.5c.3 0 .6.1.8.2V10a5.4 5.4 0 1 0 4.6 5.3V8.7a7.5 7.5 0 0 0 4.7 1.6V6.8z" />
    </svg>
  );
}

export function SocialLinks({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`inline-flex items-center ${compact ? 'gap-3' : 'gap-3.5'}`}>
      {DEVELOPER_SOCIAL_LINKS.map((link) => (
        <a
          key={link.name}
          href={link.href}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Cris Manzano on ${link.name}`}
          title={link.name}
          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-sky-300 transition-colors whitespace-nowrap"
        >
          <SocialIcon name={link.name} />
          {!compact && <span>{link.name}</span>}
        </a>
      ))}
    </div>
  );
}
