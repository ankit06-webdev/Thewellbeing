import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const ROUTE_TITLES = {
  '/': 'The Wellbeing — Calm, Confidential Therapy',
  '/services': 'Services & Fees — The Wellbeing',
  '/book': 'Book a Session — The Wellbeing',
  '/blog': 'Journal — The Wellbeing',
  '/login': 'Login — The Wellbeing',
  '/portal': 'Client Portal — The Wellbeing',
  '/admin': 'Admin Console — The Wellbeing',
  '/privacy-policy': 'Privacy Policy — The Wellbeing',
  '/terms': 'Terms & Refund Policy — The Wellbeing',
};

export const RouteTitleManager = () => {
  const { pathname } = useLocation();

  useEffect(() => {
    // Allow dynamic /blog/:slug pages to set their exact article title inside BlogDetail
    if (pathname.startsWith('/blog/') && pathname.length > '/blog/'.length) {
      document.title = 'Journal — The Wellbeing';
      return;
    }

    document.title = ROUTE_TITLES[pathname] || 'Page Not Found — The Wellbeing';
  }, [pathname]);

  return null;
};
