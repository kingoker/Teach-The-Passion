/**
 * Extras for the Sveltia admin, all in one app:
 *   - "Applications" in the top bar, next to Contents and Assets: the page at /admin/applications/, shown inside the admin;
 *   - the live email preview in the Emails section.
 * Sveltia is loaded by a classic script just before this module, so window.CMS is ready here and the page
 * is registered before the admin starts (a reload on #/pages/applications then opens it straight away).
 */
window.CMS.registerCustomPage({
  id: 'applications',
  label: 'Applications',
  icon: 'mail',
  url: `${location.origin}/admin/applications/?embed=1`,
});

import('./preview.js?v=5');
