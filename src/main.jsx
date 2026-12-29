import React, { Suspense, lazy, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import PageMetadata from './components/PageMetadata';
import { revenueServices } from './content/revenue';
import Terms from './pages/Terms';
import Privacy from './pages/Privacy';
import Feedback from './pages/Feedback';
import EmailPreferences from './pages/EmailPreferences';
import ThankYou from './pages/ThankYou';
import PayResult from './pages/PayResult';
import Book from './pages/Book';
import Questionnaire from './pages/Questionnaire';
import Faq from './pages/Faq';
import ServicePage from './pages/ServicePage';
import ServicesOverview from './pages/ServicesOverview';
import Pricing from './pages/Pricing';
import LocalPage from './pages/LocalPage';
import { localPages } from './content/local';
import CaseStudy from './pages/CaseStudy';
import { caseStudies } from './content/work';
import NotFound from './pages/NotFound';
import ComingSoon from './pages/ComingSoon';
import Audit from './pages/Audit';
import Agents from './pages/Agents';

// The dashboard is a separate bundle: it pulls in Firebase Auth, the admin
// stylesheet and every chart, none of which a visitor to the marketing site
// should have to download. It only loads once someone navigates to /admin.
const AdminApp = lazy(() => import('./admin/AdminApp'));
// Signs people up, so it needs all of Firebase (870 KB). Imported directly, every page here waited for that before it could start.
const Join = lazy(() => import('./pages/Join'));

// The home page is static (home/index.html). Links into the retired one-page site land on the page
// that replaced them; any other address without a page of its own is a real 404 (dist/404.html).
const moved = { '#start': '/audit', '#pricing': '/pricing', '#consultation': '/book', '#services': '/services', '#system': '/services', '#industries': '/services', '#ai-receptionist': '/agents', '#portfolio': '/#work', '#about': '/#team', '#team': '/#team' };
function MovedOrMissing() {
  const { search, hash } = useLocation();
  const target = moved[hash];
  const service = new URLSearchParams(search).get('service');
  useEffect(() => {
    if (!target && service) window.location.replace(`/audit${search}`);
    else if (target?.startsWith('/#')) window.location.replace(target);
  }, [target, service, search]);
  if (!target && !service) return <NotFound />;
  return target && !target.startsWith('/#') ? <Navigate to={target + search} replace /> : null;
}

// Tells Byte's tour that React has replaced the prerendered page, so she can point at things in it (src/lib/byte-tour.js).
const root = document.getElementById('root');
function Drawn() {
  useEffect(() => { root.dataset.drawn = ''; }, []);
  return null;
}

createRoot(root).render(
  <BrowserRouter>
    <Drawn />
    <PageMetadata />
    <Routes>
      <Route path="/audit" element={<Audit />} />
      <Route path="/agents" element={<Agents />} />
      <Route path="/faq" element={<Faq />} />
      <Route path="/services" element={<ServicesOverview />} />
      <Route path="/pricing" element={<Pricing />} />
      {revenueServices.map(service => <Route key={service.slug} path={`/services/${service.slug}`} element={<ServicePage service={service} />} />)}
      {localPages.map(page => <Route key={page.path} path={page.path} element={<LocalPage page={page} />} />)}
      {caseStudies.map(study => <Route key={study.path} path={study.path} element={<CaseStudy study={study} />} />)}
      <Route path="/terms" element={<Terms />} />
      <Route path="/privacy" element={<Privacy />} />
      <Route path="/feedback" element={<Feedback />} />
      <Route path="/email-preferences" element={<EmailPreferences />} />
      <Route path="/thank-you" element={<ThankYou />} />
      <Route path="/pay/success" element={<PayResult outcome="success" />} />
      <Route path="/pay/cancel" element={<PayResult outcome="cancel" />} />
      <Route path="/coming-soon" element={<ComingSoon />} />
      <Route path="/join" element={<Suspense fallback={null}><Join /></Suspense>} />
      <Route path="/book" element={<Book />} />
      <Route path="/questionnaire" element={<Questionnaire />} />
      <Route path="/admin/*" element={<Suspense fallback={<div>Loading dashboard…</div>}><AdminApp /></Suspense>} />
      <Route path="*" element={<MovedOrMissing />} />
    </Routes>
  </BrowserRouter>
);
