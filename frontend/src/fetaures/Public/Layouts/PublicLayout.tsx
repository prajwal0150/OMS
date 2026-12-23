import { Outlet } from 'react-router-dom';
import PublicHeader from './components/PublicHeader';
import PublicFooter from './components/PublicFooter';
import { useTasteKit } from './kit/useTasteKit';

/**
 * Shell for every public page (layout-v4.md, The shell): header.nav, main,
 * footer.closing. The kit's stylesheets load first, so no page paints in
 * the admin console's styles; nothing else is fixed on the screen.
 */
export function PublicLayout() {
  const ready = useTasteKit();
  if (!ready) return null;

  return (
    <>
      <PublicHeader />
      <main id="top">
        <Outlet />
      </main>
      <PublicFooter />
    </>
  );
}

export default PublicLayout;
