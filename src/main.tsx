import { StrictMode, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/tokens.css';
import './styles/landing.css';
import './styles/app.css';
import { StoreProvider } from './state/store';
import { useRoute } from './state/router';
import { Toaster } from './ui/kit';
import { Landing } from './landing/Landing';
import { AppShell } from './app/AppShell';
import { Portal } from './portal/Portal';

function Root() {
  const route = useRoute();
  const key = route.path.join('/');
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [key]);

  const [head, second] = route.path;
  let view;
  if (head === 'portal' && (second === 'a' || second === 'b')) {
    view = <Portal partyId={second} caseId={route.query.get('case') ?? '1042'} embed={route.embed} />;
  } else if (head === 'app' || head === 'case' || route.embed) {
    view = <AppShell route={route} />;
  } else {
    view = <Landing lang={head === 'pl' ? 'pl' : 'en'} />;
  }
  return (
    <>
      {view}
      <Toaster />
    </>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <StoreProvider>
      <Root />
    </StoreProvider>
  </StrictMode>,
);
