import './globals.css';

export const metadata = { title: 'Meesho Hisab', description: 'Roz ke orders, returns, maal aur payment ka hisab', robots: { index: false } };
export const viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#4b1022' };

export default function Layout({ children }) {
  return <html lang="hi-Latn"><body>{children}</body></html>;
}
