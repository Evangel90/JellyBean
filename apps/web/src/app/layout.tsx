import type { Metadata, Viewport } from 'next';
import { cookies } from 'next/headers';
import type { ReactNode } from 'react';
import Tour from '@/components/tour/Tour';
import { ThemeProvider } from '@/lib/theme';
import '@/styles/jellybean.css';
import '@/styles/app.css';
import '@/styles/child.css';

export const metadata: Metadata = {
  title: { default: 'JellyBean', template: '%s · JellyBean' },
  description: 'A money agent for every child, with a verified adult accountable for it.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover' };

const FONTS =
  'https://fonts.googleapis.com/css2?family=Gabarito:wght@500..900&family=Onest:wght@400..700&family=Lexend:wght@400..600&family=JetBrains+Mono:wght@400;500&display=swap';

// Runs before anything is painted. The server renders the theme named in the `jb-theme` cookie; this
// works out the theme the person really wants (their saved choice, else the system setting) and keeps
// the cookie equal to it. If the server guessed wrong (a first visit in dark mode, or the system theme
// changed while away) the page is hidden and loaded once more with the right cookie, so a wrong-theme
// frame is never shown and the HTML always matches what React renders. Keep the names in step with lib/theme.js.
const THEME_SCRIPT = `(function(){try{var d=document.documentElement,s=d.getAttribute("data-jb-theme"),t=null;try{t=localStorage.getItem("jb-theme")}catch(e){}if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.cookie="jb-theme="+t+"; path=/; max-age=31536000; samesite=lax";var k="jb-theme-reload",o=null;try{o=sessionStorage.getItem(k)}catch(e){}if(t===s){try{sessionStorage.removeItem(k)}catch(e){}return}if(o||document.cookie.indexOf("jb-theme="+t)<0)return;try{sessionStorage.setItem(k,"1")}catch(e){return}d.style.background=t==="dark"?"#0D0926":"#F6F3FF";d.style.visibility="hidden";location.reload()}catch(e){}})()`;

// Until a themed root (.jb or .kp) is on the page, the canvas takes the theme's colour.
const THEME_CANVAS = `html[data-jb-theme="dark"]{color-scheme:dark}html[data-jb-theme="dark"]:not(:has(.jb,.kp)) body{background:#0D0926}`;

export default async function RootLayout({ children }: { children: ReactNode }) {
  const theme = (await cookies()).get('jb-theme')?.value === 'dark' ? 'dark' : 'light';
  return (
    // The attribute is updated in the browser when the theme changes, hence suppressHydrationWarning.
    <html lang="en" data-jb-theme={theme} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
        <style dangerouslySetInnerHTML={{ __html: THEME_CANVAS }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href={FONTS} />
      </head>
      <body>
        <ThemeProvider theme={theme}>
          {children}
          {/* The demo tour. Shows nothing unless a tour is open. */}
          <Tour />
        </ThemeProvider>
      </body>
    </html>
  );
}
